import "server-only";

import Stripe from "stripe";
import { getSql } from "@/lib/db";
import {
  assertStripePriceMatches,
  billingProduct,
  isBillingProductKey,
  stripePriceEnvironmentName,
  type BillingProductKey,
} from "@/lib/billing-catalog";
import { getAppUrl, getStripe, expectedStripeLivemode } from "@/lib/stripe";
import { isCheckoutEnabled } from "@/lib/checkout-enabled";
import type { BillingErrorCode } from "@/lib/locales/billing";

export class BillingError extends Error {
  constructor(message: string, public readonly code: BillingErrorCode) {
    super(message);
  }
}

type BillingAccount = {
  membership: string;
  betaAccess: string | null;
  hasLifetimeOwnership: boolean;
  hasTransferHistory: boolean;
};

function isUniqueViolation(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "23505");
}

async function checkoutPrice(key: BillingProductKey) {
  const product = billingProduct(key);
  const priceId = process.env[stripePriceEnvironmentName(key)];
  if (!priceId) throw new BillingError(`The ${product.name} price is not configured.`, "priceNotConfigured");
  let price: Stripe.Price;
  try {
    price = await getStripe().prices.retrieve(priceId);
  } catch (error) {
    if (error instanceof Stripe.errors.StripeError) {
      console.error("Stripe Price verification failed", {
        type: error.type, code: error.code, requestId: error.requestId,
      });
      throw new BillingError("This purchase is temporarily unavailable.", "purchaseUnavailable");
    }
    throw error;
  }
  try {
    assertStripePriceMatches(price, product, expectedStripeLivemode());
  } catch (error) {
    if (error instanceof Error) throw new BillingError(error.message, "priceMismatch");
    throw error;
  }
  return { product, priceId };
}

async function currentAccount(userId: string): Promise<BillingAccount> {
  const sql = getSql();
  const [account] = await sql`
    SELECT u.membership, r.status AS "betaAccess",
      EXISTS (SELECT 1 FROM lifetime_memberships l WHERE l.current_owner_user_id = u.id) AS "hasLifetimeOwnership",
      EXISTS (SELECT 1 FROM successor_transfers t
        WHERE t.original_owner_user_id = u.id OR t.successor_user_id = u.id) AS "hasTransferHistory"
    FROM users u LEFT JOIN beta_access_reviews r ON r.user_id = u.id WHERE u.id = ${userId}
  ` as BillingAccount[];
  if (!account) throw new BillingError("Your account is unavailable.", "accountUnavailable");
  return account;
}

async function existingCheckout(userId: string, key: BillingProductKey) {
  const sql = getSql();
  const [order] = await sql`
    SELECT id, product_key AS "productKey", checkout_session_id AS "sessionId"
    FROM billing_orders
    WHERE user_id = ${userId} AND status = 'pending'
      AND product_key = ${key}
    ORDER BY created_at DESC LIMIT 1
  ` as { id: string; productKey: BillingProductKey; sessionId: string | null }[];
  if (!order) return null;
  if (!order.sessionId) {
    throw new BillingError("Checkout is being prepared. Please try again in a moment.", "checkoutPreparing");
  }
  let session: Stripe.Response<Stripe.Checkout.Session>;
  try {
    session = await getStripe().checkout.sessions.retrieve(order.sessionId);
  } catch (error) {
    if (error instanceof Stripe.errors.StripeError) {
      console.error("Existing Stripe Checkout session could not be retrieved", {
        type: error.type, code: error.code, requestId: error.requestId,
      });
      if (error.code === "resource_missing") {
        await sql`UPDATE billing_orders SET status = 'failed', updated_at = clock_timestamp()
          WHERE id = ${order.id} AND status = 'pending'`;
        return null;
      }
      throw new BillingError("The existing checkout could not be verified. Please try again later.", "checkoutUnverified");
    }
    throw error;
  }
  if (session.status === "open" && session.url) return session.url;
  if (session.status === "expired") {
    await sql`UPDATE billing_orders SET status = 'expired', updated_at = clock_timestamp()
      WHERE id = ${order.id} AND status = 'pending'`;
    return null;
  }
  throw new BillingError("This checkout is already being processed.", "checkoutProcessing");
}

async function assertCheckoutOperation(userId: string, operationId: string) {
  await getSql()`SELECT assert_account_checkout(${userId}, ${operationId}::uuid)`;
}

