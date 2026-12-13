"use server";

import { revalidatePath } from "next/cache";
import { requireFounder } from "@/lib/admin";
import { usernamePattern } from "@/lib/account-validation";
import { getSql } from "@/lib/db";
import { provisionLegacyForever } from "@/lib/lifetime-provisioning";
import { membershipPlans } from "@/lib/membership-plans";
import { lifetimeProvisioningMessages } from "@/lib/locales/lifetime-provisioning";

export type LifetimeCandidate = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  membership: string;
  accountStatus: string;
  ownsLifetime: boolean;
  transferred: boolean;
};
export type LifetimeLookupState = { error?: string; candidate?: LifetimeCandidate };
export type LifetimeGrantState = { error?: string; success?: string };

export async function lookupLifetimeAccount(_state: LifetimeLookupState, form: FormData): Promise<LifetimeLookupState> {
  const founder = await requireFounder();
  const messages = lifetimeProvisioningMessages[founder.preferredLanguage];
  if (process.env.MEMBERSHIP_LIFETIME_PROVISIONING_ENABLED !== "true") {
    return { error: messages.notEnabled };
  }
  const input = form.get("username");
  const username = typeof input === "string" ? input.trim().toLowerCase() : "";
  if (!usernamePattern.test(username)) return { error: messages.invalidUsername };
  const sql = getSql();
  const [candidate] = await sql`
    SELECT u.id, u.username, u.display_name AS "displayName", u.email, u.membership,
      u.account_status AS "accountStatus",
      EXISTS (SELECT 1 FROM lifetime_memberships m WHERE m.current_owner_user_id = u.id) AS "ownsLifetime",
      EXISTS (SELECT 1 FROM successor_transfers t WHERE t.original_owner_user_id = u.id) AS transferred
    FROM users u WHERE lower(u.username) = ${username}
  ` as LifetimeCandidate[];
  return candidate ? { candidate } : { error: messages.noAccount };
}

export async function grantLifetime(_state: LifetimeGrantState, form: FormData): Promise<LifetimeGrantState> {
  const founder = await requireFounder();
  const messages = lifetimeProvisioningMessages[founder.preferredLanguage];
  if (process.env.MEMBERSHIP_LIFETIME_PROVISIONING_ENABLED !== "true") {
    return { error: messages.notEnabled };
  }
  const id = form.get("id"), username = form.get("username"), membership = form.get("membership");
  if (typeof id !== "string" || !id.trim() || id.length > 200 ||
      typeof username !== "string" || !usernamePattern.test(username) ||
      typeof membership !== "string" || !membershipPlans.some((plan) => plan.id === membership) ||
      form.get("confirm") !== "on") {
    return { error: messages.confirmRequired };
  }
  let result;
  try {
    result = await provisionLegacyForever(id, username, membership);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P0001" &&
        "message" in error && typeof error.message === "string") {
      if (error.message.includes("requires explicit review") || error.message.includes("ownership is inconsistent")) {
        return { error: messages.manualReview };
      }
    }
    throw error;
  }
  if (result === "review_changed" || result === "account_missing") {
    return { error: messages.changed };
  }
  if (result === "already_active") return { success: messages.alreadyActive };
  for (const path of ["/admin-dashboard/lifetime", "/my-profile", "/my-profile/membership", "/my-profile/successor", "/dashboard"]) {
    revalidatePath(path);
  }
  return { success: messages.granted };
}
