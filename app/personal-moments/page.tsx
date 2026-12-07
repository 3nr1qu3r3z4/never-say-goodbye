import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getPersonalMoments } from "@/lib/personal-moments";
import { getRequestLanguage } from "@/lib/request-language";
import { personalListMessages } from "@/lib/locales/personal-list";

export async function generateMetadata(): Promise<Metadata> {
  const m = personalListMessages[await getRequestLanguage()];
  const title = `${m.title} | Never Say Goodbye`;
  return { title, description: m.description, openGraph: { title, description: m.description }, twitter: { title, description: m.description } };
}
export const instant = false;

export default async function PersonalMomentsPage() {
  const user = await requireUser();
  const moments = await getPersonalMoments(user.id);
  const m = personalListMessages[user.preferredLanguage];
  return <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8">
    <div className="mx-auto max-w-3xl">
      <Link href="/dashboard" className="text-sm text-[color:var(--nsg-accent-light)] hover:underline">{m.legacy}</Link>
      <h1 className="mt-8 font-serif text-4xl text-white">{m.title}</h1>
      <p className="mt-3 text-sm text-slate-400">{m.description}</p>
      {moments.length ? <ul className="mt-8 space-y-3">
        {moments.map((moment) => <li key={moment.id}>
          <Link href={`/personal-moments/${encodeURIComponent(moment.id)}`} prefetch={false}
            className="block rounded-2xl border border-white/10 p-5 hover:border-[color:var(--nsg-accent)]/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
            <span className="block break-words font-serif text-xl text-white">{moment.title}</span>
            <span className="mt-2 block text-sm text-slate-400">{moment.isAuthor ? m.forRecipient(moment.recipientName) : m.fromAuthor(moment.authorName)}</span>
          </Link>
        </li>)}
      </ul> : <p className="mt-8 text-sm text-slate-400">{m.empty}</p>}
    </div>
  </main>;
}
