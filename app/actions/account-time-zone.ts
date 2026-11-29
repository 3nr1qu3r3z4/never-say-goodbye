"use server";

import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";

export async function saveAccountTimeZone(timeZone: string, replace: boolean) {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to set your local time." };
  if (typeof timeZone !== "string" || !timeZone || timeZone.length > 100 || typeof replace !== "boolean") {
    return { error: "We couldn't detect your local time. Please try again." };
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
  } catch (error) {
    if (error instanceof RangeError) return { error: "We couldn't detect your local time. Please try again." };
    throw error;
  }
  const sql = getSql();
  const [valid] = await sql`SELECT name FROM pg_timezone_names WHERE name = ${timeZone}`;
  if (!valid) return { error: "We couldn't use your device's local time. Please contact support." };
  const [row] = await sql`
    UPDATE users SET time_zone = CASE WHEN ${replace} THEN ${timeZone} ELSE COALESCE(time_zone, ${timeZone}) END
    WHERE id = ${user.id} RETURNING time_zone AS "timeZone"
  ` as { timeZone: string }[];
  if (!row) return { error: "Your account could not be found. Please sign in again." };
  return { timeZone: row.timeZone };
}
