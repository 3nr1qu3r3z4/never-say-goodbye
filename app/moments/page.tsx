import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getAccessibleMoments } from "@/lib/moment-access";
import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import { sharedMomentMessages } from "@/lib/locales/shared-moments";
import { getRequestLanguage } from "@/lib/request-language";
import MomentCard from "./moment-card";

export async function generateMetadata(): Promise<Metadata> {
  const messages = sharedMomentMessages[await getRequestLanguage()];
  const title = messages.metadataTitle;
  const description = messages.metadataDescription;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function MomentsPage() {
  const user = await requireUser();
  const moments = await getAccessibleMoments(user.id);
  const messages = sharedMomentMessages[user.preferredLanguage];

  return (
    <main lang={user.preferredLanguage} className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-4xl">
        <Link href="/dashboard" className="text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline">
          {messages.myLegacy}
        </Link>
        <h1 className="mt-8 font-serif text-4xl text-white">{messages.heading}</h1>
        <p className="mt-4 leading-7 text-slate-400">
          {messages.intro}
        </p>
        {cannotOpenUntilEnabled(user.id) && <Link href="/cannot-open-until/inbox" className="mt-5 inline-block text-sm font-semibold text-[color:var(--nsg-accent-light)] underline">{messages.received}</Link>}
        {moments.length ? (
          <ul className="mt-8 space-y-3">
            {moments.map((moment) => <MomentCard key={moment.id} moment={moment} language={user.preferredLanguage} />)}
          </ul>
        ) : (
          <p className="mt-8 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-sm text-slate-400">
            {messages.empty}
          </p>
        )}
      </div>
    </main>
  );
}
