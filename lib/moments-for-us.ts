import "server-only";

import { getSql } from "@/lib/db";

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
