import "server-only";

import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import { getSql } from "@/lib/db";

export type TimeCapsuleActivity = {
  id: string;
  momentId: string;
  createdAt: string;
  readAt: string | null;
};

export async function getTimeCapsuleActivity(userId: string, momentId: string | null = null) {
  if (!cannotOpenUntilEnabled(userId)) return [];
  const sql = getSql();
  return await sql`
    WITH eligible AS (
      SELECT n.id, n.related_entity_id AS "momentId", n.created_at AS "createdAt",
        n.read_at AS "readAt",
        row_number() OVER (PARTITION BY (n.read_at IS NULL) ORDER BY n.created_at DESC, n.id DESC) AS position
      FROM notifications n
      JOIN cannot_open_until_settings s ON s.moment_id = n.related_entity_id
      JOIN moments m ON m.id = s.moment_id
      WHERE n.recipient_user_id = ${userId} AND n.type = 'cannot_open_until_received'
        AND n.related_entity_type = 'moment'
        AND s.status = 'active' AND s.recipient_user_id = ${userId}
        AND m.kind = 'cannot-open-until' AND m.archived_at IS NULL
        AND (${momentId}::text IS NULL OR m.id = ${momentId})
    )
    SELECT id, "momentId", "createdAt", "readAt" FROM eligible
    WHERE "readAt" IS NULL OR position <= 5
    ORDER BY "createdAt" DESC, id DESC
  ` as TimeCapsuleActivity[];
}
