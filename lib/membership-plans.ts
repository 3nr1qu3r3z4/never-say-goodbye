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

const limits = {
  free: {
    themes: ["classic"], videos: { kind: "total", total: 5 },
    photos: 25, stories: 10, audioMoments: 5, futureMomentMakers: null,
    cannotOpenUntil: 2, successorAssignment: false,
  },
  "legacy-plus": {
    themes: ["classic", "evergreen", "ocean"], videos: { kind: "total", total: 50 },
    photos: 500, stories: 500, audioMoments: 50, futureMomentMakers: 10,
    cannotOpenUntil: 25, successorAssignment: false,
  },
  "family-legacy": {
    themes: ["classic", "evergreen", "ocean", "sunset", "lavender", "cottage"],
    videos: { kind: "total", total: 250 },
    photos: 2500, stories: 2500, audioMoments: 250, futureMomentMakers: 25,
    cannotOpenUntil: 25, successorAssignment: false,
  },
  "legacy-forever": {
    themes: ["classic", "evergreen", "ocean", "sunset", "lavender", "cottage"],
    videos: { kind: "total", total: 1000 },
    photos: 10000, stories: 10000, audioMoments: 1000, futureMomentMakers: null,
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
      { text: allowance(limits.free.photos, "Photos") },
      { text: allowance(limits.free.stories, "Stories") },
      { text: allowance(limits.free.audioMoments, "Audio Moments") },
      { text: `${limits.free.cannotOpenUntil} Cannot Open Until™ Messages` },
      { text: "Build and grow your Legacy Tree™" },
      { text: allowance(limits.free.futureMomentMakers, "Future Moment Makers™") },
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
      { text: allowance(limits["legacy-plus"].photos, "Photos") },
      { text: allowance(limits["legacy-plus"].stories, "Stories") },
      { text: allowance(limits["legacy-plus"].audioMoments, "Audio Moments") },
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
      { text: allowance(limits["family-legacy"].audioMoments, "Audio Moments") },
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

export function membershipPrice(plan: MembershipPlan): string {
  if (plan.billing === "free") return "Free Forever";
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: plan.billing === "monthly" ? 2 : 0,
  }).format(plan.priceCents / 100);
  return plan.billing === "monthly" ? `${amount}/month` : `${amount} One-Time`;
}