async function stripeCustomer(userId: string, email: string, name: string, operationId: string) {
  const sql = getSql();
  const [existing] = await sql`
    SELECT stripe_customer_id AS "customerId" FROM stripe_customers WHERE user_id = ${userId}
  ` as { customerId: string }[];
  if (existing) return existing.customerId;

  let customer: Stripe.Response<Stripe.Customer>;
  await assertCheckoutOperation(userId, operationId);
  const recorded = await sql`
    UPDATE account_checkout_operations SET customer_creation_email = ${email},
      customer_creation_name = ${name}, customer_creation_pending = TRUE
    WHERE id = ${operationId}::uuid AND user_id = ${userId} AND finished_at IS NULL
    RETURNING id
  `;
  if (recorded.length !== 1) throw new Error("Could not record the Stripe customer request.");
  try {
    customer = await getStripe().customers.create(
      { email, name, metadata: { nsg_user_id: userId } },
      { idempotencyKey: `nsg-customer-${userId}`, timeout: 30000, maxNetworkRetries: 1 },
    );
  } catch (error) {
    if (error instanceof Stripe.errors.StripeError) {
      console.error("Stripe Customer creation failed", {
        type: error.type, code: error.code, requestId: error.requestId,
      });
      throw new BillingError("Checkout could not be started. Please try again.", "checkoutStartFailed");
    }
    throw error;
  }
  await sql`INSERT INTO stripe_customers (user_id, stripe_customer_id)
    VALUES (${userId}, ${customer.id}) ON CONFLICT (user_id) DO NOTHING`;
  const [saved] = await sql`
    SELECT stripe_customer_id AS "customerId" FROM stripe_customers WHERE user_id = ${userId}
  ` as { customerId: string }[];
  if (!saved) throw new Error("Could not save the Stripe customer mapping.");
  if (saved.customerId !== customer.id) throw new Error("Stripe customer mapping does not match the created customer.");
  await sql`
    UPDATE account_checkout_operations SET customer_creation_pending = FALSE,
      customer_creation_email = NULL, customer_creation_name = NULL
    WHERE id = ${operationId}::uuid AND user_id = ${userId}
  `;
  return saved.customerId;
}

export async function createCheckout(user: {
  id: string;
  email: string;
  displayName: string;
}, key: BillingProductKey) {
  if (!isCheckoutEnabled()) {
    throw new BillingError("Checkout is temporarily unavailable. Please try again later.", "checkoutDisabled");
  }
  const sql = getSql();
  const [operation] = await sql`SELECT begin_account_checkout(${user.id}) AS id` as { id: string }[];
  if (!operation?.id) throw new Error("Checkout operation could not be started.");
  try {
    return await createCheckoutWithOperation(user, key, operation.id);
  } finally {
    await sql`SELECT finish_account_checkout(${user.id}, ${operation.id}::uuid)`;
  }
}

