import type { SiteTheme } from "@/lib/site-themes";

type VideoLimit =
  | { kind: "audience"; public: number; nonPublic: number }
  | { kind: "total"; total: number };

export type PlanLimits = {
  themes: readonly SiteTheme[];
  videos: VideoLimit;
  photos: number | null;
  stories: number | null;
  audioMoments: number | null;
  futureMomentMakers: number | null;
  cannotOpenUntil: number;
  successorAssignment: boolean;
};

export type MembershipPlan = {
  id: "free" | "legacy-plus" | "family-legacy" | "legacy-forever";
  name: string;
  priceCents: number;
  billing: "free" | "monthly" | "one-time";
  tagline: string;
  mostPopular?: boolean;
  available: boolean;
  inherits?: MembershipPlan["id"];
  limits: PlanLimits;
  features: { text: string; planned?: boolean }[];
};

export const membershipPolicyLimits = {
  free: { photos: 25, stories: 10, audioMoments: 5, futureMomentMakers: 3 },
  "legacy-plus": { photos: 500, stories: 500, audioMoments: 50, futureMomentMakers: 10 },
  "family-legacy": { photos: 2500, stories: 2500, audioMoments: 250, futureMomentMakers: 25 },
  "legacy-forever": { photos: 10000, stories: 10000, audioMoments: 1000, futureMomentMakers: null },
} satisfies Record<MembershipPlan["id"], Pick<PlanLimits, "photos" | "stories" | "audioMoments" | "futureMomentMakers">>;

const limits = {
  free: {
    themes: ["classic"], videos: { kind: "total", total: 5 },
    ...membershipPolicyLimits.free,
    cannotOpenUntil: 2, successorAssignment: false,
  },
  "legacy-plus": {
    themes: ["classic", "evergreen", "ocean"], videos: { kind: "total", total: 50 },
    ...membershipPolicyLimits["legacy-plus"],
    cannotOpenUntil: 25, successorAssignment: false,
  },
  "family-legacy": {
    themes: ["classic", "evergreen", "ocean", "sunset", "lavender", "cottage"],
    videos: { kind: "total", total: 250 },
    ...membershipPolicyLimits["family-legacy"],
    cannotOpenUntil: 25, successorAssignment: false,
  },
  "legacy-forever": {
    themes: ["classic", "evergreen", "ocean", "sunset", "lavender", "cottage"],
    videos: { kind: "total", total: 1000 },
    ...membershipPolicyLimits["legacy-forever"],
    cannotOpenUntil: 25, successorAssignment: true,
  },
} satisfies Record<MembershipPlan["id"], PlanLimits>;

function allowance(value: number | null, label: string) {
  return `${value === null ? "Unlimited" : value.toLocaleString("en-US")} ${label}`;
}

