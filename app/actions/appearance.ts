"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { membershipPlans } from "@/lib/membership-plans";
import { isSiteTheme, type SiteTheme } from "@/lib/site-themes";

export type AppearanceResult = { error?: string; success?: string; savedTheme?: SiteTheme };

export async function saveSiteTheme(
  _previous: AppearanceResult,
  formData: FormData,
): Promise<AppearanceResult> {
  const user = await requireUser();
  const theme = formData.get("theme");
  if (!isSiteTheme(theme)) return { error: "Choose a valid site theme." };

  const sql = getSql();
  const updatedAt = new Date().toISOString();
  const [updated] = process.env.MEMBERSHIP_THEME_ENFORCEMENT_ENABLED === "true"
    ? await sql`
        UPDATE users u SET site_theme = ${theme}, updated_at = ${updatedAt}
        WHERE u.id = ${user.id} AND (
          u.membership IN ('tier-2', 'tier-3')
          OR NOT EXISTS (
            SELECT 1 FROM beta_access_reviews r
            WHERE r.user_id = u.id AND r.status = 'not-grandfathered'
          )
          OR u.membership = ANY(${membershipPlans.filter((plan) => plan.limits.themes.includes(theme)).map((plan) => plan.id)}::text[])
        )
        RETURNING u.id
      `
    : await sql`
        UPDATE users SET site_theme = ${theme}, updated_at = ${updatedAt}
        WHERE id = ${user.id}
        RETURNING id
      `;
  if (!updated && process.env.MEMBERSHIP_THEME_ENFORCEMENT_ENABLED === "true") {
    return { error: "This theme is not available for your membership, or your profile could not be found." };
  }
  if (!updated) return { error: "Your profile could not be found. Please sign in again." };
  revalidatePath("/", "layout");
  return { success: "Your site theme has been saved.", savedTheme: theme };
}
