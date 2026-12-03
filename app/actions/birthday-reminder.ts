"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";

export async function dismissBirthdayReminder(): Promise<void> {
  const user = await requireUser();
  const sql = getSql();
  await sql`UPDATE users SET birthday_reminder_dismissed_at = CURRENT_TIMESTAMP
    WHERE id = ${user.id} AND birth_date IS NULL`;
  revalidatePath("/dashboard");
}
