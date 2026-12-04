import "server-only";

import { membershipPlans } from "@/lib/membership-plans";

export function membershipQuotaPolicies() {
  return JSON.stringify(Object.fromEntries(membershipPlans.map((plan) => [plan.id, plan.limits])));
}

export function membershipQuotaError(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("code" in error) || error.code !== "P0001" ||
      !("message" in error) || typeof error.message !== "string") return null;
  const labels: Record<string, string> = {
    photos: "photo",
    stories: "story",
    audioMoments: "audio Moment",
    videos: "video",
    futureMomentMakers: "Future Moment Maker™",
    cannotOpenUntil: "Cannot Open Until™ Moment",
  };
  const prefix = "NSG_MEMBERSHIP_QUOTA:";
  if (!error.message.startsWith(prefix)) return null;
  const label = labels[error.message.slice(prefix.length)];
  return label ? `This would exceed your plan's ${label} limit. Manage content or choose an eligible plan.` : null;
}
