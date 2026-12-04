import { membershipPlans, moreMomentsOffers } from "@/lib/membership-plans";

export const billingProductKeys = [
  "legacy-plus",
  "family-legacy",
  "legacy-forever",
  "more-moments-free",
  "more-moments-legacy-plus",
] as const;

export type BillingProductKey = (typeof billingProductKeys)[number];
export type BillingProduct = {
  key: BillingProductKey;
  name: string;
  priceCents: number;
  billingType: "subscription" | "one-time";
  videoCapacity: number;
};

const priceEnvironmentNames: Record<BillingProductKey, string> = {
  "legacy-plus": "STRIPE_PRICE_LEGACY_PLUS",
  "family-legacy": "STRIPE_PRICE_FAMILY_LEGACY",
  "legacy-forever": "STRIPE_PRICE_LEGACY_FOREVER",
  "more-moments-free": "STRIPE_PRICE_MORE_MOMENTS_FREE",
  "more-moments-legacy-plus": "STRIPE_PRICE_MORE_MOMENTS_LEGACY_PLUS",
};

export function isBillingProductKey(value: unknown): value is BillingProductKey {
  return billingProductKeys.some((key) => key === value);
}

export function billingProduct(key: BillingProductKey): BillingProduct {
  if (key === "more-moments-free") {
    return {
      key,
      name: "More Moments for Free Legacy",
      priceCents: moreMomentsOffers.free.priceCents,
      billingType: "one-time",
      videoCapacity: moreMomentsOffers.free.videos,
    };
  }
  if (key === "more-moments-legacy-plus") {
    return {
      key,
      name: "More Moments for Legacy Plus",
      priceCents: moreMomentsOffers["legacy-plus"].priceCents,
      billingType: "one-time",
      videoCapacity: moreMomentsOffers["legacy-plus"].videos,
    };
  }

  const plan = membershipPlans.find((candidate) => candidate.id === key);
  if (!plan || plan.billing === "free") throw new Error(`Missing billing plan: ${key}`);
  return {
    key,
    name: plan.name,
    priceCents: plan.priceCents,
    billingType: plan.billing === "monthly" ? "subscription" : "one-time",
    videoCapacity: 0,
  };
}

export function stripePriceEnvironmentName(key: BillingProductKey) {
  return priceEnvironmentNames[key];
}

export function assertStripePriceMatches(
  price: {
    active: boolean;
    currency: string;
    unit_amount: number | null;
    type: string;
    recurring: { interval: string; interval_count?: number } | null;
    livemode: boolean;
  },
  product: BillingProduct,
  expectedLivemode: boolean,
) {
  const expectedType = product.billingType === "subscription" ? "recurring" : "one_time";
  if (!price.active || price.currency !== "usd" || price.unit_amount !== product.priceCents ||
      price.type !== expectedType || price.livemode !== expectedLivemode ||
      (expectedType === "recurring" &&
        (price.recurring?.interval !== "month" || (price.recurring.interval_count ?? 1) !== 1))) {
    throw new Error(`Stripe Price configuration does not match ${product.key}.`);
  }
}