async function createCheckoutWithOperation(user: {
  id: string;
  email: string;
  displayName: string;
}, key: BillingProductKey, operationId: string) {
  const account = await currentAccount(user.id);
  if (account.betaAccess !== "not-grandfathered") {
    throw new BillingError("Your account is not eligible for this purchase.", "accountPurchaseUnavailable");
  }
  if (account.membership === "legacy-forever" || account.hasLifetimeOwnership) {
    throw new BillingError("Your account already has Legacy Forever access.", "alreadyForever");
  }
  if (account.membership === "tier-2" || account.membership === "tier-3") {
    throw new BillingError("Your existing membership needs an account review before it can be changed.", "membershipReview");
  }
  const { product, priceId } = await checkoutPrice(key);
  const appUrl = getAppUrl();

  const sql = getSql();
  const [selectedSubscription] = await sql`
    SELECT product_key AS "productKey", status FROM billing_orders
    WHERE user_id = ${user.id} AND billing_type = 'subscription'
      AND status IN ('pending', 'active', 'past_due')
    ORDER BY created_at DESC LIMIT 1
  ` as { productKey: string; status: string }[];
  let currentSubscription: { productKey: string; status: string } | undefined = selectedSubscription;
  if (currentSubscription) {
    if (currentSubscription.status === "pending") {
      if (!isBillingProductKey(currentSubscription.productKey)) {
        throw new Error("Stored billing order has an unknown product.");
      }
      const url = await existingCheckout(user.id, currentSubscription.productKey);
      if (url) {
        if (currentSubscription.productKey !== key) {
          throw new BillingError("Another checkout is already in progress for this account.", "otherCheckout");
        }
        return url;
      }
      currentSubscription = undefined;
    } else if (product.billingType === "subscription" || key === "legacy-forever") {
      if (key === "legacy-forever") {
        throw new BillingError("Cancel your active membership and wait for its current billing period to end before purchasing Legacy Forever.", "cancelBeforeForever");
      }
      throw new BillingError("A paid membership is already active. Cancel it and wait until the current billing period ends before choosing another plan.", "cancelBeforePlan");
    }
  }

  if (!currentSubscription || currentSubscription.status !== "pending") {
    const openCheckout = await existingCheckout(user.id, key);
    if (openCheckout) return openCheckout;
  }

  if (key.startsWith("more-moments-")) {
    if ((key === "more-moments-free" && account.membership !== "free") ||
        (key === "more-moments-legacy-plus" && account.membership !== "legacy-plus")) {
      throw new BillingError("This More Moments offer is not available for your current membership.", "offerUnavailable");
    }
  } else {
    if (account.hasLifetimeOwnership || account.membership === "legacy-forever") {
      throw new BillingError("Your account already has Legacy Forever access.", "alreadyForever");
    }
    if (account.hasTransferHistory) {
      throw new BillingError("Transferred Lifetime ownership requires account review before another purchase.", "transferReview");
    }
    if (account.membership === key) {
      throw new BillingError("Your account already has this membership.", "alreadyMember");
    }
  }

  const customerId = await stripeCustomer(user.id, user.email, user.displayName, operationId);
  let order: { id: string } | undefined;
  try {
    [order] = await sql`
      INSERT INTO billing_orders (
        user_id, product_key, price_id, amount_cents, currency, billing_type, status,
        previous_membership, stripe_customer_id, video_capacity
      ) VALUES (
        ${user.id}, ${product.key}, ${priceId}, ${product.priceCents}, 'usd',
        ${product.billingType}, 'pending',
        ${product.billingType === "subscription" ? account.membership : null},
        ${customerId}, ${product.videoCapacity}
      )
      RETURNING id
    ` as { id: string }[];
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new BillingError("Another checkout is already in progress for this account.", "otherCheckout");
    }
    throw error;
  }
  if (!order) throw new Error("Could not create the billing order.");

  let session: Stripe.Response<Stripe.Checkout.Session>;
  try {
    await assertCheckoutOperation(user.id, operationId);
    session = await getStripe().checkout.sessions.create({
      mode: product.billingType === "subscription" ? "subscription" : "payment",
      allowed_payment_method_types: ["card"],
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: priceId, quantity: 1 }],
      metadata: { order_id: order.id, product_key: product.key },
      ...(product.billingType === "subscription"
        ? { subscription_data: { metadata: { order_id: order.id, product_key: product.key } } }
        : { payment_intent_data: { metadata: { order_id: order.id, product_key: product.key } } }),
      success_url: `${appUrl}/billing/return?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/pricing?checkout=cancelled`,
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
    }, { idempotencyKey: `nsg-checkout-${order.id}`, timeout: 30000, maxNetworkRetries: 1 });
  } catch (error) {
    await sql`UPDATE billing_orders SET status = 'failed', updated_at = clock_timestamp()
      WHERE id = ${order.id} AND status = 'pending'`;
    if (error instanceof Stripe.errors.StripeError) {
      console.error("Stripe Checkout session creation failed", {
        type: error.type, code: error.code, requestId: error.requestId,
      });
      throw new BillingError("Checkout could not be started. Please try again.", "checkoutStartFailed");
    }
    throw error;
  }

  if (!session.url) {
    await sql`UPDATE billing_orders SET status = 'failed', updated_at = clock_timestamp()
      WHERE id = ${order.id} AND status = 'pending'`;
    throw new BillingError("Stripe did not provide a Checkout URL.", "checkoutUrlMissing");
  }
  await sql`UPDATE billing_orders SET checkout_session_id = ${session.id},
      updated_at = clock_timestamp() WHERE id = ${order.id}`;
  return session.url;
}

export async function currentSubscription(userId: string) {
  const sql = getSql();
  const [row] = await sql`
    SELECT subscription_id AS "subscriptionId", status,
      cancel_at_period_end AS "cancelAtPeriodEnd", current_period_end AS "currentPeriodEnd"
    FROM billing_orders WHERE user_id = ${userId} AND billing_type = 'subscription'
      AND status IN ('active', 'past_due')
    ORDER BY created_at DESC LIMIT 1
  ` as {
    subscriptionId: string;
    status: "active" | "past_due";
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: Date | string | null;
  }[];
  return row ?? null;
}

export async function cancelMembershipAtPeriodEnd(userId: string) {
  const sql = getSql();
  const [order] = await sql`
    SELECT id, subscription_id AS "subscriptionId"
    FROM billing_orders WHERE user_id = ${userId} AND billing_type = 'subscription'
      AND status IN ('active', 'past_due') AND cancel_at_period_end = FALSE
    ORDER BY created_at DESC LIMIT 1
  ` as { id: string; subscriptionId: string | null }[];
  if (!order?.subscriptionId) {
    throw new BillingError("There is no active membership subscription to cancel.", "noSubscription");
  }

  let subscription: Stripe.Response<Stripe.Subscription>;
  try {
    subscription = await getStripe().subscriptions.update(order.subscriptionId, {
      cancel_at_period_end: true,
    });
  } catch (error) {
    if (error instanceof Stripe.errors.StripeError) {
      console.error("Stripe membership cancellation failed", {
        type: error.type, code: error.code, requestId: error.requestId,
      });
      throw new BillingError("Cancellation could not be requested. Please try again.", "cancellationFailed");
    }
    throw error;
  }
  await sql`UPDATE billing_orders SET cancel_at_period_end = ${subscription.cancel_at_period_end},
      current_period_end = to_timestamp(${subscription.items.data[0]?.current_period_end ?? null}),
      updated_at = clock_timestamp()
    WHERE id = ${order.id} AND status IN ('active', 'past_due')`;
  const periodEnd = subscription.items.data[0]?.current_period_end;
  if (!periodEnd) throw new Error("Stripe subscription has no current period end.");
  return periodEnd;
}
