"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { getAccessibleMoment } from "@/lib/moment-access";
import { getEditableFutureMoment } from "@/lib/future-moment-edit";
import { membershipQuotaError, membershipQuotaPolicies } from "@/lib/membership-quota";
import { sharedMomentMessages } from "@/lib/locales/shared-moments";
import { getGuestLanguage } from "@/lib/request-language";
import { momentEditMessages } from "@/lib/locales/moment-edit";
import { membershipQuotaEnforcementEnabled } from "@/lib/entitlements";

export type SharedMomentEditState = { error?: string; success?: string; version?: string };

export async function saveFutureMoment(
  state: SharedMomentEditState,
  form: FormData,
): Promise<SharedMomentEditState> {
  const error = (message: string): SharedMomentEditState => ({ error: message, version: state.version });
  const user = await getCurrentUser();
  const messages = momentEditMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user) return error(messages.signIn);
  const id = form.get("id");
  const version = form.get("version");
  const rawTitle = form.get("title");
  const rawStory = form.get("story");
  const rawTags = form.get("tags");
  if (typeof id !== "string" || !id.trim() || typeof version !== "string" || !version ||
      typeof rawTitle !== "string" || typeof rawStory !== "string" || typeof rawTags !== "string" ||
      !rawTitle.trim() || rawTitle.length > 200 || rawStory.length > 50_000 || rawTags.length > 2_000) {
    return error(messages.invalid);
  }
  const title = rawTitle.trim();
  const story = rawStory.trim();
  const tags = rawTags.trim();
  const moment = await getEditableFutureMoment(user.id, id);
  if (!moment) return error(messages.unavailable);
  if (moment.updatedAt !== version) return error(messages.conflict);
  if (!story && !moment.hasMessage && !moment.hasPhoto && !moment.hasAudio && !moment.hasVideo) {
    return error(messages.contentRequired);
  }

  const sql = getSql();
  let updated: { updatedAt: string }[];
  try {
    const save = sql`
      WITH eligible AS MATERIALIZED (
        SELECT f.id FROM future_moment_makers f
        JOIN moments m ON m.future_moment_maker_id = f.id
        WHERE m.id = ${id} AND m.user_id = ${user.id} AND m.kind = 'future-moment-maker'
          AND m.archived_at IS NULL AND f.owner_user_id = ${user.id}
          AND f.status = 'awaiting-claim' AND f.archived_at IS NULL
        FOR UPDATE OF f
      ), stamp AS (SELECT clock_timestamp() AS value)
      UPDATE moments AS m SET
        title = ${title}, story = ${story}, tags = ${tags},
        updated_at = to_char(
          (CASE WHEN to_char(stamp.value AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') = m.updated_at
            THEN stamp.value + interval '1 microsecond' ELSE stamp.value END) AT TIME ZONE 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
      FROM eligible, stamp
      WHERE m.id = ${id} AND m.user_id = ${user.id} AND m.kind = 'future-moment-maker'
        AND m.future_moment_maker_id = eligible.id AND m.archived_at IS NULL AND m.updated_at = ${version}
      RETURNING m.updated_at AS "updatedAt"
    `;
    if (membershipQuotaEnforcementEnabled()) {
      const [, rows] = await sql.transaction([
        sql`SELECT enforce_membership_quota(${user.id}, ${membershipQuotaPolicies()}::jsonb,
          'edit', ${id}, ${null}, ${story}, 'keep', 'keep', 'keep')`,
        save,
      ]);
      updated = rows as { updatedAt: string }[];
    } else {
      updated = await save as { updatedAt: string }[];
    }
  } catch (cause) {
    const quotaError = membershipQuotaError(cause, user.preferredLanguage);
    if (quotaError) return error(quotaError);
    throw cause;
  }
  if (!updated.length) return error(messages.changed);

  revalidatePath("/future-moment-maker/[id]", "page");
  revalidatePath("/future-moment-maker/[id]/edit/[momentId]", "page");
  return { success: messages.saved, version: updated[0].updatedAt };
}

