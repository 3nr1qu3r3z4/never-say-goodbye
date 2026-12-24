import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test("Stripe billing migration provisions idempotent purchases and preserves membership rules", {
  skip: process.env.ENTITLEMENTS_TEST_PGLITE ? false : "Set ENTITLEMENTS_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.ENTITLEMENTS_TEST_PGLITE);
  const bootstrap = new PGlite();
  const migrated = new PGlite();
  try {
    await bootstrap.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const migrationsPath = path.join(root, "db", "migrations");
    for (const file of fs.readdirSync(migrationsPath).filter((name) => /^\d+_.+\.sql$/.test(name)).sort()) {
      await migrated.exec(fs.readFileSync(path.join(migrationsPath, file), "utf8"));
    }

    for (const table of ["stripe_customers", "billing_orders", "stripe_webhook_events"]) {
      const columns = `SELECT column_name, data_type, is_nullable
        FROM information_schema.columns WHERE table_name = '${table}' ORDER BY ordinal_position`;
      assert.deepEqual((await bootstrap.query(columns)).rows, (await migrated.query(columns)).rows);
    }
    const functionDefinition = "SELECT pg_get_functiondef(oid) AS definition FROM pg_proc WHERE proname = 'apply_stripe_billing_event'";
    assert.deepEqual((await bootstrap.query(functionDefinition)).rows, (await migrated.query(functionDefinition)).rows);
    assert.equal((await migrated.query(
      "SELECT version FROM schema_migrations WHERE version = '058_stripe_billing'",
    )).rows.length, 1);

    const insertUser = async (id, email, membership = "free") => migrated.query(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name,
        display_style, membership, created_at, updated_at)
      VALUES ($1, $2, 'hash', 'Test', 'Member', 'Test Member', 'full-name', $3, '2026-01-01', '2026-01-01')
    `, [id, email, membership]);
    const insertCustomer = async (userId, customerId) => migrated.query(`
      INSERT INTO stripe_customers (user_id, stripe_customer_id) VALUES ($1, $2)
    `, [userId, customerId]);
    const insertOrder = async ({
      id, userId, product, amount, billingType, status = "pending",
      previousMembership = null, customerId, priceId, videoCapacity = 0, subscriptionId = null,
      verifiedAt = null,
    }) => migrated.query(`
      INSERT INTO billing_orders (
        id, user_id, product_key, price_id, amount_cents, currency, billing_type,
        status, previous_membership, stripe_customer_id, video_capacity, subscription_id, initial_payment_verified_at
      ) VALUES ($1::uuid, $2, $3, $4, $5, 'usd', $6, $7, $8, $9, $10, $11, $12::timestamptz)
    `, [id, userId, product, priceId, amount, billingType, status,
      previousMembership, customerId, videoCapacity, subscriptionId, verifiedAt]);
    const apply = async (values) => (await migrated.query(`
      SELECT apply_stripe_billing_event(
        $1, $2, $3::uuid, $4, $5, $6, $7, $8, $9, $10, $11, $12,
        $13::timestamptz, $14
      ) AS result
    `, values)).rows[0].result;

    const addOnOrder = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    await insertUser("addon-owner", "addon@example.test");
    await insertCustomer("addon-owner", "cus_addon");
    await insertOrder({
      id: addOnOrder, userId: "addon-owner", product: "more-moments-free",
      amount: 299, billingType: "one-time", customerId: "cus_addon",
      priceId: "price_addon", videoCapacity: 10,
    });
    const addOnEvent = [
      "evt_addon_paid", "checkout.session.completed", addOnOrder, "cs_addon",
      "cus_addon", "pi_addon", null, "price_addon", 299, "usd", "paid",
      null, null, null,
    ];
    assert.equal(await apply(addOnEvent), "paid");
    assert.equal(await apply(addOnEvent), "duplicate");
    assert.equal((await migrated.query(
      "SELECT SUM(video_capacity)::int AS capacity FROM billing_orders WHERE user_id = 'addon-owner' AND status = 'paid'",
    )).rows[0].capacity, 10);
    assert.equal((await migrated.query(
      "SELECT status FROM beta_access_reviews WHERE user_id = 'addon-owner'",
    )).rows[0].status, "not-grandfathered");

    const policy = JSON.stringify({
      free: {
        photos: 25, stories: 10, audioMoments: 5, cannotOpenUntil: 2,
        videos: { kind: "total", total: 5 },
      },
    });
    const checkVideoQuota = () => migrated.query(`
      SELECT enforce_membership_quota(
        'addon-owner', $1::jsonb, 'publish', NULL, 'shared', '', '', '', 'replace'
      )
    `, [policy]);
    for (let index = 0; index < 15; index += 1) {
      const momentId = `addon-moment-${index}`;
      await migrated.query(`
        INSERT INTO moments (id, user_id, kind, title, story, details_json, audience, created_at, updated_at)
        VALUES ($1, 'addon-owner', 'shared', 'Video', '', '{}', 'public', '2026-01-01', '2026-01-01')
      `, [momentId]);
      await migrated.query(`
        INSERT INTO moment_videos (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
        VALUES ($1, 'addon-owner', $2, $1, 'test.mp4', 'video/mp4', 1, 'attached')
      `, [`addon-video-${index}`, momentId]);
      if (index === 5) await checkVideoQuota();
    }
    await assert.rejects(checkVideoQuota(), /NSG_MEMBERSHIP_QUOTA:videos/);

    const plusAddonOrder = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    await insertUser("plus-addon-owner", "plus-addon@example.test", "legacy-plus");
    await insertCustomer("plus-addon-owner", "cus_plus_addon");
    await insertOrder({
      id: plusAddonOrder, userId: "plus-addon-owner", product: "more-moments-legacy-plus",
      amount: 499, billingType: "one-time", customerId: "cus_plus_addon",
      priceId: "price_plus_addon", videoCapacity: 25,
    });
    assert.equal(await apply([
      "evt_plus_addon_paid", "checkout.session.completed", plusAddonOrder, "cs_plus_addon",
      "cus_plus_addon", "pi_plus_addon", null, "price_plus_addon", 499, "usd", "paid",
      null, null, null,
    ]), "paid");
    await migrated.exec(`
      INSERT INTO moments (id,user_id,kind,title,story,audience,created_at,updated_at)
      SELECT 'plus-addon-m-' || n,'plus-addon-owner','shared','Video','','family','2026','2026'
      FROM generate_series(1,75) n;
      INSERT INTO moment_videos (id,user_id,moment_id,pathname,filename,content_type,size_bytes,state)
      SELECT 'plus-addon-v-' || n,'plus-addon-owner','plus-addon-m-' || n,'plus-addon-path-' || n,
        'v.mp4','video/mp4',1,'attached' FROM generate_series(1,75) n;
    `);
    const plusPolicy = JSON.stringify({ "legacy-plus": {
      photos: 500, stories: 500, audioMoments: 50, cannotOpenUntil: 25,
      videos: { kind: "total", total: 50 },
    } });
    const checkPlusVideo = () => migrated.query(`SELECT enforce_membership_quota(
      'plus-addon-owner',$1::jsonb,'publish',NULL,'shared','','','','replace')`, [plusPolicy]);
    await assert.rejects(checkPlusVideo(), /NSG_MEMBERSHIP_QUOTA:videos/);
    await migrated.query("UPDATE moments SET archived_at=CURRENT_TIMESTAMP WHERE id='plus-addon-m-75'");
    await checkPlusVideo();

    const monthlyOrder = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    await insertUser("monthly-owner", "monthly@example.test");
    await migrated.query("INSERT INTO beta_access_reviews (user_id, status) VALUES ('monthly-owner', 'grandfathered')");
    await insertCustomer("monthly-owner", "cus_monthly");
    await insertOrder({
      id: monthlyOrder, userId: "monthly-owner", product: "legacy-plus",
      amount: 499, billingType: "subscription", previousMembership: "free",
      customerId: "cus_monthly", priceId: "price_plus",
    });
    const periodEnd = "2026-02-01T00:00:00.000Z";
    const subscriptionEvent = [
      "evt_subscription_created", "customer.subscription.created", monthlyOrder, null,
      "cus_monthly", null, "sub_monthly", "price_plus", null, null, null,
      "active", periodEnd, false,
    ];
    assert.equal(await apply(subscriptionEvent), "pending");
    assert.equal(await apply(subscriptionEvent), "duplicate");
    for (const [eventId, status] of [["evt_initial_past_due", "past_due"], ["evt_initial_unpaid", "unpaid"]]) {
      assert.equal(await apply([
        eventId, "customer.subscription.updated", monthlyOrder, null,
        "cus_monthly", null, "sub_monthly", "price_plus", null, null, null,
        status, periodEnd, false,
      ]), "pending");
    }
    const checkout = [
      "evt_checkout_unpaid", "checkout.session.completed", monthlyOrder, "cs_monthly",
      "cus_monthly", null, "sub_monthly", "price_plus", 499, "usd", "unpaid",
      "active", periodEnd, false,
    ];
    assert.equal(await apply(checkout), "pending");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'monthly-owner'",
    )).rows[0].membership, "free");
    assert.equal((await migrated.query(
      "SELECT initial_payment_verified_at FROM billing_orders WHERE id = $1::uuid", [monthlyOrder],
    )).rows[0].initial_payment_verified_at, null);
    await assert.rejects(migrated.query(
      "UPDATE billing_orders SET status = 'past_due' WHERE id = $1::uuid", [monthlyOrder],
    ), /check constraint/i);

    const paidCheckout = [...checkout];
    paidCheckout[0] = "evt_checkout_paid";
    paidCheckout[1] = "checkout.session.async_payment_succeeded";
    paidCheckout[10] = "paid";
    paidCheckout[11] = "incomplete";
    const wrongAmount = [...paidCheckout];
    wrongAmount[8] = 1;
    await assert.rejects(apply(wrongAmount), /amount or currency/);
    assert.equal((await migrated.query(
      "SELECT initial_payment_verified_at FROM billing_orders WHERE id = $1::uuid", [monthlyOrder],
    )).rows[0].initial_payment_verified_at, null);
    assert.equal(await apply(paidCheckout), "pending");
    assert.equal(await apply(paidCheckout), "duplicate");
    assert.ok((await migrated.query(
      "SELECT initial_payment_verified_at FROM billing_orders WHERE id = $1::uuid", [monthlyOrder],
    )).rows[0].initial_payment_verified_at);
    assert.equal(await apply([
      "evt_late_expired", "checkout.session.expired", monthlyOrder, "cs_monthly",
      "cus_monthly", null, null, null, null, null, null, null, null, null,
    ]), "pending");
    assert.equal(await apply([
      "evt_verified_past_due", "customer.subscription.updated", monthlyOrder, null,
      "cus_monthly", null, "sub_monthly", "price_plus", null, null, null,
      "past_due", periodEnd, false,
    ]), "past_due");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'monthly-owner'",
    )).rows[0].membership, "legacy-plus");
    assert.equal((await migrated.query(
      "SELECT status FROM beta_access_reviews WHERE user_id = 'monthly-owner'",
    )).rows[0].status, "grandfathered");

    assert.equal(await apply([
      "evt_subscription_cancel_scheduled", "customer.subscription.updated", monthlyOrder,
      null, "cus_monthly", null, "sub_monthly", "price_plus", null, null, null,
      "active", periodEnd, true,
    ]), "active");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'monthly-owner'",
    )).rows[0].membership, "legacy-plus");
    assert.equal((await migrated.query(
      "SELECT cancel_at_period_end FROM billing_orders WHERE id = $1::uuid",
      [monthlyOrder],
    )).rows[0].cancel_at_period_end, true);

    assert.equal(await apply([
      "evt_subscription_deleted", "customer.subscription.deleted", monthlyOrder,
      null, "cus_monthly", null, "sub_monthly", "price_plus", null, null, null,
      "canceled", periodEnd, true,
    ]), "canceled");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'monthly-owner'",
    )).rows[0].membership, "free");
    paidCheckout[0] = "evt_paid_after_cancellation";
    paidCheckout[11] = "active";
    assert.equal(await apply(paidCheckout), "canceled");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'monthly-owner'",
    )).rows[0].membership, "free");

    const directPastDueOrder = "ffffffff-ffff-4fff-8fff-ffffffffffff";
    await insertUser("direct-owner", "direct@example.test");
    await insertCustomer("direct-owner", "cus_direct");
    await insertOrder({
      id: directPastDueOrder, userId: "direct-owner", product: "legacy-plus",
      amount: 499, billingType: "subscription", previousMembership: "free",
      customerId: "cus_direct", priceId: "price_plus",
    });
    const directPaid = [
      "evt_direct_paid", "checkout.session.completed", directPastDueOrder, "cs_direct",
      "cus_direct", null, "sub_direct", "price_plus", 499, "usd", "paid",
      "past_due", periodEnd, false,
    ];
    assert.equal(await apply(directPaid), "past_due");
    assert.equal(await apply(directPaid), "duplicate");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'direct-owner'",
    )).rows[0].membership, "legacy-plus");

    const failedOrder = "11111111-1111-4111-8111-111111111111";
    await insertUser("failed-owner", "failed@example.test", "legacy-plus");
    await insertCustomer("failed-owner", "cus_failed");
    await insertOrder({
      id: failedOrder, userId: "failed-owner", product: "legacy-plus",
      amount: 499, billingType: "subscription", previousMembership: "free",
      customerId: "cus_failed", priceId: "price_plus",
    });
    assert.equal(await apply([
      "evt_failed_cancel", "customer.subscription.deleted", failedOrder, null,
      "cus_failed", null, "sub_failed", "price_plus", null, null, null,
      "incomplete_expired", periodEnd, false,
    ]), "canceled");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'failed-owner'",
    )).rows[0].membership, "legacy-plus");

    const abandonedOrder = "33333333-3333-4333-8333-333333333333";
    await insertUser("abandoned-owner", "abandoned@example.test");
    await insertCustomer("abandoned-owner", "cus_abandoned");
    await insertOrder({
      id: abandonedOrder, userId: "abandoned-owner", product: "legacy-plus",
      amount: 499, billingType: "subscription", previousMembership: "free",
      customerId: "cus_abandoned", priceId: "price_plus",
    });
    assert.equal(await apply([
      "evt_abandoned", "checkout.session.expired", abandonedOrder, "cs_abandoned",
      "cus_abandoned", null, null, null, null, null, null, null, null, null,
    ]), "expired");
    assert.equal(await apply([
      "evt_abandoned_late", "customer.subscription.created", abandonedOrder, null,
      "cus_abandoned", null, "sub_abandoned", "price_plus", null, null, null,
      "active", periodEnd, false,
    ]), "expired");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'abandoned-owner'",
    )).rows[0].membership, "free");

    const foreverOrder = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    await insertUser("forever-owner", "forever@example.test");
    await insertCustomer("forever-owner", "cus_forever");
    await insertOrder({
      id: foreverOrder, userId: "forever-owner", product: "legacy-forever",
      amount: 29900, billingType: "one-time", customerId: "cus_forever",
      priceId: "price_forever",
    });
    assert.equal(await apply([
      "evt_forever_paid", "checkout.session.completed", foreverOrder, "cs_forever",
      "cus_forever", "pi_forever", null, "price_forever", 29900, "usd",
      "paid", null, null, null,
    ]), "paid");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'forever-owner'",
    )).rows[0].membership, "legacy-forever");
    assert.equal((await migrated.query(
      "SELECT COUNT(*)::int AS count FROM lifetime_memberships WHERE current_owner_user_id = 'forever-owner'",
    )).rows[0].count, 1);
    assert.equal((await migrated.query(
      "SELECT COUNT(*)::int AS count FROM lifetime_provisioning_grants",
    )).rows[0].count, 0);

    const transferredOrder = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    await insertUser("transferred-owner", "transferred@example.test", "legacy-forever");
    await insertCustomer("transferred-owner", "cus_transferred");
    await migrated.query("INSERT INTO lifetime_memberships (current_owner_user_id) VALUES ('transferred-owner')");
    await insertOrder({
      id: transferredOrder, userId: "transferred-owner", product: "legacy-plus",
      amount: 499, billingType: "subscription", status: "active",
      previousMembership: "free", customerId: "cus_transferred",
      priceId: "price_plus", subscriptionId: "sub_transferred",
      verifiedAt: periodEnd,
    });
    assert.equal(await apply([
      "evt_transferred_owner", "customer.subscription.updated", transferredOrder,
      null, "cus_transferred", null, "sub_transferred", "price_plus", null, null,
      null, "active", periodEnd, false,
    ]), "lifetime_supersedes");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'transferred-owner'",
    )).rows[0].membership, "legacy-forever");

    const signedOrder = "22222222-2222-4222-8222-222222222222";
    await insertUser("signed-owner", "signed@example.test");
    await insertCustomer("signed-owner", "cus_signed");
    await insertOrder({
      id: signedOrder, userId: "signed-owner", product: "family-legacy",
      amount: 799, billingType: "subscription", previousMembership: "free",
      customerId: "cus_signed", priceId: "price_family",
    });
    const Stripe = createRequire(import.meta.url)("stripe");
    const stripe = new Stripe("sk_test_synthetic");
    const secret = "whsec_synthetic";
    const subscription = {
      id: "sub_signed", customer: "cus_signed", status: "active", cancel_at_period_end: false,
      metadata: { order_id: signedOrder },
      items: { data: [{ price: { id: "price_family" }, current_period_end: 1800000000 }] },
    };
    const session = {
      id: "cs_signed", mode: "subscription", customer: "cus_signed", payment_intent: null,
      subscription: "sub_signed", amount_total: 799, currency: "usd", payment_status: "unpaid",
      metadata: { order_id: signedOrder }, line_items: { data: [{ quantity: 1, price: { id: "price_family" } }] },
    };
    const sql = async (strings, ...values) => {
      const query = strings.join("");
      if (query.includes("apply_stripe_billing_event")) return [{ result: await apply(values) }];
      if (query.includes("account_deletion_accounting_records")) {
        return (await migrated.query(
          "SELECT EXISTS (SELECT 1 FROM account_deletion_accounting_records WHERE order_id = $1::uuid) AS found",
          values,
        )).rows;
      }
      if (query.includes("JOIN lifetime_memberships")) return [];
      throw new Error("Unexpected webhook SQL");
    };
    const dependencies = {
      stripe: { default: Stripe },
      "next/cache": { revalidatePath() {} },
      "next/server": { NextResponse: { json: (body, init) => new Response(JSON.stringify(body), init) } },
      "@/lib/db": { getSql: () => sql },
      "@/lib/stripe": {
        expectedStripeLivemode: () => false,
        getStripeWebhookSecret: () => secret,
        getStripe: () => ({
          webhooks: stripe.webhooks,
          checkout: { sessions: { retrieve: async () => session } },
          subscriptions: { retrieve: async () => subscription },
        }),
      },
    };
    const exports = {};
    const webhook = ts.transpileModule(fs.readFileSync(path.join(root, "app", "api", "stripe", "webhook", "route.ts"), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText;
    vm.runInNewContext(webhook, {
      exports, console,
      require: (name) => {
        if (!(name in dependencies)) throw new Error(`Unexpected webhook import: ${name}`);
        return dependencies[name];
      },
    });
    const send = async (id, type, object, invalidSignature = false) => {
      const payload = JSON.stringify({ id, type, livemode: false, data: { object } });
      const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: invalidSignature ? "whsec_wrong" : secret });
      return exports.POST(new Request("https://example.test/api/stripe/webhook", {
        method: "POST", headers: { "stripe-signature": signature }, body: payload,
      }));
    };
    assert.equal((await send("evt_bad_signature", "customer.subscription.created", subscription, true)).status, 400);
    const createdResponse = await send("evt_signed_created", "customer.subscription.created", subscription);
    assert.equal((await createdResponse.json()).result, "pending");
    const unpaidResponse = await send("evt_signed_unpaid", "checkout.session.completed", session);
    assert.equal((await unpaidResponse.json()).result, "pending");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'signed-owner'",
    )).rows[0].membership, "free");
    session.payment_status = "paid";
    const paidResponse = await send("evt_signed_paid", "checkout.session.async_payment_succeeded", session);
    assert.equal((await paidResponse.json()).result, "active");
    const duplicateResponse = await send("evt_signed_paid", "checkout.session.async_payment_succeeded", session);
    assert.equal((await duplicateResponse.json()).result, "duplicate");
    subscription.status = "past_due";
    const pastDueResponse = await send("evt_signed_past_due", "customer.subscription.updated", subscription);
    assert.equal((await pastDueResponse.json()).result, "past_due");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'signed-owner'",
    )).rows[0].membership, "family-legacy");
    subscription.status = "canceled";
    const canceledResponse = await send("evt_signed_canceled", "customer.subscription.deleted", subscription);
    assert.equal((await canceledResponse.json()).result, "canceled");
    assert.equal((await migrated.query(
      "SELECT membership FROM users WHERE id = 'signed-owner'",
    )).rows[0].membership, "free");
  } finally {
    await bootstrap.close();
    await migrated.close();
  }
});
