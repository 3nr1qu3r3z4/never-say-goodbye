import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createUsageReport, getEntitlements, getUsageCounts } from "@/lib/entitlements";
import { membershipPlans } from "@/lib/membership-plans";
import { siteThemes } from "@/lib/site-themes";
import { currentSubscription } from "@/lib/billing";
import { isCheckoutEnabled } from "@/lib/checkout-enabled";
import MembershipUsage from "./usage-summary";
import AccountDeletionControls from "./account-deletion-controls";
import { membershipMessages } from "@/lib/locales/membership";
import { metadataMessages } from "@/lib/locales/metadata";
import { getRequestLanguage } from "@/lib/request-language";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getRequestLanguage()].membership;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function MembershipPage() {
  const user = await requireUser();
  const language = user.preferredLanguage;
  const messages = membershipMessages[language];
  const [entitlements, usage, subscription] = await Promise.all([
    getEntitlements(user.id),
    getUsageCounts(user.id),
    currentSubscription(user.id),
  ]);
  const plan = entitlements.plan === null
    ? null : membershipPlans.find((candidate) => candidate.id === entitlements.plan);
  if (entitlements.plan !== null && !plan) {
    throw new Error("The current membership plan is not available.");
  }
  const themes = siteThemes
    .filter((theme) => entitlements.currentThemes.includes(theme.id))
    .map((theme) => theme.name);

  return (
    <main lang={language} className="relative min-h-screen overflow-hidden bg-[color:var(--nsg-background)] text-slate-100">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--nsg-accent)_12%,transparent),transparent_58%)]" />
      <div className="relative mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
        <Link href="/my-profile" className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent-light)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
          {messages.myProfile}
        </Link>
        <MembershipUsage
          report={createUsageReport(entitlements, usage)}
          planName={plan?.name ?? messages.legacyMembership}
          themes={themes}
          subscription={subscription}
          checkoutEnabled={isCheckoutEnabled()}
          language={language}
        />
        <Link href="/my-profile/membership/content" className="mt-6 inline-block rounded-full border border-[color:var(--nsg-accent)]/50 px-5 py-3 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-white/5">
          {messages.manage}
        </Link>
        {process.env.ACCOUNT_DELETION_ENABLED === "true" && process.env.ACCOUNT_REMOVAL_RETENTION_ENABLED === "true" && (
          <AccountDeletionControls language={language} />
        )}
      </div>
    </main>
  );
}
