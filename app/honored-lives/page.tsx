import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import HonoredLifeForm, { type Placeholder, type Tree } from "./honored-life-form";
import { getRequestLanguage } from "@/lib/request-language";
import { honoredLifeCreateMessages } from "@/lib/locales/honored-life-create";

export async function generateMetadata(): Promise<Metadata> {
  const description = honoredLifeCreateMessages[await getRequestLanguage()].description;
  const title = "Honored Lives™ | Never Say Goodbye";
  return { title, description, robots: { index: false, follow: false }, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function HonoredLivesPage() {
  const user = await requireUser();
  const text = honoredLifeCreateMessages[user.preferredLanguage];
  const sql = getSql();
  const [trees, placeholders, lives] = await Promise.all([
    sql`
      SELECT t.id, t.name FROM legacy_trees t
      JOIN legacy_tree_members m ON m.tree_id = t.id
      WHERE m.user_id = ${user.id} AND m.role IN ('owner', 'admin')
      ORDER BY t.name, t.id
    `,
    sql`
      SELECT p.id, p.legacy_tree_id AS "treeId", p.name, p.relationship,
             COALESCE(p.birth_date::text, '') AS "birthDate",
             p.birth_year AS "birthYear", p.death_year AS "deathYear"
      FROM family_placeholders p
      JOIN legacy_tree_members m ON m.tree_id = p.legacy_tree_id
      LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
      WHERE m.user_id = ${user.id} AND m.role IN ('owner', 'admin')
        AND h.family_placeholder_id IS NULL
      ORDER BY p.name, p.id
    `,
    sql`
      SELECT h.id, h.name, h.relationship,
             CASE WHEN member.user_id IS NOT NULL THEN t.name END AS "treeName",
             h.show_on_tree AS "showOnTree", (p.id IS NOT NULL) AS "hasTreeEntry"
      FROM honored_lives h
      LEFT JOIN family_placeholders p ON p.id = h.family_placeholder_id
      LEFT JOIN legacy_trees t ON t.id = p.legacy_tree_id
      LEFT JOIN legacy_tree_members member ON member.tree_id = t.id AND member.user_id = ${user.id}
      WHERE h.contributor_user_id = ${user.id} OR EXISTS (
        SELECT 1 FROM honored_life_grants g WHERE g.honored_life_id = h.id
          AND g.recipient_user_id = ${user.id} AND g.status = 'active'
      )
      ORDER BY h.name, h.id
    `,
  ]);
  const entries = lives as { id: string; name: string; relationship: string; treeName: string | null; showOnTree: boolean; hasTreeEntry: boolean }[];
  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard" className="text-sm text-[color:var(--nsg-accent-light)] hover:underline">{text.back}</Link>
        <h1 className="mt-6 font-serif text-4xl text-white">🕊 Honored Lives™</h1>
        <p className="mt-4 leading-7 text-slate-400">
          {text.intro}
        </p>
        <section aria-labelledby="honored-lives-heading" className="mt-8">
          <h2 id="honored-lives-heading" className="font-serif text-2xl text-white">{text.yours}</h2>
          {entries.length ? <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {entries.map((entry) => <li key={entry.id}>
              <Link href={`/honored-lives/${encodeURIComponent(entry.id)}`} className="block h-full rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 transition hover:border-[color:var(--nsg-accent)]/40 hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
                <h3 className="break-words font-serif text-xl text-white">{entry.name}</h3>
                <p className="mt-2 text-sm text-slate-400">{entry.relationship}{entry.treeName && ` · ${entry.treeName}`}</p>
                <p className="mt-2 text-xs text-slate-400">{!entry.hasTreeEntry ? text.detached : entry.showOnTree ? text.shown : text.hidden}</p>
                <span className="mt-4 inline-block text-sm font-semibold text-[color:var(--nsg-accent-light)]">{text.view}</span>
              </Link>
            </li>)}
          </ul> : <p className="mt-4 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-sm text-slate-400">{text.empty}</p>}
        </section>
        <details className="mt-8">
          <summary className="inline-flex min-h-12 cursor-pointer items-center rounded-full border border-[color:var(--nsg-accent)]/60 px-6 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">{text.create}</summary>
          <HonoredLifeForm trees={trees as Tree[]} placeholders={placeholders as Placeholder[]} language={user.preferredLanguage} />
        </details>
      </div>
    </main>
  );
}
