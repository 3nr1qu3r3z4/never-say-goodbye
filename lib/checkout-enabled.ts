import "server-only";

export function isCheckoutEnabled() {
  return process.env.STRIPE_CHECKOUT_ENABLED === "true";
}
