import "server-only";

import { membershipPlans } from "@/lib/membership-plans";
import { quotaMessage } from "@/lib/locales/quota";
import type { Language } from "@/lib/language";

export function membershipQuotaPolicies() {
  return JSON.stringify(Object.fromEntries(membershipPlans.map((plan) => [plan.id, plan.limits])));
}

export function membershipQuotaError(error: unknown, language: Language = "en"): string | null {
  if (!error || typeof error !== "object" || !("code" in error) || error.code !== "P0001" ||
      !("message" in error) || typeof error.message !== "string") return null;
  const prefix = "NSG_MEMBERSHIP_QUOTA:";
  if (!error.message.startsWith(prefix)) return null;
  return quotaMessage(error.message.slice(prefix.length), language);
}
