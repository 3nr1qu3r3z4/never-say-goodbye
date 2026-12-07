"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { getMomentsForUs } from "@/lib/moment-access";
import { momentsForUsEnabled } from "@/lib/moments-for-us-enabled";
import { getHonoredMemoriesForUs } from "@/lib/moments-for-us";
import { getGuestLanguage } from "@/lib/request-language";
import { scrapbookMessages } from "@/lib/locales/scrapbook";

export async function muteMomentAuthor(momentId: string, duration: string, source: "moment" | "honored-life" = "moment") {
  const user = await getCurrentUser();
  const messages = scrapbookMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user || !momentsForUsEnabled()) return { error: messages.actionUnavailable };
  if (typeof momentId !== "string" || !["day", "week", "indefinite"].includes(duration) ||
      !["moment", "honored-life"].includes(source)) {
    return { error: messages.invalidDuration };
  }
  const [memory] = source === "moment"
    ? await getMomentsForUs(user.id, momentId)
    : await getHonoredMemoriesForUs(user.id, momentId);
  if (!memory?.authorId || memory.authorId === user.id) return { error: messages.memoryUnavailable };
  const expiresAt = duration === "indefinite" ? null
    : new Date(Date.now() + (duration === "day" ? 1 : 7) * 86400000).toISOString();
  const sql = getSql();
  await sql`INSERT INTO moments_for_us_mutes (viewer_user_id, author_user_id, expires_at)
    VALUES (${user.id}, ${memory.authorId}, ${expiresAt})
    ON CONFLICT (viewer_user_id, author_user_id) DO UPDATE SET expires_at = EXCLUDED.expires_at`;
  revalidatePath("/moments-for-us");
  return { success: true };
}

export async function unmuteMomentAuthor(authorId: string) {
  const user = await getCurrentUser();
  const messages = scrapbookMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user || !momentsForUsEnabled()) return { error: messages.actionUnavailable };
  if (typeof authorId !== "string" || !authorId) return { error: messages.invalidPerson };
  const sql = getSql();
  const removed = await sql`DELETE FROM moments_for_us_mutes
    WHERE viewer_user_id = ${user.id} AND author_user_id = ${authorId} RETURNING author_user_id`;
  if (!removed.length) return { error: messages.notMuted };
  revalidatePath("/moments-for-us");
  return { success: true };
}
