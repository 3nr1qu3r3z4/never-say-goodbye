import "server-only";

import { getSql } from "@/lib/db";

export async function shouldRemindAboutBirthday(userId: string): Promise<boolean> {
  const sql = getSql();
  const [user] = await sql`
    SELECT birth_date IS NULL AND (birthday_reminder_dismissed_at IS NULL
      OR birthday_reminder_dismissed_at <= CURRENT_TIMESTAMP - INTERVAL '30 days') AS eligible
    FROM users WHERE id = ${userId}
  ` as { eligible: boolean }[];
  if (!user) throw new Error("Cannot determine birthday reminder for an unknown account.");
  return user.eligible;
}
