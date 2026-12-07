import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getDashboardData } from "@/lib/account-data";
import { requireUser } from "@/lib/auth";
import { isFounder } from "@/lib/admin";
import { frequentVisitsEnabled, getFrequentVisitSections } from "@/lib/frequent-visits";
import { getRecentFamilyActivity, getRecentOwnMoments } from "@/lib/moment-access";
import { getTimeCapsuleActivity, getUnreadFamilyFeedActivity } from "@/lib/family-activity";
import { getPersonalMoments } from "@/lib/personal-moments";
import { momentsForUsEnabled } from "@/lib/moments-for-us-enabled";
import { getFamilyBulletins } from "@/lib/family-calendar-data";
import { getLegacyConnections, getLegacyProfile } from "@/lib/my-legacy-data";
import { canManageSuccessor, getOwnSuccessor, hasTransferredSuccessor } from "@/lib/successor";
import MomentCard from "@/app/moments/moment-card";
import SignupWelcome from "./signup-welcome";
import FrequentVisits from "./frequent-visits";
import { FamilyFeedLink } from "@/app/family-feed";
import { formatActivityTime } from "@/lib/activity-time";
import ClearRecentActivity from "./clear-recent-activity";
import { shouldRemindAboutBirthday } from "@/lib/birthday-reminder";
import { dismissBirthdayReminder } from "@/app/actions/birthday-reminder";
import { dashboardLinkMessages } from "@/lib/locales/dashboard-links";
import { dashboardMessages, dashboardRelativeTime } from "@/lib/locales/dashboard";
import { getRequestLanguage } from "@/lib/request-language";

