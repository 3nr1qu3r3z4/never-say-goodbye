import Link from "next/link";
import type { createUsageReport, QuotaStatus } from "@/lib/entitlements";
import MoreMomentsOptions from "@/app/more-moments-options";
import { CancelMembershipButton } from "@/app/billing/billing-buttons";
import type { Language } from "@/lib/language";
import { membershipMessages } from "@/lib/locales/membership";

type UsageReport = ReturnType<typeof createUsageReport>;
type Subscription = {
  status: "active" | "past_due";
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | string | null;
} | null;

function UsageCard({ label, quota, grandfathered, language }: {
  label: string;
  quota: QuotaStatus;
  grandfathered: boolean;
  language: Language;
}) {
  const messages = membershipMessages[language];
  const locale = language === "es" ? "es" : undefined;
  const limit = quota.planLimit;
  const showProgress = !grandfathered && typeof limit === "number" && limit > 0;
  const percentage = showProgress ? quota.current / limit * 100 : 0;
  const status = percentage >= 100 ? messages.atLimit
    : percentage >= 95 ? messages.nearLimit
      : percentage >= 80 ? messages.approaching : null;

  return (
    <div className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-slate-950/30 p-4">
      <h3 className="text-sm font-semibold text-slate-200">{label}</h3>
      <p className="mt-3 font-serif text-2xl text-white">
        {quota.current.toLocaleString(locale)}
        {!grandfathered && typeof limit === "number" && <span className="text-slate-400"> / {limit.toLocaleString(locale)}</span>}
      </p>
      {grandfathered ? (
        <p className="mt-2 text-xs text-slate-400">
          {messages.unlimited}{typeof limit === "number" ? messages.reference(limit.toLocaleString(locale)) : ""}
        </p>
      ) : limit === null ? (
        <p className="mt-2 text-xs text-slate-400">{messages.unlimited}</p>
      ) : limit === "unreviewed" ? (
        <p className="mt-2 text-xs text-slate-400">{messages.unavailable}</p>
      ) : null}
      {showProgress && (
        <div
          role="progressbar"
          aria-label={messages.progress(label)}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(quota.current, limit)}
          aria-valuetext={messages.progressValue(quota.current, limit)}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"
        >
          <div className="h-full rounded-full bg-[color:var(--nsg-accent)]" style={{ width: `${Math.min(percentage, 100)}%` }} />
        </div>
      )}
      {showProgress && quota.effectiveLimit !== "unreviewed" && status && <p className="mt-2 text-xs font-medium text-[color:var(--nsg-accent-light)]">{status}</p>}
    </div>
  );
}

export default function MembershipUsage({ report, planName, themes, subscription, checkoutEnabled, language }: {
  report: UsageReport;
  planName: string;
  themes: readonly string[];
  subscription?: Subscription;
  checkoutEnabled: boolean;
  language: Language;
}) {
  const grandfathered = report.betaAccess === "grandfathered";
  const messages = membershipMessages[language];
  return (
    <>
      <header className="mt-10 sm:mt-14">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[color:var(--nsg-accent)]">{messages.eyebrow}</p>
        <h1 className="mt-3 font-serif text-4xl text-white sm:text-5xl">{messages.heading}</h1>
        <p className="mt-4 max-w-2xl leading-7 text-slate-300">{messages.intro}</p>
      </header>

      <section aria-labelledby="membership-heading" className="mt-9 rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 shadow-2xl shadow-black/20 sm:p-8">
        <h2 id="membership-heading" className="font-serif text-2xl text-white">{messages.yourMembership}</h2>
        <dl className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{messages.currentPlan}</dt>
            <dd className="mt-2 font-serif text-xl text-white">{planName}</dd>
            {grandfathered && <dd className="mt-2 text-sm font-semibold text-[color:var(--nsg-accent-light)]">{messages.grandfathered}</dd>}
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{messages.themes}</dt>
            <dd className="mt-2 text-sm leading-6 text-slate-200">{themes.join(" · ")}</dd>
          </div>
        </dl>
        {report.betaAccess === "not-grandfathered" &&
          (report.plan === "free" || report.plan === "legacy-plus" || report.plan === "family-legacy") && (
          <Link href="/pricing" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-5 text-center text-sm font-semibold text-[color:var(--nsg-background)] hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
            {messages.upgradeMembership}
          </Link>
        )}
        {subscription && (
          <div className="mt-6 border-t border-[color:var(--nsg-border)]/10 pt-5">
            <h3 className="text-sm font-semibold text-white">{messages.billing}</h3>
            <p className="mt-2 text-sm text-slate-300">
              {subscription.status === "past_due" ? messages.pastDue : messages.monthly}
              {subscription.currentPeriodEnd && messages.periodEnds(new Intl.DateTimeFormat(language === "es" ? "es" : "en-US", { dateStyle: "long" }).format(new Date(subscription.currentPeriodEnd)))}
            </p>
            <CancelMembershipButton cancelAtPeriodEnd={subscription.cancelAtPeriodEnd} language={language} />
          </div>
        )}
      </section>

      <section aria-labelledby="usage-heading" className="mt-6 rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 shadow-2xl shadow-black/20 sm:p-8">
        <h2 id="usage-heading" className="font-serif text-2xl text-white">{messages.usage}</h2>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          {grandfathered
            ? messages.betaLimits
            : report.enforcementEnabled
              ? messages.enforced
              : messages.betaReference}
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <UsageCard label={messages.photos} quota={report.photos} grandfathered={grandfathered} language={language} />
          <UsageCard label={messages.stories} quota={report.stories} grandfathered={grandfathered} language={language} />
          <UsageCard label={messages.audio} quota={report.audioMoments} grandfathered={grandfathered} language={language} />
          {report.videos.kind === "audience" ? (
            <>
              <UsageCard label={messages.publicVideos} quota={report.videos.public} grandfathered={grandfathered} language={language} />
              <UsageCard label={messages.nonPublicVideos} quota={report.videos.nonPublic} grandfathered={grandfathered} language={language} />
            </>
          ) : report.videos.kind === "total" ? (
            <UsageCard label={messages.videos} quota={report.videos.total} grandfathered={grandfathered} language={language} />
          ) : (
            <div className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-slate-950/30 p-4">
              <h3 className="text-sm font-semibold text-slate-200">{messages.videos}</h3>
              <p className="mt-3 font-serif text-2xl text-white">{report.videos.total.toLocaleString(language === "es" ? "es" : undefined)}</p>
              <p className="mt-2 text-xs text-slate-400">{grandfathered ? messages.unlimited : messages.unavailable}</p>
            </div>
          )}
          <UsageCard label={messages.future} quota={report.futureMomentMakers} grandfathered={grandfathered} language={language} />
          <UsageCard label={messages.cannotOpen} quota={report.cannotOpenUntil} grandfathered={grandfathered} language={language} />
        </div>
        {report.betaAccess === "not-grandfathered" && (report.plan === "free" || report.plan === "legacy-plus" ||
          (report.plan === "family-legacy" && report.videos.kind === "total" && report.videos.total.wouldExceedOnAdd)) && (
          <section aria-labelledby="video-options-heading" className="mt-6 rounded-2xl border border-[color:var(--nsg-accent)]/25 bg-white/[0.03] p-5 text-sm leading-6 text-slate-300">
            <h3 id="video-options-heading" className="mb-3 font-serif text-xl text-white">{report.plan === "family-legacy" ? messages.videoOptions : "More Moments™"}</h3>
            <MoreMomentsOptions plan={report.plan} checkoutEnabled={checkoutEnabled} language={language} />
          </section>
        )}
      </section>
    </>
  );
}
