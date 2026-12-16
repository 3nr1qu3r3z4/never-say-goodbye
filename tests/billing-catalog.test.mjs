import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies = {}, env = {}) {
  const compiled = ts.transpileModule(fs.readFileSync(path.join(root, relativePath), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    process: { env },
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

const plans = loadModule("lib/membership-plans.ts");
const catalog = loadModule("lib/billing-catalog.ts", {
  "@/lib/membership-plans": plans,
});

test("Stripe product catalog uses only approved membership and More Moments prices", () => {
  for (const [key, amount, billingType, videoCapacity] of [
    ["legacy-plus", 499, "subscription", 0],
    ["family-legacy", 799, "subscription", 0],
    ["legacy-forever", 29900, "one-time", 0],
    ["more-moments-free", 299, "one-time", 10],
    ["more-moments-legacy-plus", 499, "one-time", 25],
  ]) {
    const product = catalog.billingProduct(key);
    assert.equal(product.priceCents, amount);
    assert.equal(product.billingType, billingType);
    assert.equal(product.videoCapacity, videoCapacity);
  }
  assert.equal(catalog.isBillingProductKey("more-moments-free"), true);
  assert.equal(catalog.isBillingProductKey("custom-price"), false);
});

test("Stripe prices must match amount, currency, mode, interval, and key environment", () => {
  const product = catalog.billingProduct("legacy-plus");
  const price = {
    active: true,
    currency: "usd",
    unit_amount: 499,
    type: "recurring",
    recurring: { interval: "month" },
    livemode: false,
  };
  assert.doesNotThrow(() => catalog.assertStripePriceMatches(price, product, false));
  assert.throws(() => catalog.assertStripePriceMatches({ ...price, unit_amount: 500 }, product, false), /does not match/);
  assert.throws(() => catalog.assertStripePriceMatches({ ...price, livemode: true }, product, false), /does not match/);
  assert.throws(() => catalog.assertStripePriceMatches({ ...price, recurring: { interval: "year" } }, product, false), /does not match/);
  assert.throws(() => catalog.assertStripePriceMatches({ ...price, recurring: { interval: "month", interval_count: 3 } }, product, false), /does not match/);
  assert.throws(() => catalog.assertStripePriceMatches({ ...price, active: false }, product, false), /does not match/);
});

test("Stripe mode detection supports restricted keys and rejects unknown key modes", () => {
  const env = {};
  const stripe = loadModule("lib/stripe.ts", { "server-only": {}, stripe: {} }, env);
  for (const [key, expected] of [
    ["sk_test_example", false],
    ["rk_test_example", false],
    ["sk_live_example", true],
    ["rk_live_example", true],
  ]) {
    env.STRIPE_SECRET_KEY = key;
    assert.equal(stripe.expectedStripeLivemode(), expected);
  }
  for (const key of ["pk_live_example", "rk_unknown_example"]) {
    env.STRIPE_SECRET_KEY = key;
    assert.throws(() => stripe.expectedStripeLivemode(), /invalid mode/);
  }
});

test("Checkout uses Stripe's payment mode for one-time products and enforces each More Moments offer's membership", async () => {
  let membership = "free";
  let betaAccess = "not-grandfathered";
  let hasLifetimeOwnership = false;
  const sessions = [];
  let priceRequests = 0;
  const sql = async (strings) => {
    const query = strings.join("?");
    if (query.includes("begin_account_checkout")) return [{ id: "00000000-0000-4000-8000-000000000001" }];
    if (query.includes("finish_account_checkout") || query.includes("assert_account_checkout")) return [];
    if (query.includes("SELECT u.membership")) {
      return [{ membership, betaAccess, hasLifetimeOwnership, hasTransferHistory: false }];
    }
    if (query.includes('SELECT product_key AS "productKey", status')) return [];
    if (query.includes('checkout_session_id AS "sessionId"')) return [];
    if (query.includes('SELECT stripe_customer_id AS "customerId"')) return [{ customerId: "cus_test" }];
    if (query.includes("INSERT INTO billing_orders")) return [{ id: "order_test" }];
    if (query.includes("UPDATE billing_orders SET checkout_session_id")) return [];
    throw new Error(`Unexpected SQL in test: ${query}`);
  };
  const stripe = {
    prices: { retrieve: async (id) => {
      priceRequests++;
      const product = catalog.billingProduct(id);
      return {
        active: true, currency: "usd", unit_amount: product.priceCents,
        type: product.billingType === "subscription" ? "recurring" : "one_time",
        recurring: product.billingType === "subscription" ? { interval: "month", interval_count: 1 } : null,
        livemode: false,
      };
    } },
    checkout: { sessions: { create: async (params) => {
      sessions.push(params);
      return { id: "cs_test", url: "https://checkout.stripe.test/session" };
    } } },
  };
  const env = {
    STRIPE_CHECKOUT_ENABLED: "true",
    ...Object.fromEntries(catalog.billingProductKeys.map((key) => [catalog.stripePriceEnvironmentName(key), key])),
  };
  const billing = loadModule("lib/billing.ts", {
    "server-only": {},
    stripe: { default: { errors: { StripeError: class StripeError extends Error {} } } },
    "@/lib/db": { getSql: () => sql },
    "@/lib/billing-catalog": catalog,
    "@/lib/checkout-enabled": loadModule("lib/checkout-enabled.ts", { "server-only": {} }, env),
    "@/lib/stripe": {
      getAppUrl: () => "https://preview.example.test",
      getStripe: () => stripe,
      expectedStripeLivemode: () => false,
    },
  }, env);
  const user = { id: "user_test", email: "test@example.test", displayName: "Test" };

  for (const key of ["legacy-forever", "more-moments-free"]) {
    await billing.createCheckout(user, key);
    assert.equal(sessions.at(-1).mode, "payment");
  }
  await billing.createCheckout(user, "legacy-plus");
  assert.equal(sessions.at(-1).mode, "subscription");
  await assert.rejects(billing.createCheckout(user, "more-moments-legacy-plus"), /not available for your current membership/);
  membership = "legacy-plus";
  await billing.createCheckout(user, "more-moments-legacy-plus");
  assert.equal(sessions.at(-1).mode, "payment");
  await assert.rejects(billing.createCheckout(user, "more-moments-free"), /not available for your current membership/);
  assert.equal(sessions.length, 4);
  membership = "free";
  const before = priceRequests;
  for (betaAccess of ["grandfathered", null]) {
    for (const key of ["legacy-plus", "more-moments-free"]) {
      await assert.rejects(billing.createCheckout(user, key), /not eligible/);
    }
  }
  betaAccess = "not-grandfathered";
  hasLifetimeOwnership = true;
  await assert.rejects(billing.createCheckout(user, "more-moments-free"), /already has Legacy Forever/);
  hasLifetimeOwnership = false;
  membership = "legacy-forever";
  await assert.rejects(billing.createCheckout(user, "legacy-plus"), /already has Legacy Forever/);
  assert.equal(priceRequests, before);
  assert.equal(sessions.length, 4);
});

test("Checkout is disabled by default and cannot reuse or create a session when stopped", async () => {
  const env = {};
  const billing = loadModule("lib/billing.ts", {
    "server-only": {},
    stripe: { default: { errors: { StripeError: class StripeError extends Error {} } } },
    "@/lib/db": { getSql: () => { throw new Error("Checkout reached the database"); } },
    "@/lib/billing-catalog": catalog,
    "@/lib/checkout-enabled": loadModule("lib/checkout-enabled.ts", { "server-only": {} }, env),
    "@/lib/stripe": {
      getAppUrl: () => { throw new Error("Checkout read the application URL"); },
      getStripe: () => { throw new Error("Checkout reached Stripe"); },
      expectedStripeLivemode: () => false,
    },
  }, env);
  const user = { id: "user_test", email: "test@example.test", displayName: "Test" };

  for (const setting of [undefined, "false", "TRUE"]) {
    env.STRIPE_CHECKOUT_ENABLED = setting;
    for (const key of catalog.billingProductKeys) {
      await assert.rejects(billing.createCheckout(user, key), /Checkout is temporarily unavailable/);
    }
  }
});
