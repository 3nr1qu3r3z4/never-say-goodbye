"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";

export async function clearRecentActivity(items: { id: string; createdAt: string }[]) {
  const user = await requireUser();
  if (!Array.isArray(items) || items.length < 1 || items.length > 5 ||
    items.some((item) => !item || typeof item.id !== "string" || item.id.length > 220 ||
      typeof item.createdAt !== "string" || item.createdAt.length > 100 ||
      !Number.isFinite(Date.parse(item.createdAt))) ||
    new Set(items.map((item) => item.id)).size !== items.length) {
    throw new Error("Invalid recent activity.");
  }

  const sql = getSql();
  const [result] = await sql`
    WITH requested AS (
      SELECT id, "createdAt"
      FROM jsonb_to_recordset(${JSON.stringify(items)}::jsonb) AS item(id text, "createdAt" text)
    ),
    eligible AS (
      SELECT requested.id, requested."createdAt"
      FROM requested
      WHERE EXISTS (
        SELECT 1 FROM moments m
        WHERE requested.id = 'moment-' || m.id AND requested."createdAt" = m.created_at
          AND m.user_id = ${user.id} AND m.archived_at IS NULL
      ) OR EXISTS (
        SELECT 1 FROM connected_lives cl
        WHERE requested.id = 'connection-' || cl.id
          AND requested."createdAt" = COALESCE(to_char(cl.accepted_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), cl.created_at)
          AND cl.status = 'accepted'
          AND (cl.owner_user_id = ${user.id} OR cl.connected_user_id = ${user.id})
      )
    ),
    inserted AS (
      INSERT INTO recent_activity_acknowledgments (user_id, activity_id, occurred_at)
      SELECT ${user.id}, id, "createdAt" FROM eligible
      WHERE (SELECT COUNT(*) FROM eligible) = ${items.length}
      ON CONFLICT DO NOTHING
      RETURNING activity_id
    )
    SELECT (SELECT COUNT(*)::int FROM eligible) AS eligible,
           (SELECT COUNT(*)::int FROM inserted) AS inserted
  `;
  if (Number(result.eligible) !== items.length) {
    throw new Error("Recent activity changed. Refresh the page and try again.");
  }
  revalidatePath("/dashboard");
}
