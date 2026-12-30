import "server-only";

import { getSql } from "@/lib/db";
import { siteThemes, type SiteTheme } from "@/lib/site-themes";
import { membershipPlans, type MembershipPlan, type PlanLimits } from "@/lib/membership-plans";

export type PlanId = MembershipPlan["id"];
export type BetaAccess = "grandfathered" | "not-grandfathered" | "unreviewed";
export type Feature =
  | "profile"
  | "photos"
  | "videos"
  | "stories"
  | "audioMoments"
  | "legacyTree"
  | "connectedLives"
  | "familyCalendar"
  | "pdfExport"
  | "familySharing"
  | "futureMomentMakers"
  | "cannotOpenUntil"
  | "scheduledDelivery"
  | "successorAssignment";

const familyThemes = siteThemes.map((theme) => theme.id);

export type Entitlements = {
  plan: PlanId | null;
  legacyMembership: "tier-2" | "tier-3" | null;
  betaAccess: BetaAccess;
  enforcementEnabled: boolean;
  currentThemes: readonly SiteTheme[];
  planThemes: readonly SiteTheme[] | null;
  futureThemes: readonly SiteTheme[] | null;
  limits: PlanLimits | null;
};

export function membershipQuotaEnforcementEnabled() {
  return process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED !== "false";
}

export function membershipAudienceEnforcementEnabled() {
  return process.env.MEMBERSHIP_AUDIENCE_ENFORCEMENT_ENABLED !== "false";
}

function validateBetaAccess(betaAccess: BetaAccess) {
  if (!["grandfathered", "not-grandfathered", "unreviewed"].includes(betaAccess)) {
    throw new Error(`Unknown beta access status: ${betaAccess}`);
  }
}

export function resolveEntitlements(plan: PlanId, betaAccess: BetaAccess): Entitlements {
  const basePolicy = membershipPlans.find((candidate) => candidate.id === plan)?.limits;
  if (!basePolicy) throw new Error(`Unknown membership plan: ${plan}`);
  const policy = { ...basePolicy };
  validateBetaAccess(betaAccess);
  const grandfatheredForever = plan === "legacy-forever" && betaAccess === "grandfathered";
  const eligible = betaAccess === "not-grandfathered";
  return {
    plan,
    legacyMembership: null,
    betaAccess,
    enforcementEnabled: grandfatheredForever ? false
      : eligible && membershipQuotaEnforcementEnabled(),
    currentThemes: plan === "legacy-forever" ? siteThemes.map((theme) => theme.id)
      : eligible ? policy.themes : siteThemes.map((theme) => theme.id),
    planThemes: policy.themes,
    futureThemes: betaAccess === "unreviewed" ? null
      : betaAccess === "grandfathered" ? familyThemes : policy.themes,
    limits: policy,
  };
}

function resolveLegacyEntitlements(
  membership: "tier-2" | "tier-3", betaAccess: BetaAccess,
): Entitlements {
  validateBetaAccess(betaAccess);
  return {
    plan: null,
    legacyMembership: membership,
    betaAccess,
    enforcementEnabled: false,
    currentThemes: siteThemes.map((theme) => theme.id),
    planThemes: null,
    futureThemes: betaAccess === "grandfathered" ? familyThemes : null,
    limits: null,
  };
}

export function getFeatureAccess(entitlements: Entitlements, feature: Feature) {
  switch (feature) {
    case "scheduledDelivery":
      return { eligible: entitlements.limits ? true : null, available: false };
    case "successorAssignment":
      return { eligible: entitlements.limits?.successorAssignment ?? null, available: true };
    case "cannotOpenUntil":
      return { eligible: true, available: false };
    case "profile":
    case "photos":
    case "videos":
    case "stories":
    case "audioMoments":
    case "legacyTree":
    case "connectedLives":
    case "familyCalendar":
    case "pdfExport":
    case "familySharing":
    case "futureMomentMakers":
      return { eligible: true, available: true };
    default: {
      const unknown: never = feature;
      throw new Error(`Unknown feature: ${unknown}`);
    }
  }
}

