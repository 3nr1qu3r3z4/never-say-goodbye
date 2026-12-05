import "server-only";

import { requireFounder } from "@/lib/admin";
import { isCheckoutEnabled } from "@/lib/checkout-enabled";
import { getSql } from "@/lib/db";

type Counts = {
  users: number;
  completedProfiles: number;
  profilePhotos: number;
  pendingConnections: number;
  acceptedConnections: number;
  moments: number;
  drafts: number;
  futureMakers: number;
  placeholders: number;
  treeMembers: number;
  membersWithMoments: number;
  foreverAccounts: number;
  activeSubscriptions: number;
  pendingOrders: number;
};

type Signup = {
  name: string;
  email: string;
  createdAt: string;
  complete: boolean;
};

export async function getAdminDashboardData() {
  await requireFounder();
  const sql = getSql();
  const [counts] = (await sql`
    SELECT
      (SELECT COUNT(*)::int FROM users) AS "users",
      (SELECT COUNT(*)::int FROM users WHERE NULLIF(BTRIM(profile_photo_data), '') IS NOT NULL AND NULLIF(BTRIM(bio), '') IS NOT NULL) AS "completedProfiles",
      (SELECT COUNT(*)::int FROM users WHERE NULLIF(BTRIM(profile_photo_data), '') IS NOT NULL) AS "profilePhotos",
      (SELECT COUNT(*)::int FROM connected_lives WHERE status = 'pending' AND connected_user_id IS NOT NULL) AS "pendingConnections",
      (SELECT COUNT(DISTINCT (LEAST(owner_user_id, connected_user_id), GREATEST(owner_user_id, connected_user_id)))::int
        FROM connected_lives WHERE status = 'accepted' AND connected_user_id IS NOT NULL) AS "acceptedConnections",
      (SELECT COUNT(*)::int FROM moments) AS "moments",
      (SELECT COUNT(*)::int FROM drafts) AS "drafts",
      (SELECT COUNT(*)::int FROM future_moment_makers) AS "futureMakers",
      (SELECT COUNT(*)::int FROM family_placeholders) AS "placeholders",
      (SELECT COUNT(*)::int FROM legacy_tree_members) AS "treeMembers",
      (SELECT COUNT(DISTINCT user_id)::int FROM moments) AS "membersWithMoments",
      (SELECT COUNT(*)::int FROM users WHERE membership = 'legacy-forever') AS "foreverAccounts",
      (SELECT COUNT(*)::int FROM billing_orders WHERE billing_type = 'subscription' AND status = 'active') AS "activeSubscriptions",
      (SELECT COUNT(*)::int FROM billing_orders WHERE status = 'pending') AS "pendingOrders"
  `) as Counts[];

  const signups = (await sql`
    SELECT display_name AS name, email, created_at AS "createdAt",
      (NULLIF(BTRIM(profile_photo_data), '') IS NOT NULL AND NULLIF(BTRIM(bio), '') IS NOT NULL) AS complete
    FROM users ORDER BY created_at DESC, id DESC LIMIT 10
  `) as Signup[];

  return { counts, signups, checkoutEnabled: isCheckoutEnabled() };
}
