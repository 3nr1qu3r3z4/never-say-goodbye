import "server-only";

import Stripe from "stripe";

export class BillingConfigurationError extends Error {}

let client: Stripe | undefined;
let configuredKey: string | undefined;

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new BillingConfigurationError("Payments are not configured yet.");
  if (!client || configuredKey !== key) {
    client = new Stripe(key);
    configuredKey = key;
  }
  return client;
}

export function getAppUrl() {
  const configuredUrl = process.env.APP_URL;
  if (!configuredUrl) throw new BillingConfigurationError("Payments are not configured yet.");
  let url: URL;
  try {
    url = new URL(configuredUrl);
  } catch {
    throw new BillingConfigurationError("The payment return URL is invalid.");
  }
  const isLocalHttp = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !isLocalHttp) {
    throw new BillingConfigurationError("The payment return URL must use HTTPS.");
  }
  return url.origin;
}

export function getStripeWebhookSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new BillingConfigurationError("The payment webhook is not configured.");
  return secret;
}

export function expectedStripeLivemode() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new BillingConfigurationError("Payments are not configured yet.");
  if (!key.startsWith("sk_test_") && !key.startsWith("sk_live_")) {
    throw new BillingConfigurationError("The Stripe secret key has an invalid mode.");
  }
  return key.startsWith("sk_live_");
}