export function getThemeAccess(entitlements: Entitlements, theme: SiteTheme) {
  if (!siteThemes.some((candidate) => candidate.id === theme)) {
    throw new Error(`Unknown site theme: ${theme}`);
  }
  return {
    availableNow: entitlements.currentThemes.includes(theme),
    eligibleByPlan: entitlements.planThemes === null ? null : entitlements.planThemes.includes(theme),
    eligibleAfterBeta: entitlements.futureThemes === null
      ? null : entitlements.futureThemes.includes(theme),
  };
}

export async function getEntitlements(userId: string): Promise<Entitlements> {
  const sql = getSql();
  const [row] = await sql`
    SELECT u.membership, u.theme_access_grandfathered AS "themeAccessGrandfathered", r.status AS "betaAccess",
      COALESCE((SELECT SUM(b.video_capacity)::int FROM billing_orders b
        WHERE b.user_id = u.id AND b.status = 'paid'), 0) AS "purchasedVideoCapacity"
    FROM users u LEFT JOIN beta_access_reviews r ON r.user_id = u.id
    WHERE u.id = ${userId}
  ` as { membership: string; themeAccessGrandfathered: boolean; betaAccess: BetaAccess | null; purchasedVideoCapacity: number }[];
  if (!row) throw new Error("Cannot resolve entitlements for an unknown account.");
  const betaAccess = row.betaAccess ?? "unreviewed";
  const entitlements = row.membership === "free"
    ? resolveEntitlements("free", betaAccess)
    : row.membership === "legacy-plus" || row.membership === "family-legacy" || row.membership === "legacy-forever"
      ? resolveEntitlements(row.membership, betaAccess)
      : row.membership === "tier-2" || row.membership === "tier-3"
        ? resolveLegacyEntitlements(row.membership, betaAccess)
        : null;
  if (!entitlements) throw new Error(`Unknown stored membership: ${row.membership}`);
  if (row.themeAccessGrandfathered) {
    entitlements.currentThemes = familyThemes;
    entitlements.futureThemes = familyThemes;
  }
  if (row.purchasedVideoCapacity > 0 && entitlements.limits?.videos.kind === "total") {
    entitlements.limits = {
      ...entitlements.limits,
      videos: {
        kind: "total",
        total: entitlements.limits.videos.total + row.purchasedVideoCapacity,
      },
    };
  }
  return entitlements;
}

export type UsageCounts = {
  photos: number;
  stories: number;
  audioMoments: number;
  futureMomentMakers: number;
  cannotOpenUntil: number;
  publicVideos: number;
  nonPublicVideos: number;
};

export async function getUsageCounts(userId: string): Promise<UsageCounts> {
  const sql = getSql();
  const [row] = await sql`
    SELECT
      (SELECT COUNT(*)::int FROM moments m
       WHERE m.user_id = u.id AND m.archived_at IS NULL
         AND COALESCE(m.details_json::jsonb ->> 'photoData', '') <> '') AS photos,
      (SELECT COUNT(*)::int FROM moments m
       WHERE m.user_id = u.id AND m.archived_at IS NULL AND m.story !~ '^[[:space:]]*$') AS stories,
      (SELECT COUNT(*)::int FROM moment_audio a JOIN moments m ON m.id = a.moment_id
       WHERE m.user_id = u.id AND m.archived_at IS NULL AND a.state = 'attached') AS "audioMoments",
      (SELECT COUNT(*)::int FROM future_moment_makers f
       WHERE f.owner_user_id = u.id AND f.status <> 'archived' AND f.archived_at IS NULL) AS "futureMomentMakers",
      (SELECT COUNT(*)::int FROM moments m
       WHERE m.user_id = u.id AND m.archived_at IS NULL AND m.kind = 'cannot-open-until') AS "cannotOpenUntil",
      (SELECT COUNT(*)::int FROM moment_videos v JOIN moments m ON m.id = v.moment_id
       WHERE m.user_id = u.id AND m.archived_at IS NULL AND v.state = 'attached' AND m.audience = 'public') AS "publicVideos",
      (SELECT COUNT(*)::int FROM moment_videos v JOIN moments m ON m.id = v.moment_id
       WHERE m.user_id = u.id AND m.archived_at IS NULL AND v.state = 'attached' AND m.audience <> 'public') AS "nonPublicVideos"
    FROM users u WHERE u.id = ${userId}
  ` as UsageCounts[];
  if (!row) throw new Error("Cannot calculate usage for an unknown account.");
  return row;
}