export async function saveSharedMoment(
  state: SharedMomentEditState,
  form: FormData,
): Promise<SharedMomentEditState> {
  const error = (message: string): SharedMomentEditState => ({ error: message, version: state.version });
  const user = await getCurrentUser();
  const messages = momentEditMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user) return error(messages.signIn);

  const id = form.get("id");
  const version = form.get("version");
  const rawTitle = form.get("title");
  const rawStory = form.get("story");
  const rawTags = form.get("tags");
  if (typeof id !== "string" || !id.trim() || typeof version !== "string" || !version ||
      typeof rawTitle !== "string" || typeof rawStory !== "string" || typeof rawTags !== "string" ||
      !rawTitle.trim() || rawTitle.length > 200 || rawStory.length > 50_000 || rawTags.length > 2_000) {
    return error(messages.invalid);
  }
  const title = rawTitle.trim();
  const story = rawStory.trim();
  const tags = rawTags.trim();
  const moment = await getAccessibleMoment(user.id, id, false);
  if (!moment?.isAuthor) return error(messages.unavailable);
  if (moment.updatedAt !== version) return error(messages.conflict);
  if (!story && !moment.hasMessage && !moment.hasPhoto && !moment.hasAudio && !moment.hasVideo) {
    return error(messages.contentRequired);
  }

  const sql = getSql();
  let updated: { updatedAt: string }[];
  try {
    const save = sql`
      WITH stamp AS (SELECT clock_timestamp() AS value)
      UPDATE moments AS m SET
        title = ${title}, story = ${story}, tags = ${tags},
        updated_at = to_char(
          (CASE WHEN to_char(stamp.value AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') = m.updated_at
            THEN stamp.value + interval '1 microsecond' ELSE stamp.value END) AT TIME ZONE 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
      FROM stamp
      WHERE m.id = ${id} AND m.user_id = ${user.id} AND m.kind = 'shared'
        AND m.archived_at IS NULL AND m.access_code_hash IS NULL AND m.updated_at = ${version}
      RETURNING m.updated_at AS "updatedAt"
    `;
    if (membershipQuotaEnforcementEnabled()) {
      const [, rows] = await sql.transaction([
        sql`SELECT enforce_membership_quota(${user.id}, ${membershipQuotaPolicies()}::jsonb,
          'edit', ${id}, ${null}, ${story}, 'keep', 'keep', 'keep')`,
        save,
      ]);
      updated = rows as { updatedAt: string }[];
    } else {
      updated = await save as { updatedAt: string }[];
    }
  } catch (cause) {
    const quotaError = membershipQuotaError(cause, user.preferredLanguage);
    if (quotaError) return error(quotaError);
    throw cause;
  }
  if (!updated.length) return error(messages.changed);

  for (const path of ["/moments", "/moments-for-us", "/dashboard", "/legacy-tree",
    "/my-profile/preview", "/search"]) revalidatePath(path);
  revalidatePath("/moments/[id]", "page");
  revalidatePath("/moment-maker/[id]", "page");
  return { success: messages.saved, version: updated[0].updatedAt };
}

export async function deleteSharedMoment(momentId: string) {
  const user = await getCurrentUser();
  const messages = sharedMomentMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user) return { error: messages.signInDelete };
  if (typeof momentId !== "string" || !momentId.trim()) {
    return { error: messages.notFound };
  }

  const sql = getSql();
  const deleted = await sql`
    DELETE FROM moments
    WHERE id = ${momentId} AND user_id = ${user.id} AND kind = 'shared' AND archived_at IS NULL
    RETURNING id
  `;
  if (!deleted.length) return { error: messages.unavailableDelete };

  revalidatePath("/moments");
  revalidatePath("/moments/[id]", "page");
  revalidatePath("/moment-maker/[id]", "page");
  revalidatePath("/my-profile/preview");
  revalidatePath("/dashboard");
  revalidatePath("/legacy-tree");
  return { success: true };
}
