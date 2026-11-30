"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { getMomentsForUs } from "@/lib/moment-access";
import { momentsForUsEnabled } from "@/lib/moments-for-us-enabled";
import { getHonoredMemoriesForUs } from "@/lib/moments-for-us";

export async function muteMomentAuthor(momentId: string, duration: string, source: "moment" | "honored-life" = "moment") {
  const user = await getCurrentUser();
  if (!user || !momentsForUsEnabled()) return { error: "This action is unavailable." };
  if (typeof momentId !== "string" || !["day", "week", "indefinite"].includes(duration) ||
      !["moment", "honored-life"].includes(source)) {
    return { error: "Choose a valid mute duration." };
  }
  const [memory] = source === "moment"
    ? await getMomentsForUs(user.id, momentId)
    : await getHonoredMemoriesForUs(user.id, momentId);
  if (!memory?.authorId || memory.authorId === user.id) return { error: "This memory is no longer available." };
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
  if (!user || !momentsForUsEnabled()) return { error: "This action is unavailable." };
  if (typeof authorId !== "string" || !authorId) return { error: "Choose a valid person." };
  const sql = getSql();
  const removed = await sql`DELETE FROM moments_for_us_mutes
    WHERE viewer_user_id = ${user.id} AND author_user_id = ${authorId} RETURNING author_user_id`;
  if (!removed.length) return { error: "This person is no longer muted." };
  revalidatePath("/moments-for-us");
  return { success: true };
}
