import "server-only";

import { requireFounder } from "@/lib/admin";
import { isCheckoutEnabled } from "@/lib/checkout-enabled";
import { getSql } from "@/lib/db";

export type PeriodCounts = { today: number; week: number; month: number };

type Counts = {
  users: number;
  activeUsers: number;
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
  const now = new Date().toISOString();
  const [counts] = (await sql`
    SELECT
      (SELECT COUNT(*)::int FROM users) AS "users",
      (SELECT COUNT(DISTINCT user_id)::int FROM sessions WHERE expires_at > ${now}) AS "activeUsers",
      (SELECT COUNT(*)::int FROM users WHERE membership = 'legacy-forever') AS "foreverAccounts",
      (SELECT COUNT(*)::int FROM billing_orders WHERE billing_type = 'subscription' AND status = 'active') AS "activeSubscriptions",
      (SELECT COUNT(*)::int FROM billing_orders WHERE status = 'pending') AS "pendingOrders"
  `) as Counts[];

  const [periods] = (await sql`
    WITH dates AS (
      SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS today,
        date_trunc('week', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS week_start,
        date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS month_start
    )
    SELECT
      (SELECT COALESCE(SUM(signup_count), 0)::int FROM account_signup_daily WHERE signup_date = dates.today) AS "signupToday",
      (SELECT COALESCE(SUM(signup_count), 0)::int FROM account_signup_daily WHERE signup_date BETWEEN dates.week_start AND dates.today) AS "signupWeek",
      (SELECT COALESCE(SUM(signup_count), 0)::int FROM account_signup_daily WHERE signup_date BETWEEN dates.month_start AND dates.today) AS "signupMonth",
      (SELECT COUNT(*)::int FROM account_deletion_audit WHERE (completed_at AT TIME ZONE 'UTC')::date = dates.today) AS "deletedToday",
      (SELECT COUNT(*)::int FROM account_deletion_audit WHERE (completed_at AT TIME ZONE 'UTC')::date BETWEEN dates.week_start AND dates.today) AS "deletedWeek",
      (SELECT COUNT(*)::int FROM account_deletion_audit WHERE (completed_at AT TIME ZONE 'UTC')::date BETWEEN dates.month_start AND dates.today) AS "deletedMonth",
      (SELECT to_char(started_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS "UTC"') FROM account_signup_tracking WHERE singleton) AS "signupTrackingSince"
    FROM dates
  `) as {
    signupToday: number; signupWeek: number; signupMonth: number;
    deletedToday: number; deletedWeek: number; deletedMonth: number;
    signupTrackingSince: string;
  }[];
  if (!periods.signupTrackingSince) throw new Error("Anonymous signup tracking is not initialized.");

  const analyticsStatus = process.env.SITE_ANALYTICS_ENABLED !== "true"
    ? "disabled"
    : !process.env.CRON_SECRET ? "misconfigured" : "enabled";
  let visitors: PeriodCounts | null = null;
  if (analyticsStatus === "enabled") {
    const [visitorCounts] = (await sql`
      WITH dates AS (
        SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS today,
          date_trunc('week', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS week_start,
          date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS month_start
      )
      SELECT
        COUNT(DISTINCT visitor_id) FILTER (WHERE visit_date = dates.today)::int AS today,
        COUNT(DISTINCT visitor_id) FILTER (WHERE visit_date BETWEEN dates.week_start AND dates.today)::int AS week,
        COUNT(DISTINCT visitor_id) FILTER (WHERE visit_date BETWEEN dates.month_start AND dates.today)::int AS month
      FROM site_analytics_visitor_days CROSS JOIN dates
    `) as PeriodCounts[];
    visitors = visitorCounts;
  }

  const signups = (await sql`
    SELECT display_name AS name, email, created_at AS "createdAt",
      (NULLIF(BTRIM(profile_photo_data), '') IS NOT NULL AND NULLIF(BTRIM(bio), '') IS NOT NULL) AS complete
    FROM users ORDER BY created_at DESC, id DESC LIMIT 10
  `) as Signup[];

  return {
    counts, signups, checkoutEnabled: isCheckoutEnabled(), analyticsStatus, visitors,
    signupTrackingSince: periods.signupTrackingSince,
    created: { today: periods.signupToday, week: periods.signupWeek, month: periods.signupMonth },
    deleted: { today: periods.deletedToday, week: periods.deletedWeek, month: periods.deletedMonth },
  };
}
