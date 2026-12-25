import "server-only";

import { getSql } from "@/lib/db";
import type { HonoredMemory } from "@/lib/scrapbook-types";

export async function getMutedMomentAuthors(viewerId: string) {
  const sql = getSql();
  return await sql`
    SELECT u.id, COALESCE(NULLIF(BTRIM(u.display_name), ''), 'Moment Maker') AS name
    FROM moments_for_us_mutes mute
    JOIN users u ON u.id = mute.author_user_id
    WHERE mute.viewer_user_id = ${viewerId}
      AND (mute.expires_at IS NULL OR mute.expires_at > CURRENT_TIMESTAMP)
    ORDER BY name, u.id
  ` as { id: string; name: string }[];
}

export async function getHonoredMemoriesForUs(viewerId: string, id: string | null = null) {
  const sql = getSql();
  return await sql`
    SELECT 'honored-life' AS source, h.id AS id,
      p.legacy_tree_id AS "treeId", h.name AS title, h.short_story AS story,
      (NULLIF(h.profile_photo_data, '') IS NOT NULL) AS "hasPhoto",
      md5(COALESCE(h.profile_photo_data, '')) AS "photoRevision",
      h.contributor_user_id AS "authorId",
      CASE WHEN h.contributor_user_id IS NOT NULL
        THEN COALESCE(NULLIF(BTRIM(u.display_name), ''), 'Moment Maker') END AS "authorName",
      h.created_at::text AS "createdAt",
      '' AS tags, NULL AS "dateTaken", NULL AS "photoUploadedAt", NULL AS "videoUploadedAt"
    FROM honored_lives h
    JOIN family_placeholders p ON p.id = h.family_placeholder_id
    LEFT JOIN users u ON u.id = h.contributor_user_id
    WHERE (${id}::text IS NULL OR h.id = ${id})
      AND EXISTS (SELECT 1 FROM legacy_tree_members member
        WHERE member.tree_id = p.legacy_tree_id AND member.user_id = ${viewerId})
      AND (BTRIM(h.short_story) <> '' OR NULLIF(h.profile_photo_data, '') IS NOT NULL)
  ` as HonoredMemory[];
}

export async function getHonoredLifePhoto(viewerId: string, id: string) {
  const sql = getSql();
  const [row] = await sql`
    SELECT h.profile_photo_data AS "photoData"
    FROM honored_lives h
    LEFT JOIN family_placeholders p ON p.id = h.family_placeholder_id
    WHERE h.id = ${id}
      AND (h.contributor_user_id = ${viewerId} OR EXISTS (SELECT 1 FROM legacy_tree_members member
        WHERE member.tree_id = p.legacy_tree_id AND member.user_id = ${viewerId}) OR EXISTS (
          SELECT 1 FROM honored_life_grants g WHERE g.honored_life_id = h.id
            AND g.recipient_user_id = ${viewerId} AND g.status = 'active'))
  ` as { photoData: string | null }[];
  return row?.photoData ?? null;
}
