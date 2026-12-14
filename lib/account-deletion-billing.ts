import "server-only";

import { getSql } from "@/lib/db";
import { getStripe } from "@/lib/stripe";

type BillingJob = { id: string; userId: string; leaseToken: string };

export async function processAccountDeletionBilling(limit = 10, requestId: string | null = null) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("Invalid account deletion billing batch size.");
  }
  const sql = getSql();
  let processed = 0;
  let failed = false;
  for (let i = 0; i < limit; i += 1) {
    const [job] = await sql`
      WITH due AS (
        SELECT id FROM account_deletion_requests
        WHERE (${requestId}::uuid IS NULL OR id = ${requestId}::uuid)
          AND billing_closed_at IS NULL AND billing_next_attempt_at <= clock_timestamp()
          AND (billing_lease_token IS NULL OR billing_lease_expires_at <= clock_timestamp())
        ORDER BY billing_next_attempt_at, id FOR UPDATE SKIP LOCKED LIMIT 1
      )
      UPDATE account_deletion_requests r SET billing_attempts = billing_attempts + 1,
        billing_lease_token = gen_random_uuid(), billing_lease_expires_at = clock_timestamp() + interval '10 minutes'
      FROM due WHERE r.id = due.id
      RETURNING r.id, r.user_id AS "userId", r.billing_lease_token AS "leaseToken"
    ` as BillingJob[];
    if (!job) break;
    try {
      const attempts = await sql`
        SELECT id, customer_creation_email AS email, customer_creation_name AS name
        FROM account_checkout_operations WHERE user_id = ${job.userId} AND customer_creation_pending
      ` as { id: string; email: string | null; name: string | null }[];
      for (const attempt of attempts) {
        if (attempt.email === null || attempt.name === null) {
          throw new Error("The Stripe customer request is missing its recovery information.");
        }
        const customer = await getStripe().customers.create(
          { email: attempt.email, name: attempt.name, metadata: { nsg_user_id: job.userId } },
          { idempotencyKey: `nsg-customer-${job.userId}`, timeout: 30000, maxNetworkRetries: 1 },
        );
        await sql`INSERT INTO stripe_customers (user_id, stripe_customer_id)
          VALUES (${job.userId}, ${customer.id}) ON CONFLICT (user_id) DO NOTHING`;
        const [mapping] = await sql`SELECT stripe_customer_id AS id FROM stripe_customers WHERE user_id = ${job.userId}` as { id: string }[];
        if (!mapping || mapping.id !== customer.id) throw new Error("Stripe customer recovery returned a conflicting mapping.");
        await sql`
          UPDATE account_checkout_operations SET customer_creation_pending = FALSE,
            customer_creation_email = NULL, customer_creation_name = NULL
          WHERE id = ${attempt.id}::uuid AND user_id = ${job.userId}
        `;
      }
      const customers = await sql`
        SELECT stripe_customer_id AS id FROM stripe_customers WHERE user_id = ${job.userId}
        UNION SELECT stripe_customer_id AS id FROM billing_orders WHERE user_id = ${job.userId}
      ` as { id: string }[];
      const [shared] = await sql`
        SELECT EXISTS (
          SELECT 1 FROM stripe_customers c JOIN (
            SELECT stripe_customer_id FROM stripe_customers WHERE user_id = ${job.userId}
            UNION SELECT stripe_customer_id FROM billing_orders WHERE user_id = ${job.userId}
          ) owned ON owned.stripe_customer_id = c.stripe_customer_id WHERE c.user_id <> ${job.userId}
          UNION ALL
          SELECT 1 FROM billing_orders b JOIN (
            SELECT stripe_customer_id FROM stripe_customers WHERE user_id = ${job.userId}
            UNION SELECT stripe_customer_id FROM billing_orders WHERE user_id = ${job.userId}
          ) owned ON owned.stripe_customer_id = b.stripe_customer_id WHERE b.user_id <> ${job.userId}
        ) AS shared
      ` as { shared: boolean }[];
      if (!shared || shared.shared) throw new Error("Billing customer is not exclusive to the account.");
      const [settled] = await sql`
        SELECT NOT EXISTS (
          SELECT 1 FROM account_checkout_operations o WHERE o.user_id = ${job.userId}
            AND (o.customer_creation_pending OR o.finished_at IS NULL AND o.expires_at + interval '15 minutes' > clock_timestamp()
              OR o.finished_at > clock_timestamp() - interval '15 minutes')
          UNION ALL
          SELECT 1 FROM billing_orders b WHERE b.user_id = ${job.userId}
            AND b.created_at > clock_timestamp() - interval '15 minutes'
        ) AS settled
      ` as { settled: boolean }[];
      if (!settled || typeof settled.settled !== "boolean") {
        throw new Error("Checkout settlement could not be verified.");
      }

      if (customers.length) {
        const stripe = getStripe();
        for (const { id } of customers) {
          const customer = await stripe.customers.retrieve(id);
          if (customer.deleted) continue;
          for await (const session of stripe.checkout.sessions.list({ customer: id, limit: 100 })) {
            if (session.status === "open") await stripe.checkout.sessions.expire(session.id);
            if (session.status === "open" || session.status === "expired") {
              await sql`
                UPDATE billing_orders SET status = 'expired', updated_at = clock_timestamp()
                WHERE user_id = ${job.userId} AND checkout_session_id = ${session.id}
                  AND status = 'pending' AND initial_payment_verified_at IS NULL
              `;
            }
          }
          for await (const subscription of stripe.subscriptions.list({ customer: id, status: "all", limit: 100 })) {
            if (subscription.status !== "canceled" && subscription.status !== "incomplete_expired") {
              await stripe.subscriptions.cancel(subscription.id, { invoice_now: false, prorate: false });
            }
            await sql`
              UPDATE billing_orders SET status = 'canceled', cancel_at_period_end = FALSE,
                updated_at = clock_timestamp()
              WHERE user_id = ${job.userId} AND subscription_id = ${subscription.id}
                AND billing_type = 'subscription'
            `;
          }
          if (settled.settled) await stripe.customers.del(id);
        }
      }
      const updated = await sql`
        UPDATE account_deletion_requests SET
          billing_closed_at = CASE WHEN ${settled.settled} THEN clock_timestamp() ELSE NULL END,
          billing_next_attempt_at = clock_timestamp() + interval '1 minute',
          billing_lease_token = NULL, billing_lease_expires_at = NULL, billing_last_error_code = NULL
        WHERE id = ${job.id}::uuid AND billing_lease_token = ${job.leaseToken}::uuid
        RETURNING id
      `;
      if (updated.length !== 1) throw new Error("Billing cleanup lease was lost.");
      processed += 1;
    } catch (error) {
      failed = true;
      console.error("[account-deletion] Billing cleanup failed; it will be retried.", {
        errorType: error instanceof Error ? error.name : "unknown",
      });
      await sql`
        UPDATE account_deletion_requests SET billing_lease_token = NULL, billing_lease_expires_at = NULL,
          billing_last_error_code = 'billing_cleanup_failed',
          billing_next_attempt_at = clock_timestamp() + LEAST(billing_attempts, 30) * interval '1 minute'
        WHERE id = ${job.id}::uuid AND billing_lease_token = ${job.leaseToken}::uuid
      `;
    }
  }
  return { processed, failed };
}
