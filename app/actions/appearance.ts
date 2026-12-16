"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { membershipPlans } from "@/lib/membership-plans";
import { isSiteTheme, type SiteTheme } from "@/lib/site-themes";
import { appearanceMessages } from "@/lib/locales/appearance";

export type AppearanceResult = { error?: string; success?: string; savedTheme?: SiteTheme };

export async function saveSiteTheme(
  _previous: AppearanceResult,
  formData: FormData,
): Promise<AppearanceResult> {
  const user = await requireUser();
  const messages = appearanceMessages[user.preferredLanguage];
  const theme = formData.get("theme");
  if (!isSiteTheme(theme)) return { error: messages.invalid };

  const sql = getSql();
  const updatedAt = new Date().toISOString();
  const [updated] = await sql`
        UPDATE users u SET site_theme = ${theme}, updated_at = ${updatedAt}
        WHERE u.id = ${user.id} AND (
          u.theme_access_grandfathered
          OR u.membership IN ('tier-2', 'tier-3')
          OR NOT EXISTS (
            SELECT 1 FROM beta_access_reviews r
            WHERE r.user_id = u.id AND r.status = 'not-grandfathered'
          )
          OR u.membership = ANY(${membershipPlans.filter((plan) => plan.limits.themes.includes(theme)).map((plan) => plan.id)}::text[])
        )
        RETURNING u.id
      `;
  if (!updated) {
    return { error: messages.unavailable };
  }
  revalidatePath("/", "layout");
  return { success: messages.saved, savedTheme: theme };
}