export type QuotaStatus = {
  current: number;
  planLimit: number | null | "unreviewed";
  planRemaining: number | null | "unreviewed";
  effectiveLimit: number | null | "unreviewed";
  effectiveRemaining: number | null | "unreviewed";
  wouldExceedOnAdd: boolean | null;
};

function quotaStatus(
  current: number, planLimit: number | null | "unreviewed", betaAccess: BetaAccess,
  enforcementEnabled: boolean,
): QuotaStatus {
  const planRemaining = planLimit === "unreviewed" ? "unreviewed"
    : planLimit === null ? null : Math.max(0, planLimit - current);
  const effectiveLimit = betaAccess === "unreviewed" ? "unreviewed"
    : !enforcementEnabled ? null : planLimit;
  const effectiveRemaining = effectiveLimit === "unreviewed" ? "unreviewed"
    : effectiveLimit === null ? null : Math.max(0, effectiveLimit - current);
  return {
    current, planLimit, planRemaining, effectiveLimit, effectiveRemaining,
    wouldExceedOnAdd: effectiveLimit === "unreviewed" ? null
      : effectiveLimit === null ? false : current + 1 > effectiveLimit,
  };
}

export function createUsageReport(entitlements: Entitlements, usage: UsageCounts) {
  const { limits, betaAccess, enforcementEnabled } = entitlements;
  const videoLimit = limits?.videos;
  return {
    plan: entitlements.plan,
    legacyMembership: entitlements.legacyMembership,
    betaAccess,
    enforcementEnabled,
    photos: quotaStatus(usage.photos, limits ? limits.photos : "unreviewed", betaAccess, enforcementEnabled),
    stories: quotaStatus(usage.stories, limits ? limits.stories : "unreviewed", betaAccess, enforcementEnabled),
    audioMoments: quotaStatus(usage.audioMoments, limits ? limits.audioMoments : "unreviewed", betaAccess, enforcementEnabled),
    futureMomentMakers: quotaStatus(usage.futureMomentMakers, limits ? limits.futureMomentMakers : "unreviewed", betaAccess, enforcementEnabled),
    cannotOpenUntil: quotaStatus(usage.cannotOpenUntil, limits?.cannotOpenUntil ?? "unreviewed", betaAccess, enforcementEnabled),
    videos: !videoLimit
      ? {
          kind: "unreviewed" as const,
          public: usage.publicVideos,
          nonPublic: usage.nonPublicVideos,
          total: usage.publicVideos + usage.nonPublicVideos,
        }
      : videoLimit.kind === "audience"
      ? {
          kind: "audience" as const,
          public: quotaStatus(usage.publicVideos, videoLimit.public, betaAccess, enforcementEnabled),
          nonPublic: quotaStatus(usage.nonPublicVideos, videoLimit.nonPublic, betaAccess, enforcementEnabled),
        }
      : {
          kind: "total" as const,
          total: quotaStatus(usage.publicVideos + usage.nonPublicVideos, videoLimit.total, betaAccess, enforcementEnabled),
        },
  };
}

export async function getUsageReport(userId: string) {
  const entitlements = await getEntitlements(userId);
  const usage = await getUsageCounts(userId);
  return createUsageReport(entitlements, usage);
}

export async function getFutureMomentMakerQuotaStatus(userId: string) {
  const report = await getUsageReport(userId);
  return { ...report.futureMomentMakers, enforcementEnabled: report.enforcementEnabled };
}
