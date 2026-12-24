import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import HonoredLifeEditor, { type HonoredLifeDetails, type RelationshipOption } from "./honored-life-editor";
import HonoredLifeGrants from "./honored-life-grants";
import { getRequestLanguage } from "@/lib/request-language";
import { honoredLifeDetailMessages } from "@/lib/locales/honored-life-detail";

export async function generateMetadata(): Promise<Metadata> {
  const description = honoredLifeDetailMessages[await getRequestLanguage()].description;
  const title = "Honored Life™ | Never Say Goodbye";
  return { title, description, robots: { index: false, follow: false }, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function HonoredLifePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const sql = getSql();
  const [life] = await sql`
    SELECT h.id, h.name, h.relationship, p.legacy_tree_id AS "treeId",
           CASE WHEN member.user_id IS NOT NULL THEN t.name END AS "treeName",
           h.birth_date::text AS "birthDate", h.birth_year AS "birthYear",
           h.death_year AS "deathYear", h.memorial_date::text AS "memorialDate",
           CASE WHEN member.user_id IS NOT NULL THEN p.notes
                WHEN h.contributor_user_id = ${user.id} AND p.id IS NULL AND h.detached_notes_visible
                  THEN h.detached_notes END AS notes,
           CASE WHEN member.user_id IS NOT NULL THEN COALESCE(p.line_partner_type,
             CASE WHEN t.positioning_anchor_user_id IS DISTINCT FROM t.owner_user_id
               THEN CASE WHEN t.positioning_anchor_placeholder_id IS NOT NULL THEN 'placeholder'
                 WHEN t.positioning_anchor_user_id IS NOT NULL THEN 'member' END END) END AS "linePartnerType",
           CASE WHEN member.user_id IS NOT NULL THEN COALESCE(p.line_partner_id,
             CASE WHEN t.positioning_anchor_user_id IS DISTINCT FROM t.owner_user_id
               THEN COALESCE(t.positioning_anchor_placeholder_id, t.positioning_anchor_user_id) END) END AS "linePartnerId",
           h.passing_date::text AS "passingDate", h.short_story AS story, h.profile_photo_data AS photo,
           h.show_on_tree AS "showOnTree", h.created_at::text AS "createdAt",
           COALESCE(contributor.display_name, h.contributor_display_name_snapshot) AS "contributorName",
           COALESCE(h.contributor_user_id = ${user.id}, FALSE) AS "isContributor",
           EXISTS (SELECT 1 FROM honored_life_grants g WHERE g.honored_life_id = h.id
             AND g.recipient_user_id = ${user.id} AND g.status = 'active' AND g.permission = 'edit_content') AS "canEditAsGrantee",
           (COALESCE(h.contributor_user_id = ${user.id}, FALSE) OR EXISTS (
             SELECT 1 FROM honored_life_grants g WHERE g.honored_life_id = h.id
               AND g.recipient_user_id = ${user.id} AND g.status = 'active' AND g.permission = 'edit_content'
           )) AS "canEdit",
           (h.contributor_user_id = ${user.id} AND member.user_id IS NOT NULL) AS "canManagePosition",
           (p.id IS NOT NULL) AS "hasTreeEntry",
           (h.contributor_user_id = ${user.id} AND
             (member.user_id IS NOT NULL OR (p.id IS NULL AND h.detached_notes_visible))) AS "canEditNotes"
    FROM honored_lives h
    LEFT JOIN family_placeholders p ON p.id = h.family_placeholder_id
    LEFT JOIN legacy_trees t ON t.id = p.legacy_tree_id
    LEFT JOIN legacy_tree_members member ON member.tree_id = t.id AND member.user_id = ${user.id}
    LEFT JOIN users contributor ON contributor.id = h.contributor_user_id
    WHERE h.id = ${id} AND (h.contributor_user_id = ${user.id} OR member.user_id IS NOT NULL OR EXISTS (
      SELECT 1 FROM honored_life_grants g WHERE g.honored_life_id = h.id
        AND g.recipient_user_id = ${user.id} AND g.status = 'active'
    ))
  ` as (HonoredLifeDetails & { treeId: string | null })[];
  if (!life) notFound();

  const { treeId, ...details } = life;
  const options = life.canManagePosition && treeId ? await sql`
    SELECT candidates.value, candidates.label FROM (
    SELECT 'member:' || u.id AS value, u.display_name AS label
    FROM legacy_tree_members m JOIN users u ON u.id = m.user_id
    WHERE m.tree_id = ${treeId} AND u.id <> (SELECT owner_user_id FROM legacy_trees WHERE id = ${treeId})
    UNION ALL
    SELECT 'placeholder:' || p.id, p.name FROM family_placeholders p
    LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
    WHERE p.legacy_tree_id = ${treeId}
      AND p.id <> (SELECT family_placeholder_id FROM honored_lives WHERE id = ${id})
      AND COALESCE(h.show_on_tree, TRUE)
    UNION ALL
    SELECT 'future:' || f.id, f.name FROM future_moment_makers f
    WHERE f.legacy_tree_id = ${treeId} AND f.status <> 'archived' AND f.archived_at IS NULL
    ) candidates
    WHERE EXISTS (SELECT 1 FROM legacy_tree_members member WHERE member.tree_id = ${treeId} AND member.user_id = ${user.id})
    ORDER BY candidates.label, candidates.value
  ` as RelationshipOption[] : [];
  const grants = life.isContributor ? await sql`
    SELECT id::text AS id, recipient_display_name AS "recipientName", permission
    FROM honored_life_grants WHERE honored_life_id = ${id} AND grantor_user_id = ${user.id}
      AND status = 'active' AND recipient_user_id IS NOT NULL
    ORDER BY granted_at, id
  ` as { id: string; recipientName: string; permission: "view" | "edit_content" }[] : [];

  return <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
    <div className="mx-auto max-w-3xl">
      <Link href="/honored-lives" className="text-sm text-[color:var(--nsg-accent-light)] hover:underline">← Honored Lives™</Link>
      <h1 className="mt-6 break-words font-serif text-4xl text-white">{life.name}</h1>
      <p className="mt-3 text-slate-400">{life.treeName && `${life.treeName} · `}Honored Life™</p>
      <HonoredLifeEditor life={details} options={options} language={user.preferredLanguage} />
      {life.isContributor && <HonoredLifeGrants lifeId={id} grants={grants} language={user.preferredLanguage} />}
    </div>
  </main>;
}
