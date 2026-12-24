import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canManageSuccessor, getOwnSuccessor, getSuccessorCandidates } from "@/lib/successor";
import SuccessorControls from "./successor-controls";
import { getRequestLanguage } from "@/lib/request-language";
import { successorMessages } from "@/lib/locales/successor";

export async function generateMetadata(): Promise<Metadata> {
  const m = successorMessages[await getRequestLanguage()];
  const title = `${m.title} | Never Say Goodbye`;
  return { title, description: m.description, openGraph: { title, description: m.description }, twitter: { title, description: m.description } };
}
export const instant = false;

export default async function SuccessorPage({ searchParams }: {
  searchParams: Promise<{ search?: string }>;
}) {
  const user = await requireUser();
  const m = successorMessages[user.preferredLanguage];
  if (!await canManageSuccessor(user.id)) notFound();
  const search = (await searchParams).search?.trim().slice(0, 100) ?? "";
  const [assignment, candidates] = await Promise.all([
    getOwnSuccessor(user.id), getSuccessorCandidates(user.id, search),
  ]);
  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard" className="text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline">{m.legacy}</Link>
        <h1 className="mt-8 font-serif text-4xl text-white">Legacy Successor™</h1>
        <p className="mt-4 leading-7 text-slate-300">
          {m.intro}
        </p>
        <p className="mt-3 text-sm text-slate-300">{m.transferRule}</p>
        <form className="mt-6 flex flex-wrap gap-2">
          <label htmlFor="search" className="sr-only">{m.findPerson}</label>
          <input id="search" name="search" defaultValue={search} placeholder={m.findPlaceholder}
            className="min-w-0 flex-1 rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3 text-white" />
          <button type="submit" className="rounded-xl border border-[color:var(--nsg-border)]/30 px-4 py-2">{m.find}</button>
        </form>
        {candidates.length === 0 && <p className="mt-4 text-sm text-slate-300">{m.empty}</p>}
        <SuccessorControls assignment={assignment} candidates={candidates} language={user.preferredLanguage} />
      </div>
    </main>
  );
}
