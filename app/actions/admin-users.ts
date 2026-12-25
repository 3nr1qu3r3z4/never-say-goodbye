"use server";

import { revalidatePath } from "next/cache";
import { requireFounder, isFounder } from "@/lib/admin";
import { getSql } from "@/lib/db";
import { processAccountDeletions } from "@/lib/account-deletion-worker";

export type AdminUserActionState = { error?: string; success?: string };

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function confirm(formData: FormData) {
  return formData.get("confirm") === "on";
}

export async function adminUserAction(
  _state: AdminUserActionState,
  formData: FormData,
): Promise<AdminUserActionState> {
  const actor = await requireFounder();
  const id = text(formData, "id");
  const action = text(formData, "action");
  const reason = text(formData, "reason");
  if (!id || !action || !confirm(formData)) return { error: "Confirm the account and action." };
  if (!["suspend", "reinstate", "ban", "unban", "warn", "delete", "membership", "allowance"].includes(action)) {
    return { error: "Choose a valid administrative action." };
  }

  const sql = getSql();
  const [target] = await sql`
    SELECT id, username, membership, account_status AS "accountStatus"
    FROM users WHERE id = ${id}
  ` as { id: string; username: string; membership: string; accountStatus: string }[];
  if (!target) return { error: "The account is no longer available." };
  if (isFounder({ id: target.id }) && action !== "reinstate") {
    return { error: "The founder account cannot be suspended, banned, or deleted." };
  }

  const now = new Date().toISOString();
  if (action === "suspend" || action === "ban") {
    if (!reason) return { error: "A reason is required." };
    const expires = action === "suspend" && text(formData, "expiresAt")
      ? text(formData, "expiresAt")
      : null;
    await sql.transaction([
      sql`UPDATE users SET account_status = 'frozen', updated_at = ${now} WHERE id = ${id}`,
      sql`
        INSERT INTO admin_account_restrictions (user_id, state, reason, expires_at, updated_by_user_id, updated_at)
        VALUES (${id}, ${action === "suspend" ? "suspended" : "banned"}, ${reason},
          ${expires ? new Date(expires).toISOString() : null}, ${actor.id}, ${now})
        ON CONFLICT (user_id) DO UPDATE SET
          state = EXCLUDED.state, reason = EXCLUDED.reason, expires_at = EXCLUDED.expires_at,
          updated_by_user_id = EXCLUDED.updated_by_user_id, updated_at = EXCLUDED.updated_at
      `,
      sql`DELETE FROM sessions WHERE user_id = ${id}`,
      sql`
        INSERT INTO admin_account_actions (target_user_id, actor_user_id, action, reason, details)
        VALUES (${id}, ${actor.id}, ${action}, ${reason}, '{}'::jsonb)
      `,
    ]);
  } else if (action === "reinstate" || action === "unban") {
    await sql.transaction([
      sql`UPDATE users SET account_status = 'active', updated_at = ${now} WHERE id = ${id}`,
      sql`DELETE FROM admin_account_restrictions WHERE user_id = ${id}`,
      sql`DELETE FROM sessions WHERE user_id = ${id}`,
      sql`
        INSERT INTO admin_account_actions (target_user_id, actor_user_id, action, reason)
        VALUES (${id}, ${actor.id}, ${action === "reinstate" ? "reinstate" : "unban"}, ${reason || null})
      `,
    ]);
  } else if (action === "warn") {
    if (!reason) return { error: "The warning message is required." };
    await sql`
      INSERT INTO admin_account_warnings (target_user_id, issued_by_user_id, message, notify_member)
      VALUES (${id}, ${actor.id}, ${reason}, ${text(formData, "notify") === "on"})
    `;
    await sql`
      INSERT INTO admin_account_actions (target_user_id, actor_user_id, action, reason)
      VALUES (${id}, ${actor.id}, 'warn', ${reason})
    `;
  } else if (action === "membership") {
    const membership = text(formData, "membership");
    if (!["free", "legacy-plus", "family-legacy", "legacy-forever", "tier-2", "tier-3"].includes(membership)) {
      return { error: "Choose a valid membership." };
    }
    await sql.transaction([
      sql`
        INSERT INTO membership_history (user_id, previous_membership, new_membership, actor_user_id, reason)
        VALUES (${id}, ${target.membership}, ${membership}, ${actor.id}, ${reason || null})
      `,
      sql`UPDATE users SET membership = ${membership}, updated_at = ${now} WHERE id = ${id}`,
      sql`
        INSERT INTO admin_account_actions (target_user_id, actor_user_id, action, reason, details)
        VALUES (${id}, ${actor.id}, 'membership_change', ${reason || null},
          jsonb_build_object('previousMembership', ${target.membership}, 'membership', ${membership}))
      `,
    ]);
    if (membership === "legacy-forever") {
      await sql`
        INSERT INTO lifetime_memberships (current_owner_user_id)
        VALUES (${id})
        ON CONFLICT DO NOTHING
      `;
    }
  } else if (action === "allowance") {
    const values = ["photos", "stories", "audioMoments", "videos", "cannotOpenUntil", "futureMomentMakers"];
    const numbers: Record<string, number | null> = {};
    for (const key of values) {
      const raw = text(formData, key);
      numbers[key] = raw ? Number(raw) : null;
      if (numbers[key] !== null && (!Number.isInteger(numbers[key]) || (numbers[key] as number) < 0)) {
        return { error: "Promotional allowances must be non-negative whole numbers or blank." };
      }
    }
    await sql`
      INSERT INTO membership_allowances
        (user_id, photos, stories, audio_moments, videos, cannot_open_until, future_moment_makers, updated_by_user_id)
      VALUES (${id}, ${numbers.photos}, ${numbers.stories}, ${numbers.audioMoments}, ${numbers.videos},
        ${numbers.cannotOpenUntil}, ${numbers.futureMomentMakers}, ${actor.id})
      ON CONFLICT (user_id) DO UPDATE SET
        photos = EXCLUDED.photos, stories = EXCLUDED.stories, audio_moments = EXCLUDED.audio_moments,
        videos = EXCLUDED.videos, cannot_open_until = EXCLUDED.cannot_open_until,
        future_moment_makers = EXCLUDED.future_moment_makers,
        updated_by_user_id = EXCLUDED.updated_by_user_id, updated_at = clock_timestamp()
    `;
  } else if (action === "delete") {
    const [existing] = await sql`
      SELECT id FROM account_deletion_requests WHERE user_id = ${id} LIMIT 1
    ` as { id: string }[];
    let requestId = existing?.id;
    if (!requestId) {
      const [request] = await sql`
        INSERT INTO account_deletion_requests (user_id)
        VALUES (${id})
        RETURNING id
      ` as { id: string }[];
      requestId = request?.id;
      if (!requestId) return { error: "The deletion request could not be created." };
      await sql`
        UPDATE users SET account_status = 'inactive', discoverability = 'private',
          featured = FALSE, updated_at = ${now}
        WHERE id = ${id} AND account_status = 'active'
      `;
      await sql`DELETE FROM sessions WHERE user_id = ${id}`;
      await sql`SELECT preserve_account_deletion_deliveries(${requestId}::uuid)`;
      await sql`SELECT prepare_account_deletion_cleanup(${requestId}::uuid)`;
    }
    await sql`
      INSERT INTO admin_account_actions (target_user_id, actor_user_id, action, reason, details)
      VALUES (${id}, ${actor.id}, 'delete', ${reason || "Founder account deletion"},
        jsonb_build_object('accountId', ${id}, 'username', ${target.username}))
    `;
    await processAccountDeletions(requestId);
  }

  revalidatePath("/admin-dashboard");
  revalidatePath("/admin-dashboard/users");
  revalidatePath("/my-profile");
  return { success: "The administrative action was completed and recorded." };
}
