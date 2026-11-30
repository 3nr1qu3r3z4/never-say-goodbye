import "server-only";

import { getSql } from "@/lib/db";
import type { HonoredMemory } from "@/lib/scrapbook-types";

export async function getHonoredMemoriesForUs(viewerId: string, id: string | null = null) {
  const sql = getSql();
  return await sql`
    SELECT 'honored-life' AS source, h.family_placeholder_id AS id,
      p.legacy_tree_id AS "treeId", p.name AS title, h.short_story AS story,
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
    WHERE (${id}::text IS NULL OR h.family_placeholder_id = ${id})
      AND EXISTS (SELECT 1 FROM legacy_tree_members member
        WHERE member.tree_id = p.legacy_tree_id AND member.user_id = ${viewerId})
      AND (BTRIM(h.short_story) <> '' OR NULLIF(h.profile_photo_data, '') IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM moments_for_us_mutes mute
        WHERE mute.viewer_user_id = ${viewerId} AND mute.author_user_id = h.contributor_user_id
          AND (mute.expires_at IS NULL OR mute.expires_at > CURRENT_TIMESTAMP))
  ` as HonoredMemory[];
}

export async function getHonoredLifePhoto(viewerId: string, id: string) {
  const sql = getSql();
  const [row] = await sql`
    SELECT h.profile_photo_data AS "photoData"
    FROM honored_lives h
    JOIN family_placeholders p ON p.id = h.family_placeholder_id
    WHERE h.family_placeholder_id = ${id}
      AND EXISTS (SELECT 1 FROM legacy_tree_members member
        WHERE member.tree_id = p.legacy_tree_id AND member.user_id = ${viewerId})
  ` as { photoData: string | null }[];
  return row?.photoData ?? null;
}

export async function getMutedMomentAuthors(viewerId: string) {
  const sql = getSql();
  return await sql`
    SELECT u.id, COALESCE(NULLIF(BTRIM(u.display_name), ''), 'Moment Maker') AS name,
      mute.expires_at AS "expiresAt"
    FROM moments_for_us_mutes mute JOIN users u ON u.id = mute.author_user_id
    WHERE mute.viewer_user_id = ${viewerId}
      AND (mute.expires_at IS NULL OR mute.expires_at > CURRENT_TIMESTAMP)
    ORDER BY name, u.id
  ` as { id: string; name: string; expiresAt: string | null }[];
}
