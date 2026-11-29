"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import { getSql } from "@/lib/db";

export async function markTimeCapsuleActivityRead(notificationId: string) {
  const user = await requireUser();
  if (!cannotOpenUntilEnabled(user.id)) throw new Error("Cannot Open Until access is unavailable.");
  if (typeof notificationId !== "string" || !notificationId || notificationId.length > 200) {
    throw new Error("Invalid family activity.");
  }
  const sql = getSql();
  await sql`
    UPDATE notifications n SET read_at = clock_timestamp()::text, updated_at = clock_timestamp()::text
    WHERE n.id = ${notificationId} AND n.recipient_user_id = ${user.id}
      AND n.type = 'cannot_open_until_received' AND n.related_entity_type = 'moment'
      AND n.read_at IS NULL AND EXISTS (
        SELECT 1 FROM cannot_open_until_settings s JOIN moments m ON m.id = s.moment_id
        WHERE s.moment_id = n.related_entity_id AND s.status = 'active'
          AND s.recipient_user_id = ${user.id}
          AND m.kind = 'cannot-open-until' AND m.archived_at IS NULL
      )
  `;
  revalidatePath("/dashboard");
}
