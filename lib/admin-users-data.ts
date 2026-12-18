import "server-only";

import { requireFounder } from "@/lib/admin";
import { getSql } from "@/lib/db";
import { getUsageCounts } from "@/lib/entitlements";

export type AdminUserDirectoryEntry = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  createdAt: string;
  updatedAt: string;
  lastActivityAt: string | null;
  accountStatus: string;
  membership: string;
  restrictionState: "suspended" | "banned" | null;
  restrictionReason: string | null;
  restrictionExpiresAt: string | null;
  lifetimeOwned: boolean;
};

export type AdminActionEntry = {
  targetUserId: string | null;
  targetUsername: string | null;
  action: string;
  reason: string | null;
  createdAt: string;
  actorUsername: string | null;
};

function normalizeTimestamp(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  if (typeof value === "number") return new Date(value).toISOString();
  return null;
}

export async function getAdminUserDirectory() {
  await requireFounder();
  const sql = getSql();
  const users = await sql`
    SELECT u.id, u.username, u.display_name AS "displayName", u.email,
      u.created_at AS "createdAt", u.updated_at AS "updatedAt",
      u.last_activity_at AS "lastActivityAt", u.account_status AS "accountStatus",
      u.membership, r.state AS "restrictionState", r.reason AS "restrictionReason",
      r.expires_at AS "restrictionExpiresAt",
      EXISTS (SELECT 1 FROM lifetime_memberships m WHERE m.current_owner_user_id = u.id) AS "lifetimeOwned"
    FROM users u
    LEFT JOIN admin_account_restrictions r ON r.user_id = u.id
    ORDER BY u.created_at DESC, u.id DESC
  ` as Array<Omit<AdminUserDirectoryEntry, "createdAt" | "updatedAt" | "lastActivityAt" | "restrictionExpiresAt"> & {
    createdAt: unknown;
    updatedAt: unknown;
    lastActivityAt: unknown;
    restrictionExpiresAt: unknown;
  }>;
  const normalizedUsers = users.map((user) => ({
    ...user,
    createdAt: normalizeTimestamp(user.createdAt) ?? "",
    updatedAt: normalizeTimestamp(user.updatedAt) ?? "",
    lastActivityAt: normalizeTimestamp(user.lastActivityAt),
    restrictionExpiresAt: normalizeTimestamp(user.restrictionExpiresAt),
  })) as AdminUserDirectoryEntry[];

  const usage = new Map();
  for (const user of normalizedUsers) {
    usage.set(user.id, await getUsageCounts(user.id));
  }
  const actions = await sql`
    SELECT a.id, a.target_user_id AS "targetUserId", u.username AS "targetUsername",
      a.action, a.reason, a.details, a.created_at AS "createdAt",
      actor.username AS "actorUsername"
    FROM admin_account_actions a
    LEFT JOIN users u ON u.id = a.target_user_id
    LEFT JOIN users actor ON actor.id = a.actor_user_id
    ORDER BY a.created_at DESC, a.id DESC
    LIMIT 100
  ` as Array<Omit<AdminActionEntry, "createdAt"> & { createdAt: unknown }>;
  const normalizedActions = actions.map((item) => ({
    ...item,
    createdAt: normalizeTimestamp(item.createdAt) ?? "",
  })) as AdminActionEntry[];
  return { users: normalizedUsers, usage: Object.fromEntries(usage), actions: normalizedActions };
}
