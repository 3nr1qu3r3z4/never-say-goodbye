import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSql } from "@/lib/db";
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
  timeZone: string | null;
  accountStatus: "active" | "inactive" | "memorialized" | "frozen";
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string) {
  const sql = getSql();
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + sessionDurationMs);

  await sql.transaction([
    sql`INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
        VALUES (${hashToken(token)}, ${userId}, ${expiresAt.toISOString()}, ${now.toISOString()})`,
    sql`UPDATE users SET last_activity_at = GREATEST(last_activity_at, clock_timestamp()) WHERE id = ${userId}`,
  ]);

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

const getSessionUser = cache(async (): Promise<AuthenticatedUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;
  if (!token) return null;

  const sql = getSql();
  const rows = (await sql`
    SELECT users.id, users.email, users.first_name AS "firstName",
           users.middle_name AS "middleName", users.last_name AS "lastName",
           users.display_name AS "displayName", users.membership,
           users.site_theme AS "siteTheme", users.time_zone AS "timeZone",
           users.account_status AS "accountStatus"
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
    WHERE user_id = ${user.id} AND state IN ('suspended', 'banned')
      AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
    LIMIT 1
  ` as { state: "suspended" | "banned" }[];
  if (restriction) {
    await sql`DELETE FROM sessions WHERE user_id = ${user.id}`;
    return null;
  }

  const requestHeaders = await headers();
  if (requestHeaders.get("next-router-prefetch") !== "1" &&
      requestHeaders.get("purpose") !== "prefetch") {
    await sql`UPDATE users SET last_activity_at = GREATEST(last_activity_at, clock_timestamp()) WHERE id = ${user.id}`;
  }
  return user;
});

export const getCurrentAccountUser = cache(async (): Promise<AuthenticatedUser | null> => {
  return getSessionUser();
});

export const getCurrentUser = cache(async (): Promise<AuthenticatedUser | null> => {
  const user = await getSessionUser();
  return user?.accountStatus === "inactive" ? null : user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.accountStatus === "frozen") {
    const sql = getSql();
    await sql`DELETE FROM sessions WHERE token_hash = ${hashToken((await cookies()).get(sessionCookieName)?.value ?? "")}`;
    redirect("/login");
  }
  return user;
}

export async function requireAccountUser() {
  const user = await getCurrentAccountUser();
  if (!user) redirect("/login");
  return user;
}
