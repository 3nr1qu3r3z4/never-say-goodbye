import "server-only";

import Stripe from "stripe";
import type { BillingConfigurationErrorCode } from "@/lib/locales/billing";

export class BillingConfigurationError extends Error {
  constructor(message: string, public readonly code: BillingConfigurationErrorCode) {
    super(message);
  }
}

let client: Stripe | undefined;
let configuredKey: string | undefined;

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new BillingConfigurationError("Payments are not configured yet.", "notConfigured");
  if (!client || configuredKey !== key) {
    client = new Stripe(key);
    configuredKey = key;
  }
  return client;
}

export function getAppUrl() {
  const configuredUrl = process.env.APP_URL;
  if (!configuredUrl) throw new BillingConfigurationError("Payments are not configured yet.", "notConfigured");
  let url: URL;
  try {
    url = new URL(configuredUrl);
  } catch {
    throw new BillingConfigurationError("The payment return URL is invalid.", "invalidReturnUrl");
  }
  const isLocalHttp = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !isLocalHttp) {
    throw new BillingConfigurationError("The payment return URL must use HTTPS.", "insecureReturnUrl");
  }
  return url.origin;
}

export function getStripeWebhookSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new BillingConfigurationError("The payment webhook is not configured.", "webhookNotConfigured");
  return secret;
}

export function expectedStripeLivemode() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new BillingConfigurationError("Payments are not configured yet.", "notConfigured");
  if (key.startsWith("sk_test_") || key.startsWith("rk_test_")) return false;
  if (key.startsWith("sk_live_") || key.startsWith("rk_live_")) return true;
  throw new BillingConfigurationError("The Stripe secret key has an invalid mode.", "invalidKeyMode");
}
