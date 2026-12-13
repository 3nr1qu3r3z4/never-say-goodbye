import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { cannotOpenUntilEnabled, getReceivedTimeCapsules } from "@/lib/cannot-open-until";
import { formatTimeCapsuleInstant } from "@/lib/time-capsule-schedule";
import { restrictedMomentBorder } from "@/lib/moment-card-style";
import { getRequestLanguage } from "@/lib/request-language";
import { cannotOpenUntilMessages } from "@/lib/locales/cannot-open-until";

export async function generateMetadata(): Promise<Metadata> {
  const m = cannotOpenUntilMessages[await getRequestLanguage()];
  const title = `${m.inboxTitle} | Never Say Goodbye`;
  return { title, description: m.inboxDescription, openGraph: { title, description: m.inboxDescription }, twitter: { title, description: m.inboxDescription } };
}

export const instant = false;

export default async function TimeCapsuleInboxPage() {
  const user = await requireUser();
  if (!cannotOpenUntilEnabled(user.id)) notFound();
  const moments = await getReceivedTimeCapsules(user.id);
  const m = cannotOpenUntilMessages[user.preferredLanguage];
  return <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
    <div className="mx-auto max-w-4xl">
      <Link href="/moments" className="text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline">{m.sharedMoments}</Link>
      <h1 className="mt-8 font-serif text-4xl text-white">{m.inboxTitle}</h1>
      <p className="mt-4 leading-7 text-slate-300">{m.inboxIntro}</p>
      {moments.length ? <ul className="mt-8 space-y-3">{moments.map((moment) =>
        <li key={moment.id} className={`rounded-2xl border ${restrictedMomentBorder} bg-white/[0.03] p-5`}>
          <Link href={`/cannot-open-until/inbox/${encodeURIComponent(moment.id)}`} prefetch={false} className="break-words font-semibold text-[color:var(--nsg-accent-light)] hover:underline">{moment.title}</Link>
          <p className="mt-2 text-sm text-slate-300">{m.from(moment.sender)}</p>
          <p className="mt-1 text-sm text-slate-400">{moment.released ? moment.releasedByInactivity ? m.inactivityReleased : m.inboxReleased : m.locked} · {m.opens}: {user.timeZone ? formatTimeCapsuleInstant(moment.unlockAt, user.timeZone, user.preferredLanguage) ?? m.localTimeUnavailable : m.localTimeUnavailable}</p>
        </li>)}</ul> : <p className="mt-8 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-sm text-slate-400">{m.inboxEmpty}</p>}
    </div>
  </main>;
}
