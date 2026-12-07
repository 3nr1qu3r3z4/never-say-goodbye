import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { momentBorderClassName } from "@/lib/moment-card-style";
import type { Audience, MomentKind } from "@/lib/moment-types";
import { getRequestLanguage } from "@/lib/request-language";
import { futureRecordMessages } from "@/lib/locales/future-record";

export async function generateMetadata(): Promise<Metadata> {
  const m = futureRecordMessages[await getRequestLanguage()];
  const title = "Future Moment Maker™ | Never Say Goodbye";
  return { title, description: m.description, openGraph: { title, description: m.description }, twitter: { title, description: m.description } };
}
export const instant = false;

type FutureRecord = {
  name: string;
  relationship: string;
  status: string;
  createdAt: string;
  treeName: string | null;
};
type RelatedMoment = { id: string; title: string; story: string; tags: string; kind: MomentKind; audience: Audience; hasAccessCode: boolean; updatedAt: string };

export default async function FutureMomentMakerRecord({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const m = futureRecordMessages[user.preferredLanguage];
  const locale = user.preferredLanguage === "es" ? "es-ES" : "en-US";
  const { id } = await params;
  const sql = getSql();
  const [records, moments] = await Promise.all([
    sql`
      SELECT f.name, f.relationship, f.status, f.created_at AS "createdAt",
             t.name AS "treeName"
      FROM future_moment_makers f
      LEFT JOIN legacy_trees t ON t.id = f.legacy_tree_id
        AND EXISTS (SELECT 1 FROM legacy_tree_members member
          WHERE member.tree_id = t.id AND member.user_id = ${user.id})
      WHERE f.id = ${id} AND f.owner_user_id = ${user.id}
        AND f.status <> 'archived' AND f.archived_at IS NULL
    `,
    sql`
      SELECT m.id, m.title, m.story, m.tags, m.kind, m.audience, m.updated_at AS "updatedAt", (m.access_code_hash IS NOT NULL) AS "hasAccessCode" FROM moments m
      JOIN future_moment_makers f ON f.id = m.future_moment_maker_id
      WHERE f.id = ${id} AND f.owner_user_id = ${user.id} AND m.user_id = ${user.id}
        AND f.status <> 'archived' AND f.archived_at IS NULL AND m.archived_at IS NULL
      ORDER BY m.created_at DESC
    `,
  ]);
  const record = (records as FutureRecord[])[0];
  if (!record) notFound();
  const related = moments as RelatedMoment[];
  const createdDate = new Date(record.createdAt);
  const created = Number.isNaN(createdDate.getTime()) ? (user.preferredLanguage === "es" ? "No disponible" : "Unavailable")
    : new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(createdDate);

  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-4 py-12 text-slate-100 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-4xl">
        <Link href="/connected-lives" className="text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline">← Connected Lives™</Link>
        <header className="mt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">Future Moment Maker™</p>
          <h1 className="mt-3 break-words font-serif text-4xl text-white sm:text-5xl">{record.name}</h1>
          <p className="mt-4 text-slate-400">{m.intro}</p>
        </header>
        <dl className="mt-8 grid gap-3 sm:grid-cols-2">
          {[
            [m.relationship, record.relationship],
            [m.status, record.status === "awaiting-claim" ? m.awaiting : record.status === "claimed" ? m.claimed : record.status === "archived" ? m.archived : record.status],
            [m.created, created],
            [m.tree, record.treeName ?? m.unavailable],
          ].map(([label, value]) => <div key={label} className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5">
            <dt className="text-xs uppercase tracking-wide text-slate-400">{label}</dt>
            <dd className="mt-2 break-words font-serif text-lg text-white">{value}</dd>
          </div>)}
        </dl>
        <section className="mt-10" aria-labelledby="related-moments-heading">
          <h2 id="related-moments-heading" className="font-serif text-2xl text-white">{m.related}</h2>
          {related.length ? <ul className="mt-4 space-y-3">{related.map((moment) => <li key={moment.id} className={`rounded-2xl border ${momentBorderClassName(moment.kind, moment.audience, moment.hasAccessCode)} bg-white/[0.03] p-5`}>
            <p className="break-words font-serif text-lg text-white">{moment.title}</p>
            <p className="mt-2 text-sm text-slate-400">{m.kinds[moment.kind] ?? moment.kind.replaceAll("-", " ")}</p>
            {moment.kind === "future-moment-maker" && <>
              {moment.story && <p className="mt-4 whitespace-pre-wrap break-words text-slate-300">{moment.story}</p>}
              {moment.tags && <p className="mt-3 break-words text-sm text-slate-400">{m.tags}: {moment.tags}</p>}
              <p className="mt-2 text-sm text-slate-400">{m.updated}: {Number.isFinite(Date.parse(moment.updatedAt)) ? (
                <time dateTime={moment.updatedAt}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(moment.updatedAt))} UTC</time>
              ) : m.dateUnavailable}</p>
              {record.status === "awaiting-claim" && <Link href={`/future-moment-maker/${encodeURIComponent(id)}/edit/${encodeURIComponent(moment.id)}`}
                className="mt-3 inline-block text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline">{m.edit}</Link>}
            </>}
          </li>)}</ul> : <p className="mt-4 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-sm text-slate-400">{m.empty}</p>}
        </section>
      </div>
    </main>
  );
}
