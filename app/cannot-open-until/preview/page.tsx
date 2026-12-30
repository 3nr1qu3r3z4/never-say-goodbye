import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { cannotOpenUntilPreviewEnabled } from "@/lib/cannot-open-until";
import { getSql } from "@/lib/db";
import { getRequestLanguage } from "@/lib/request-language";
import { cannotOpenUntilMessages } from "@/lib/locales/cannot-open-until";

export async function generateMetadata(): Promise<Metadata> {
  const m = cannotOpenUntilMessages[await getRequestLanguage()];
  const title = `${m.deploymentTitle} | Never Say Goodbye`;
  return { title, description: m.deploymentDescription, openGraph: { title, description: m.deploymentDescription }, twitter: { title, description: m.deploymentDescription } };
}

export const instant = false;

const requiredMigrations = [
  "030_cannot_open_until",
  "031_cannot_open_until_media",
  "032_cannot_open_until_commit_guard",
  "033_time_capsule_recipients",
  "034_time_capsule_opening_time",
  "044_account_time_zone",
];

export default async function FounderPreviewPage() {
  const user = await requireUser();
  if (!cannotOpenUntilPreviewEnabled(user.id)) notFound();
  const m = cannotOpenUntilMessages[user.preferredLanguage];

  const rows = await getSql()`
    SELECT version FROM schema_migrations
    WHERE version IN ('030_cannot_open_until', '031_cannot_open_until_media',
                      '032_cannot_open_until_commit_guard', '033_time_capsule_recipients',
                      '034_time_capsule_opening_time', '044_account_time_zone')
  ` as { version: string }[];
  const installed = new Set(rows.map((row) => row.version));
  const ready = requiredMigrations.every((version) => installed.has(version));

  return <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-12 text-slate-100">
    <div className="mx-auto max-w-3xl">
      <h1 className="font-serif text-4xl text-white">{m.deploymentTitle}</h1>
      <p className="mt-4 leading-7 text-slate-300">
        {m.realAccounts}
      </p>
      <p className="mt-3 text-sm text-slate-300">
        {m.rollout}: {process.env.CANNOT_OPEN_UNTIL_ENABLED !== "false" ? m.enabled : m.disabled}.{" "}
        {m.rolloutExplanation}
      </p>
      <h2 className="mt-8 font-serif text-2xl text-white">{m.migrationRecords}</h2>
      <ul className="mt-3 space-y-2 text-sm text-slate-300">
        {requiredMigrations.map((version) => <li key={version}>{version}: {installed.has(version) ? m.installed : m.missing}</li>)}
      </ul>
      <p className="mt-3 text-xs text-slate-400">{m.migrationExplanation}</p>
      {ready ? <nav className="mt-8 flex flex-wrap gap-5 text-sm font-semibold text-[color:var(--nsg-accent-light)]">
        <Link className="underline" href="/create-moment/cannot-open-until">{m.create}</Link>
        <Link className="underline" href="/cannot-open-until">{m.manageMoments}</Link>
        <Link className="underline" href="/cannot-open-until/inbox">{m.recipientInbox}</Link>
      </nav> : <p role="alert" className="mt-8 text-amber-300">{m.installMigrations}</p>}
    </div>
  </main>;
}
