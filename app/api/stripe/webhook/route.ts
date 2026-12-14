import Stripe from "stripe";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { expectedStripeLivemode, getStripe, getStripeWebhookSecret } from "@/lib/stripe";

const orderIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function objectId(value: string | { id: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id ?? null;
}

function priceIdFromSubscription(subscription: Stripe.Subscription) {
  if (subscription.items.data.length !== 1) {
    throw new Error("Stripe subscription must contain exactly one price.");
  }
  const price = subscription.items.data[0].price;
  if (!price) throw new Error("Stripe subscription item has no price.");
  return typeof price === "string" ? price : price.id;
}

function currentPeriodEnd(subscription: Stripe.Subscription) {
  const end = subscription.items.data[0]?.current_period_end;
  if (!end) throw new Error("Stripe subscription has no current period end.");
  return new Date(end * 1000).toISOString();
}

async function applyEvent(event: Stripe.Event) {
  const eventObject = event.data.object;
  if ("metadata" in eventObject) {
    const archivedOrderId = eventObject.metadata?.order_id;
    if (archivedOrderId && orderIdPattern.test(archivedOrderId)) {
      const [archived] = await getSql()`
        SELECT EXISTS (SELECT 1 FROM account_deletion_accounting_records WHERE order_id = ${archivedOrderId}::uuid) AS found
      ` as { found: boolean }[];
      if (archived?.found) return "ignored";
    }
  }
  const stripe = getStripe();
  let orderId: string | null = null;
  let sessionId: string | null = null;
  let customerId: string | null = null;
  let paymentIntentId: string | null = null;
  let subscriptionId: string | null = null;
  let priceId: string | null = null;
  let amountCents: number | null = null;
  let currency: string | null = null;
  let paymentStatus: string | null = null;
  let subscriptionStatus: string | null = null;
  let periodEnd: string | null = null;
  let cancelAtPeriodEnd: boolean | null = null;

  if (event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded") {
    const eventSession = event.data.object as Stripe.Checkout.Session;
    orderId = eventSession.metadata?.order_id ?? null;
    if (!orderId) {
      console.error("Stripe Checkout event did not include billing order metadata", {
        eventId: event.id, eventType: event.type,
      });
      return "ignored";
    }
    const session = await stripe.checkout.sessions.retrieve(eventSession.id, {
      expand: ["line_items.data.price"],
    });
    const items = session.line_items?.data ?? [];
    if (items.length !== 1 || items[0].quantity !== 1) {
      throw new Error("Stripe Checkout session does not match the single-item purchase model.");
    }
    if (!items[0].price) throw new Error("Stripe Checkout line item has no price.");
    priceId = typeof items[0].price === "string" ? items[0].price : items[0].price.id;
    sessionId = session.id;
    customerId = objectId(session.customer);
    paymentIntentId = objectId(session.payment_intent);
    amountCents = session.amount_total;
    currency = session.currency;
    paymentStatus = session.payment_status;
    if (session.mode === "subscription") {
      subscriptionId = objectId(session.subscription);
      if (!subscriptionId) throw new Error("Stripe Checkout session has no subscription.");
      const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
        expand: ["items.data.price"],
      });
      subscriptionStatus = subscription.status;
      priceId = priceIdFromSubscription(subscription);
      periodEnd = currentPeriodEnd(subscription);
      cancelAtPeriodEnd = subscription.cancel_at_period_end;
    }
  } else if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;
    orderId = session.metadata?.order_id ?? null;
    sessionId = session.id;
    customerId = objectId(session.customer);
  } else if (event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted") {
    const eventSubscription = event.data.object as Stripe.Subscription;
    orderId = eventSubscription.metadata?.order_id ?? null;
    if (!orderId) {
      console.error("Stripe subscription event did not include billing order metadata", {
        eventId: event.id, eventType: event.type,
      });
      return "ignored";
    }
    const subscription = event.type !== "customer.subscription.deleted"
      ? await stripe.subscriptions.retrieve(eventSubscription.id, { expand: ["items.data.price"] })
      : eventSubscription;
    subscriptionId = subscription.id;
    customerId = objectId(subscription.customer);
    priceId = priceIdFromSubscription(subscription);
    subscriptionStatus = subscription.status;
    periodEnd = currentPeriodEnd(subscription);
    cancelAtPeriodEnd = subscription.cancel_at_period_end;
  } else {
    return "ignored";
  }

  if (typeof orderId !== "string" || !orderIdPattern.test(orderId)) {
    throw new Error("Stripe event contains an invalid billing order identifier.");
  }

  const sql = getSql();
  const [rows] = await sql`
    SELECT apply_stripe_billing_event(
      ${event.id}, ${event.type}, ${orderId}::uuid, ${sessionId}, ${customerId},
      ${paymentIntentId}, ${subscriptionId}, ${priceId}, ${amountCents},
      ${currency}, ${paymentStatus}, ${subscriptionStatus}, ${periodEnd}::timestamptz,
      ${cancelAtPeriodEnd}
    ) AS result
  ` as { result: string }[];

  if ((rows?.result === "lifetime_supersedes" || rows?.result === "duplicate") && subscriptionId) {
    const [order] = await sql`
      SELECT b.id FROM billing_orders b
      JOIN lifetime_memberships l ON l.current_owner_user_id = b.user_id
      WHERE b.subscription_id = ${subscriptionId} AND b.cancel_at_period_end = FALSE
    ` as { id: string }[];
    if (order) {
      const updated = await stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      });
      await sql`UPDATE billing_orders SET cancel_at_period_end = ${updated.cancel_at_period_end},
          current_period_end = to_timestamp(${updated.items.data[0]?.current_period_end ?? null}),
          updated_at = clock_timestamp()
        WHERE id = ${order.id}`;
    }
  }
  if (rows?.result !== "duplicate" && rows?.result !== "ignored") {
    for (const path of ["/my-profile/membership", "/pricing"]) revalidatePath(path);
  }
  return rows?.result ?? "processed";
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, getStripeWebhookSecret());
  } catch (error) {
    if (error instanceof Stripe.errors.StripeSignatureVerificationError || error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid Stripe webhook signature or payload." }, { status: 400 });
    }
    throw error;
  }

  const expectedLivemode = expectedStripeLivemode();
  if (event.livemode !== expectedLivemode) {
    console.error("Stripe webhook mode does not match the configured secret key", {
      eventId: event.id, eventLivemode: event.livemode, expectedLivemode,
    });
    return NextResponse.json({ error: "Stripe event mode does not match this environment." }, { status: 400 });
  }

  const result = await applyEvent(event);
  return NextResponse.json({ received: true, result });
}
