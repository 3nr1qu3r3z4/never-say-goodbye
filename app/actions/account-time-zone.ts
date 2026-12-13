"use server";

import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { accountTimeZoneMessages } from "@/lib/locales/account-time-zone";

export async function saveAccountTimeZone(timeZone: string, replace: boolean, requestedLanguage?: string) {
  const user = await getCurrentUser();
  const language = user ? user.preferredLanguage : requestedLanguage === "es" ? "es" : "en";
  const messages = accountTimeZoneMessages[language];
  if (!user) return { error: messages.signIn };
  if (typeof timeZone !== "string" || !timeZone || timeZone.length > 100 || typeof replace !== "boolean") {
    return { error: messages.invalid };
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
  } catch (error) {
    if (error instanceof RangeError) return { error: messages.invalid };
    throw error;
  }
  const sql = getSql();
  const [valid] = await sql`SELECT name FROM pg_timezone_names WHERE name = ${timeZone}`;
  if (!valid) return { error: messages.unsupported };
  const [row] = await sql`
    UPDATE users SET time_zone = CASE WHEN ${replace} THEN ${timeZone} ELSE COALESCE(time_zone, ${timeZone}) END
    WHERE id = ${user.id} RETURNING time_zone AS "timeZone"
  ` as { timeZone: string }[];
  if (!row) return { error: messages.missingAccount };
  return { timeZone: row.timeZone };
}