export async function generateMetadata(): Promise<Metadata> {
  const text = dashboardMessages[await getRequestLanguage()];
  const title = `${text.title} | Never Say Goodbye`;
  const description = text.description;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

const actionCardClassName =
  "group rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] transition duration-200 hover:-translate-y-1 hover:border-[color:var(--nsg-accent)]/40 hover:bg-white/[0.06] hover:shadow-lg hover:shadow-[color:var(--nsg-accent)]/10";
const actionFocusClassName =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ successor?: string }> }) {
  const user = await requireUser();
  const links = dashboardLinkMessages[user.preferredLanguage];
  const text = dashboardMessages[user.preferredLanguage];
  const successorEnabled = await canManageSuccessor(user.id);
  const transferred = (await searchParams).successor === "transferred" && await hasTransferredSuccessor(user.id);
  const [data, profile, connections, ownMoments, moments, bulletins, successor, timeCapsules, unreadActivity, personalMoments, birthdayReminder] = await Promise.all([
    getDashboardData(user),
    getLegacyProfile(user.id),
    getLegacyConnections(user.id),
    getRecentOwnMoments(user.id),
    getRecentFamilyActivity(user.id),
    getFamilyBulletins(user.id, null),
    successorEnabled ? getOwnSuccessor(user.id) : Promise.resolve(null),
    getTimeCapsuleActivity(user.id),
    getUnreadFamilyFeedActivity(user.id),
    getPersonalMoments(user.id),
    shouldRemindAboutBirthday(user.id),
  ]);
  const personalActivityLinks = new Map(personalMoments.filter((moment) => moment.isAuthor)
    .map((moment) => [`moment-${moment.id}`, `/personal-moments/${encodeURIComponent(moment.id)}`]));
  const today = new Date();
  const visibility = { private: text.private, searchable: text.searchable, public: text.public }[profile.discoverability];
  const familyActivity = [
    ...moments.map((moment) => ({ kind: "moment" as const, unread: false, ...moment })),
    ...bulletins.map((bulletin) => ({ kind: "bulletin" as const, unread: false, ...bulletin })),
    ...timeCapsules.map((activity) => ({ kind: "time-capsule" as const, unread: activity.readAt === null, ...activity })),
    ...unreadActivity.filter((activity) => activity.type === "personal_moment_received")
      .map((activity) => ({ kind: "personal-moment" as const, unread: true, ...activity })),
  ].sort((a, b) => Number(b.unread) - Number(a.unread) ||
    Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id));
  const visibleFamilyActivity = [
    ...familyActivity.filter((activity) => activity.unread),
    ...familyActivity.filter((activity) => !activity.unread).slice(0, 5),
  ];
  const unreadConnectionUpdates = unreadActivity.filter((activity) =>
    activity.type === "connected_lives_accepted" || activity.type === "connected_lives_declined").length;
  const frequentVisits = frequentVisitsEnabled()
    ? await getFrequentVisitSections(user.id)
    : null;
  const statistics = [
    { label: links.sharedMoments, value: data.counts.sharedMoments, href: "/moments" },
    { label: text.personal, value: personalMoments.length, href: "/personal-moments" },
    { label: "Connected Lives", value: data.counts.connectedLives, href: "/connected-lives" },
    {
      label: "Future Moment Makers™",
      value: data.counts.futureMomentMakers,
      href: "/connected-lives#future-heading",
    },
    { label: text.drafts, value: data.counts.drafts, href: "/drafts" },
  ];

  return (
    <main className="min-h-screen overflow-hidden bg-[color:var(--nsg-background)] text-slate-100">
      <header className="relative border-b border-[color:var(--nsg-border)]/10 px-6 py-10 sm:px-8 sm:py-14">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--nsg-accent)_12%,transparent),transparent_68%)]"
        />
        <div className="relative mx-auto flex max-w-6xl flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
              Never Say Goodbye
            </p>
            <h1 className="mt-3 font-serif text-4xl tracking-tight text-white sm:text-5xl">
              {text.title}
            </h1>
            <p className="mt-6 font-serif text-2xl text-white sm:text-3xl">
              {text.welcome(user.firstName)}
            </p>
            <p className="mt-2 text-slate-400">
              {text.intro}
            </p>
            {birthdayReminder && <section aria-label={text.birthdayReminder} className="mt-6 max-w-xl rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5">
              <p className="text-sm leading-6 text-slate-300">{text.birthdayIntro}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-5">
                <Link href="/my-profile/setup" className="inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] underline">{text.addBirthday}</Link>
                <form action={dismissBirthdayReminder}><button type="submit" className="min-h-11 text-sm text-slate-300 underline">{text.remindLater}</button></form>
              </div>
            </section>}
            <section aria-labelledby="owner-profile-heading" className="mt-8 flex max-w-xl flex-wrap items-start gap-4 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5">
              <span className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[color:var(--nsg-accent)]/30 bg-slate-900 font-serif text-2xl text-[color:var(--nsg-accent-light)]">
                {profile.profilePhoto ? (
                  <Image src={profile.profilePhoto} alt="" fill unoptimized sizes="80px" className="object-cover" />
                ) : <span aria-hidden="true">{profile.displayName.slice(0, 1).toUpperCase()}</span>}
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="owner-profile-heading" className="break-words font-serif text-2xl text-white">{profile.displayName}</h2>
                <p className="mt-1 text-sm text-slate-400">{text.visibility}: {visibility}</p>
                {profile.bio && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">{profile.bio}</p>}
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                  <Link href="/my-profile" className={`inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>{links.editProfile}</Link>
                  <Link href="/my-profile/preview" className={`inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>{links.previewProfile}</Link>
                </div>
              </div>
            </section>
          </div>

          <section
            aria-labelledby="moments-in-the-making-heading"
            className="w-full max-w-md rounded-2xl border border-[color:var(--nsg-accent)]/30 bg-white/[0.04] p-5 shadow-xl shadow-black/20 backdrop-blur-xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id="moments-in-the-making-heading"
                className="font-serif text-xl text-white sm:text-2xl"
              >
                {text.making}
              </h2>
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/25 bg-[color:var(--nsg-accent)]/10 text-lg"
              >
                ❤️
              </span>
            </div>
            {visibleFamilyActivity.length ? (
              <ol className="mt-4 divide-y divide-white/10">
                {visibleFamilyActivity.map((activity) => {
                  if (activity.kind === "personal-moment") {
                    return <li key={`personal-${activity.id}`} className="flex gap-3 py-3">
                      <span aria-hidden="true" className="text-xl">💌</span>
                      <div>
                        <Link href={`/personal-moments/${encodeURIComponent(activity.entityId)}`} prefetch={false}
                          className={`text-sm leading-5 text-slate-300 hover:underline ${actionFocusClassName}`}>
                          {text.personalReceived}
                        </Link>
                        <Link href={`/personal-moments/${encodeURIComponent(activity.entityId)}`} prefetch={false}
                          className={`mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>
                          {links.viewMoment}
                        </Link>
                      </div>
                    </li>;
                  }
                  if (activity.kind === "time-capsule") {
                    return <li key={`time-capsule-${activity.id}`} className="flex gap-3 py-3">
                      <span aria-hidden="true" className="text-xl">💌</span>
                      <div>
                        <p className="text-sm leading-5 text-slate-300">{text.capsuleReceived}{activity.unread ? text.newSuffix : ""}</p>
                        <Link href={`/cannot-open-until/inbox/${encodeURIComponent(activity.momentId)}`} prefetch={false}
                          className={`mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>
                          {links.viewMoment}
                        </Link>
                      </div>
                    </li>;
                  }
                  if (activity.kind === "bulletin") {
                    return (
                      <li key={`bulletin-${activity.id}`} className="flex gap-3 py-3">
                        <span aria-hidden="true" className="text-xl">❤️</span>
                        <div className="min-w-0">
                          <p className="break-words text-sm leading-5 text-slate-300">{text.shoutOut} <span className="font-semibold text-white">{activity.authorName}</span></p>
                          <FamilyFeedLink treeId={activity.treeId} bulletinId={activity.id} label={links.viewShoutOut} className={`mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`} />
                        </div>
                      </li>
                    );
                  }
                  const types = [
                    activity.hasVideo && text.video,
                    activity.hasPhoto && text.photo,
                    activity.hasAudio && text.audio,
                    activity.hasMessage && text.message,
                  ].filter(Boolean);
                  const description = types.length ? types.join(", ").replace(/, ([^,]+)$/, user.preferredLanguage === "es" ? " y $1" : " and $1") : text.memory;
                  const icon = activity.hasVideo ? "🎥" : activity.hasPhoto ? "📷" : activity.hasAudio ? "🎵" : "💬";
                  return (
                    <li key={`moment-${activity.id}`} className="flex gap-3 py-3">
                      <span aria-hidden="true" className="text-xl">{icon}</span>
                      <div className="min-w-0">
                        <p className="break-words text-sm leading-5 text-slate-300">
                          {text.newShared(description)}{" "}
                          <span className="font-semibold text-white">{activity.authorName}</span>
                        </p>
                        <time dateTime={activity.createdAt} className="mt-1 block text-xs text-slate-400">
                          {user.preferredLanguage === "es" ? dashboardRelativeTime(activity.createdAt, today.getTime()) : activity.relativeTime}
                        </time>
                        <a
                          href={`/moments/${encodeURIComponent(activity.id)}`}
                          aria-label={links.viewNamedMoment(activity.authorName)}
                          className={`mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}
                        >
                          {links.viewMoment}
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="mt-4 text-sm leading-6 text-slate-400">
                <p>{text.noNew}</p>
                <p className="mt-1">{text.start}</p>
              </div>
            )}
            {(data.counts.newLivesRequests > 0 || unreadConnectionUpdates > 0) && (
              <Link href="/connected-lives" className={`mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>
                {data.counts.newLivesRequests > 0
                  ? text.requests(data.counts.newLivesRequests)
                  : text.updates(unreadConnectionUpdates)}
              </Link>
            )}
          </section>
        </div>
      </header>

      <Suspense fallback={null}>
        <SignupWelcome language={user.preferredLanguage} />
      </Suspense>

      <div className="mx-auto max-w-6xl space-y-12 px-6 py-10 sm:space-y-16 sm:px-8 sm:py-14">
        <section aria-labelledby="legacy-quick-actions-heading">
          <h2 id="legacy-quick-actions-heading" className="font-serif text-2xl text-white sm:text-3xl">{text.quick}</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              { label: links.createMoment, href: "/create-moment" },
              ...(momentsForUsEnabled() ? [{ label: "Moments for Us™", href: "/moments-for-us" }] : []),
              { label: "Legacy Tree™", href: "/legacy-tree" },
              { label: "Family Calendar™", href: "/family-calendar" },
              { label: "Honored Lives™", href: "/honored-lives" },
              { label: "Legacy Controls™", href: "/legacy-controls" },
              { label: text.appearance, href: "/my-profile#appearance" },
              { label: text.membership, href: "/my-profile/membership" },
            ].map((item) => <Link key={item.href} href={item.href} className={`${actionCardClassName} ${actionFocusClassName} flex min-h-14 items-center justify-center p-4 text-center font-semibold text-[color:var(--nsg-accent-light)]`}>
              {item.label}
            </Link>)}
          </div>
        </section>

        <section aria-labelledby="your-moments-heading">
          <h2 id="your-moments-heading" className="font-serif text-2xl text-white sm:text-3xl">{text.yourMoments}</h2>
          <p className="mt-2 text-sm text-slate-400">{text.recentShared}</p>
          {ownMoments.length ? (
            <ul className="mt-5 grid gap-3 lg:grid-cols-2">
              {ownMoments.map((moment) => <MomentCard key={moment.id} moment={moment} language={user.preferredLanguage} />)}
            </ul>
          ) : <p className="mt-5 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-sm text-slate-400">{text.noShared}</p>}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/moments" className={`mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>{links.viewSharedMoments}</a>
          <Link href="/personal-moments" className={`ml-5 mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>{text.viewPersonal}</Link>
        </section>

        <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <section aria-labelledby="connections-preview-heading" className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5">
            <h2 id="connections-preview-heading" className="font-serif text-2xl text-white">Connected Lives™</h2>
            {connections.length ? <ul className="mt-4 space-y-2 text-sm text-slate-300">{connections.map((connection) => <li key={connection.id} className="break-words">{connection.displayName}</li>)}</ul> : <p className="mt-4 text-sm text-slate-400">{text.noConnections}</p>}
            <Link href="/connected-lives" className={`mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>{text.viewConnections}</Link>
          </section>
          <section aria-labelledby="summary-heading" className="min-w-0 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5">
            <h2 id="summary-heading" className="font-serif text-2xl text-white">{text.snapshot}</h2>
            <dl className="mt-4">
              {statistics.map((statistic) => (
                <div key={statistic.label} className="relative flex min-h-11 items-center justify-between gap-3 text-sm">
                  <dt className="min-w-0 text-slate-300">
                    {statistic.href ? (
                      <Link
                        href={statistic.href}
                        aria-label={text.viewCount(statistic.label, statistic.value)}
                        className={`transition hover:text-[color:var(--nsg-accent-light)] after:absolute after:inset-0 ${actionFocusClassName}`}
                      >
                        {statistic.label}
                      </Link>
                    ) : statistic.label}
                  </dt>
                  <dd className="shrink-0 font-semibold tabular-nums text-white">{statistic.value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-labelledby="profile-preview-heading" className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5">
            <h2 id="profile-preview-heading" className="font-serif text-2xl text-white">{links.myProfile}</h2>
            <p className="mt-4 text-sm text-slate-400">{text.profileIntro}</p>
            <Link href="/my-profile" className={`mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>{links.viewProfile}</Link>
            {isFounder(user) && <Link href="/admin-dashboard" className={`flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>{text.admin}</Link>}
          </section>
        </div>

        {frequentVisits && <FrequentVisits {...frequentVisits} language={user.preferredLanguage} />}

        <section aria-labelledby="activity-heading">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
                {text.growing}
              </p>
              <h2
                id="activity-heading"
                className="mt-2 font-serif text-2xl text-white sm:text-3xl"
              >
                {text.recent}
              </h2>
            </div>
            <ClearRecentActivity items={data.recentActivity.map(({ id, createdAt }) => ({ id, createdAt }))} language={user.preferredLanguage} />
          </div>
          <ol className="divide-y divide-white/10 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] px-5 sm:px-7">
            {data.recentActivity.length > 0 ? data.recentActivity.map((activity) => {
              const personalHref = personalActivityLinks.get(activity.id);
              return (
                <li key={activity.id} className="flex gap-4 py-5">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[color:var(--nsg-accent)] shadow-[0_0_10px_color-mix(in_srgb,var(--nsg-accent)_45%,transparent)]"
                  />
                  <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4">
                    <p className="text-sm leading-6 text-slate-300">
                      <span className="text-slate-500">{activity.action}:</span>{" "}
                      {personalHref ? (
                        <Link href={personalHref} prefetch={false}
                          className={`text-white hover:underline ${actionFocusClassName}`}>{activity.detail}</Link>
                      ) : <span className="text-white">{activity.detail}</span>}
                    </p>
                    <time dateTime={Number.isFinite(Date.parse(activity.createdAt))
                      ? new Date(activity.createdAt).toISOString() : undefined} className="text-xs text-slate-400">
                      {formatActivityTime(activity.createdAt, user.timeZone, today.getTime(), user.preferredLanguage)}
                    </time>
                  </div>
                </li>
            ); }) : (
              <li className="py-5 text-sm text-slate-400">
                {text.noActivity}
              </li>
            )}
          </ol>
        </section>

        {transferred && <p role="status" className="rounded-xl border border-emerald-300/20 p-4 text-emerald-200">{text.transferred}</p>}
        {successorEnabled && <section aria-labelledby="successor-heading">
          <div className="flex flex-col gap-5 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
                {text.planning}
              </p>
              <h2
                id="successor-heading"
                className="mt-2 font-serif text-2xl text-white"
              >
                Legacy Successor™
              </h2>
              <p className="mt-3 text-sm text-slate-300">{text.successorIntro}</p>
              <p className="mt-3 font-serif text-lg text-slate-300">
                {successor ? successor.name : text.notAssigned}
              </p>
              {successor && !successor.valid && <p className="mt-2 text-sm text-amber-200">{text.chooseAnother}</p>}
            </div>
            {successorEnabled && <Link
              href="/my-profile/successor"
              className="inline-flex self-start rounded-full border border-[color:var(--nsg-accent)]/60 px-6 py-3 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:border-[color:var(--nsg-accent)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] sm:self-auto"
            >
              {successor ? text.manageSuccessor : text.assignSuccessor}
            </Link>}
          </div>
        </section>}
      </div>

      <footer className="border-t border-[color:var(--nsg-border)]/10 px-6 py-8 text-center sm:px-8">
        <p className="font-serif text-lg leading-relaxed text-white">
          {text.footerFirst}
          <br />
          {text.footerSecond}
        </p>
        <p className="mt-4 text-xs tracking-wide text-slate-500">
          NeverSayGoodbye.life
        </p>
      </footer>
    </main>
  );
}
