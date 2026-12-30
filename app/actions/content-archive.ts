"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { membershipQuotaError, membershipQuotaPolicies } from "@/lib/membership-quota";
import { contentManagementMessages } from "@/lib/locales/content-management";
import { getGuestLanguage } from "@/lib/request-language";
import { membershipQuotaEnforcementEnabled } from "@/lib/entitlements";

export type ArchiveState = { error?: string; success?: string };

export async function changeArchiveState(_state: ArchiveState, form: FormData): Promise<ArchiveState> {
  const user = await getCurrentUser();
  const messages = contentManagementMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user) return { error: messages.signInManage };
  const id = form.get("id");
  const kind = form.get("kind");
  const operation = form.get("operation");
  if (typeof id !== "string" || !id.trim() ||
      (kind !== "moment" && kind !== "future") ||
      (operation !== "archive" && operation !== "restore")) {
    return { error: messages.invalidItem };
  }

  const sql = getSql();
  let rows: unknown[];
  if (operation === "restore" && membershipQuotaEnforcementEnabled()) {
    try {
      const [, restored] = await sql.transaction([
        kind === "moment"
          ? sql`SELECT enforce_membership_quota(${user.id}, ${membershipQuotaPolicies()}::jsonb,
              'restore', ${id}, ${null}, ${null}, ${null}, ${null}, ${null})`
          : sql`SELECT enforce_future_moment_maker_quota(${user.id}, ${membershipQuotaPolicies()}::jsonb, 'restore', ${id})`,
        kind === "moment"
          ? sql`UPDATE moments SET archived_at = NULL
              WHERE id = ${id} AND user_id = ${user.id} AND archived_at IS NOT NULL RETURNING id`
          : sql`UPDATE future_moment_makers
              SET archived_at = NULL, status = CASE WHEN status = 'archived' THEN 'awaiting-claim' ELSE status END
              WHERE id = ${id} AND owner_user_id = ${user.id}
                AND (archived_at IS NOT NULL OR status = 'archived') RETURNING id`,
      ]);
      rows = restored;
    } catch (error) {
      const quotaError = membershipQuotaError(error, user.preferredLanguage);
      if (quotaError) return { error: quotaError };
      throw error;
    }
  } else {
    rows = kind === "moment"
    ? operation === "archive"
      ? await sql`UPDATE moments SET archived_at = CURRENT_TIMESTAMP
          WHERE id = ${id} AND user_id = ${user.id} AND archived_at IS NULL RETURNING id`
      : await sql`UPDATE moments SET archived_at = NULL
          WHERE id = ${id} AND user_id = ${user.id} AND archived_at IS NOT NULL RETURNING id`
    : operation === "archive"
      ? await sql`UPDATE future_moment_makers SET archived_at = CURRENT_TIMESTAMP
          WHERE id = ${id} AND owner_user_id = ${user.id}
            AND archived_at IS NULL AND status <> 'archived' RETURNING id`
      : await sql`UPDATE future_moment_makers
          SET archived_at = NULL, status = CASE WHEN status = 'archived' THEN 'awaiting-claim' ELSE status END
          WHERE id = ${id} AND owner_user_id = ${user.id}
            AND (archived_at IS NOT NULL OR status = 'archived') RETURNING id`;
  }
  if (!rows.length) return { error: messages.unavailableItem };

  for (const path of ["/my-profile/membership", "/my-profile/membership/content", "/dashboard",
    "/moments", "/connected-lives", "/legacy-tree", "/family-calendar", "/my-profile/preview", "/search"]) {
    revalidatePath(path);
  }
  revalidatePath("/moments/[id]", "page");
  revalidatePath("/moment-maker/[id]", "page");
  revalidatePath("/future-moment-maker/[id]", "page");
  revalidatePath("/cannot-open-until");
  revalidatePath("/cannot-open-until/[id]", "page");
  revalidatePath("/cannot-open-until/inbox");
  revalidatePath("/cannot-open-until/inbox/[id]", "page");
  return { success: operation === "archive" ? messages.archivedSuccess : messages.restoredSuccess };
}