export const membershipPlans: readonly MembershipPlan[] = [
  {
    id: "free",
    name: "Free Legacy",
    priceCents: 0,
    billing: "free",
    tagline: "Start preserving memories, stories, and milestones at your own pace.",
    available: true,
    limits: limits.free,
    features: [
      { text: "1 Moment Maker™ Profile" },
      { text: "Classic NSG Site Theme" },
      { text: `${limits.free.videos.total} Family-Shared Videos` },
      { text: allowance(membershipPolicyLimits.free.photos, "Photos") },
      { text: allowance(membershipPolicyLimits.free.stories, "Stories") },
      { text: allowance(membershipPolicyLimits.free.audioMoments, "Audio Moments") },
      { text: `${limits.free.cannotOpenUntil} Cannot Open Until™ Messages` },
      { text: "Build and grow your Legacy Tree™" },
      { text: allowance(membershipPolicyLimits.free.futureMomentMakers, "Future Moment Makers™") },
      { text: "Printable Legacy Tree™ PDF Export" },
      { text: "Stay connected through Connected Lives™" },
      { text: "Share Moments with family only" },
      { text: "Track family dates and events with Family Calendar™" },
    ],
  },
  {
    id: "legacy-plus",
    name: "Legacy Plus",
    priceCents: 499,
    billing: "monthly",
    tagline: "A must-have for individuals actively preserving their own story and memories.",
    available: false,
    inherits: "free",
    limits: limits["legacy-plus"],
    features: [
      { text: "Everything in Free Legacy plus:" },
      { text: "Evergreen Legacy and Ocean Breeze Themes" },
      { text: `${limits["legacy-plus"].videos.total} Total Videos` },
      { text: allowance(membershipPolicyLimits["legacy-plus"].photos, "Photos") },
      { text: allowance(membershipPolicyLimits["legacy-plus"].stories, "Stories") },
      { text: allowance(membershipPolicyLimits["legacy-plus"].audioMoments, "Audio Moments") },
      { text: allowance(membershipPolicyLimits["legacy-plus"].futureMomentMakers, "Future Moment Makers™") },
      { text: `${limits["legacy-plus"].cannotOpenUntil} Cannot Open Until™ Messages` },
    ],
  },
  {
    id: "family-legacy",
    name: "Family Legacy",
    priceCents: 799,
    billing: "monthly",
    tagline: "Built for families who want to stay connected through every milestone, memory, and generation.",
    mostPopular: true,
    available: false,
    inherits: "legacy-plus",
    limits: limits["family-legacy"],
    features: [
      { text: "Everything in Legacy Plus plus:" },
      { text: "Sunset Memories, Lavender Fields and Country Cottage Themes" },
      { text: `${limits["family-legacy"].videos.total} Videos` },
      { text: allowance(membershipPolicyLimits["family-legacy"].photos, "Photos") },
      { text: allowance(membershipPolicyLimits["family-legacy"].stories, "Stories") },
      { text: allowance(membershipPolicyLimits["family-legacy"].audioMoments, "Audio Moments") },
      { text: allowance(membershipPolicyLimits["family-legacy"].futureMomentMakers, "Future Moment Makers™") },
    ],
  },
  {
    id: "legacy-forever",
    name: "Legacy Forever",
    priceCents: 29900,
    billing: "one-time",
    tagline: "A one-time investment in preserving your family's story for future generations.",
    available: false,
    inherits: "family-legacy",
    limits: limits["legacy-forever"],
    features: [
      { text: "Everything in Family Legacy plus:" },
      { text: `${limits["legacy-forever"].videos.total.toLocaleString("en-US")} Videos` },
      { text: allowance(membershipPolicyLimits["legacy-forever"].photos, "Photos") },
      { text: allowance(membershipPolicyLimits["legacy-forever"].stories, "Stories") },
      { text: allowance(membershipPolicyLimits["legacy-forever"].audioMoments, "Audio Moments") },
      { text: allowance(membershipPolicyLimits["legacy-forever"].futureMomentMakers, "Future Moment Makers™") },
      { text: "Successor Assignment (one-time transfer; the recipient cannot transfer again)" },
    ],
  },
];

export const moreMomentsOffers = {
  free: { videos: 10, priceCents: 299 },
  "legacy-plus": { videos: 25, priceCents: 499 },
} as const;

export const videoUpgradePlans = {
  free: "legacy-plus",
  "legacy-plus": "family-legacy",
  "family-legacy": "legacy-forever",
} as const satisfies Partial<Record<MembershipPlan["id"], MembershipPlan["id"]>>;

export function moreMomentsOffer(plan: MembershipPlan["id"] | null) {
  if (plan === "free" || plan === "legacy-plus") return moreMomentsOffers[plan];
  return null;
}

export function videoUpgradePlan(plan: MembershipPlan["id"] | null) {
  if (plan === "free" || plan === "legacy-plus" || plan === "family-legacy") {
    const upgrade = membershipPlans.find((candidate) => candidate.id === videoUpgradePlans[plan]);
    if (!upgrade) throw new Error(`Missing video upgrade plan for ${plan}`);
    return upgrade;
  }
  return null;
}

const defaultMembershipPriceLabels = {
  free: "Free Forever", monthly: "/month", oneTime: " One-Time",
};

export function membershipPrice(plan: MembershipPlan, labels = defaultMembershipPriceLabels): string {
  if (plan.billing === "free") return labels.free;
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: plan.billing === "monthly" ? 2 : 0,
  }).format(plan.priceCents / 100);
  return plan.billing === "monthly" ? `${amount}${labels.monthly}` : `${amount}${labels.oneTime}`;
}
