"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { getGuestLanguage } from "@/lib/request-language";
import { honoredLifeGrantMessages } from "@/lib/locales/honored-life-grants";

export type HonoredLifeGrantState = { error?: string; success?: string };

export async function grantHonoredLifeRights(_state: HonoredLifeGrantState, form: FormData): Promise<HonoredLifeGrantState> {
  const user = await getCurrentUser();
  const text = honoredLifeGrantMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user) return { error: text.signIn };
  const life = form.get("lifeId");
  const username = form.get("username");
  const permission = form.get("permission");
  if (typeof life !== "string" || !life || life.length > 200 ||
      typeof username !== "string" || !username.trim() || username.length > 200 ||
      (permission !== "view" && permission !== "edit_content") || form.get("confirm") !== "on") {
    return { error: text.invalid };
  }
  const sql = getSql();
  const [row] = await sql`
    SELECT grant_honored_life_access(${life}, ${user.id}, ${username.trim()}, ${permission}) AS granted
  ` as { granted: boolean }[];
  if (!row?.granted) return { error: text.unavailable };
  revalidatePath("/honored-lives");
  revalidatePath(`/honored-lives/${encodeURIComponent(life)}`);
  return { success: text.saved };
}

export async function revokeHonoredLifeRights(_state: HonoredLifeGrantState, form: FormData): Promise<HonoredLifeGrantState> {
  const user = await getCurrentUser();
  const text = honoredLifeGrantMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user) return { error: text.signIn };
  const id = form.get("grantId");
  const life = form.get("lifeId");
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
      typeof life !== "string" || !life || life.length > 200 || form.get("confirm") !== "on") {
    return { error: text.invalid };
  }
  const sql = getSql();
  const [row] = await sql`SELECT revoke_honored_life_access(${id}::uuid, ${user.id}, ${life}) AS revoked` as { revoked: boolean }[];
  if (!row?.revoked) return { error: text.unavailable };
  revalidatePath("/honored-lives");
  revalidatePath(`/honored-lives/${encodeURIComponent(life)}`);
  return { success: text.revoked };
}
