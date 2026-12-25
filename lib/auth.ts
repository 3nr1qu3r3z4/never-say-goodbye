import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSql } from "@/lib/db";
import type { Language } from "@/lib/language";
import type { SiteTheme } from "@/lib/site-themes";

const sessionCookieName = "nsg_session";
const sessionDurationMs = 30 * 24 * 60 * 60 * 1000;

export type AuthenticatedUser = {
  id: string;
  email: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  displayName: string;
  membership: "free" | "tier-2" | "tier-3" | "legacy-plus" | "family-legacy" | "legacy-forever";
  siteTheme: SiteTheme;
  preferredLanguage: Language;
  timeZone: string | null;
  accountStatus: "active" | "inactive" | "memorialized" | "frozen";
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getCurrentSessionHash() {
  const token = (await cookies()).get(sessionCookieName)?.value;
  return token ? hashToken(token) : null;
}

export async function clearCurrentSessionCookie() {
  (await cookies()).delete(sessionCookieName);
}

type SessionOperation = "check-inactivity-schema" | "persist-session" | "set-session-cookie";

export async function createSession(userId: string, onOperation?: (operation: SessionOperation) => void) {
  const sql = getSql();
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + sessionDurationMs);

  onOperation?.("check-inactivity-schema");
  const [inactivitySchema] = await sql`
    SELECT to_regprocedure('record_inactivity_login(text)') IS NOT NULL AS ready
  ` as { ready: boolean }[];
  if (!inactivitySchema?.ready && process.env.INACTIVITY_RELEASE_ENABLED === "true") {
    throw new Error("Inactivity release schema is not installed.");
  }
  onOperation?.("persist-session");
  await sql.transaction([
    ...(inactivitySchema?.ready
      ? [sql`SELECT record_inactivity_login(${userId})`]
      : []),
    sql`INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
        VALUES (${hashToken(token)}, ${userId}, ${expiresAt.toISOString()}, ${now.toISOString()})`,
    sql`UPDATE users SET last_activity_at = GREATEST(last_activity_at, clock_timestamp()) WHERE id = ${userId}`,
  ]);

  onOperation?.("set-session-cookie");
  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function deleteCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;
  if (token) {
    const sql = getSql();
    await sql`
      WITH revoked AS (
        DELETE FROM sessions WHERE token_hash = ${hashToken(token)}
        RETURNING user_id, expires_at
      )
      UPDATE users SET last_activity_at = GREATEST(last_activity_at, clock_timestamp())
      WHERE id IN (SELECT user_id FROM revoked WHERE expires_at::timestamptz > clock_timestamp())
    `;
  }
  cookieStore.delete(sessionCookieName);
}

export const getCurrentUser = cache(async (): Promise<AuthenticatedUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;
  if (!token) return null;

  const sql = getSql();
  const rows = (await sql`
    SELECT users.id, users.email, users.first_name AS "firstName",
           users.middle_name AS "middleName", users.last_name AS "lastName",
           users.display_name AS "displayName", users.membership,
           users.site_theme AS "siteTheme", users.preferred_language AS "preferredLanguage",
           users.time_zone AS "timeZone", users.account_status AS "accountStatus"
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ${hashToken(token)}
      AND sessions.expires_at > ${new Date().toISOString()}
    LIMIT 1
  `) as AuthenticatedUser[];
  const user = rows[0];

  if (!user) {
    await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
    return null;
  }
  const [restriction] = await sql`
    SELECT state FROM admin_account_restrictions
    WHERE user_id = ${user.id}
      AND state IN ('suspended', 'banned')
      AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
    LIMIT 1
  ` as { state: "suspended" | "banned" }[];
  if (restriction) {
    await sql`DELETE FROM sessions WHERE user_id = ${user.id}`;
    return null;
  }
  if (user.accountStatus === "inactive" || user.accountStatus === "frozen") {
    await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
    return null;
  }

  const requestHeaders = await headers();
  if (requestHeaders.get("next-router-prefetch") !== "1" &&
      requestHeaders.get("purpose") !== "prefetch") {
    await sql`UPDATE users SET last_activity_at = GREATEST(last_activity_at, clock_timestamp()) WHERE id = ${user.id}`;
  }
  return user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
