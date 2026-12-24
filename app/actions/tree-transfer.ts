"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { getGuestLanguage } from "@/lib/request-language";
import { treeTransferMessages } from "@/lib/locales/tree-transfer";

export type TreeTransferState = { error?: string; success?: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refresh() {
  for (const path of ["/legacy-tree", "/family-calendar", "/family-feed", "/dashboard", "/create-moment", "/my-profile/membership"]) {
    revalidatePath(path);
  }
}

export async function proposeTreeTransfer(_state: TreeTransferState, form: FormData): Promise<TreeTransferState> {
  const user = await getCurrentUser();
  const text = treeTransferMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user) return { error: text.signIn };
  const tree = form.get("treeId");
  const recipient = form.get("recipientId");
  if (typeof tree !== "string" || !tree || tree.length > 200 ||
      typeof recipient !== "string" || !recipient || recipient.length > 200 || form.get("confirm") !== "on") {
    return { error: text.invalid };
  }
  const sql = getSql();
  const [result] = await sql`SELECT propose_legacy_tree_transfer(${tree}, ${user.id}, ${recipient}) AS id` as { id: string | null }[];
  if (!result?.id) return { error: text.unavailable };
  refresh();
  return { success: text.offered };
}

export async function acceptTreeTransfer(_state: TreeTransferState, form: FormData): Promise<TreeTransferState> {
  const user = await getCurrentUser();
  const text = treeTransferMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user) return { error: text.signIn };
  const id = form.get("transferId");
  if (typeof id !== "string" || !uuid.test(id) || form.get("confirm") !== "on") return { error: text.invalid };
  const sql = getSql();
  const [result] = await sql`SELECT accept_legacy_tree_transfer(${id}::uuid, ${user.id}) AS accepted` as { accepted: boolean }[];
  if (!result?.accepted) return { error: text.unavailable };
  refresh();
  return { success: text.accepted };
}

export async function cancelTreeTransfer(_state: TreeTransferState, form: FormData): Promise<TreeTransferState> {
  const user = await getCurrentUser();
  const text = treeTransferMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user) return { error: text.signIn };
  const id = form.get("transferId");
  if (typeof id !== "string" || !uuid.test(id) || form.get("confirm") !== "on") return { error: text.invalid };
  const sql = getSql();
  const [result] = await sql`SELECT cancel_legacy_tree_transfer(${id}::uuid, ${user.id}) AS cancelled` as { cancelled: boolean }[];
  if (!result?.cancelled) return { error: text.unavailable };
  refresh();
  return { success: text.cancelled };
}
