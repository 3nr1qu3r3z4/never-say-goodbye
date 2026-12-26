"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";

export type TreeRelationshipState = { error?: string; success?: string };

function person(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return null;
  const separator = value.indexOf(":");
  const kind = value.slice(0, separator);
  const id = value.slice(separator + 1);
  return separator > 0 && id && ["member", "placeholder", "future"].includes(kind) ? { kind, id } : null;
}

export async function addTreeRelationship(
  _previous: TreeRelationshipState,
  formData: FormData,
): Promise<TreeRelationshipState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to manage family relationships." };
  const treeId = formData.get("treeId");
  const subject = person(formData.get("person"));
  const reference = person(formData.get("relatedTo"));
  const relation = formData.get("relation");
  if (typeof treeId !== "string" || !treeId || !subject || !reference ||
      typeof relation !== "string" || !["parent", "child", "partner", "sibling"].includes(relation)) {
    return { error: "Choose two family members and a relationship." };
  }
  const from = relation === "child" ? reference : subject;
  const to = relation === "child" ? subject : reference;
  const kind = relation === "child" ? "parent" : relation;
  const sql = getSql();
  try {
    const rows = await sql`
      INSERT INTO legacy_tree_relationships (id, tree_id, from_kind, from_id, kind, to_kind, to_id)
      SELECT ${randomUUID()}, ${treeId}, ${from.kind}, ${from.id}, ${kind}, ${to.kind}, ${to.id}
      WHERE EXISTS (
        SELECT 1 FROM legacy_tree_members
        WHERE tree_id = ${treeId} AND user_id = ${user.id} AND role IN ('owner', 'admin')
      )
      RETURNING id
    `;
    if (!rows.length) return { error: "Only a tree owner or admin can manage these relationships." };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error) {
      if (error.code === "23505") return { error: "This relationship already exists." };
      if (error.code === "23503") return { error: "Choose people who belong to this tree." };
      if (error.code === "23514") return { error: "This relationship is invalid or would create circular ancestry." };
    }
    throw error;
  }
  revalidatePath("/legacy-tree");
  return { success: "Family relationship added." };
}

export async function removeTreeRelationship(
  _previous: TreeRelationshipState,
  formData: FormData,
): Promise<TreeRelationshipState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to manage family relationships." };
  const treeId = formData.get("treeId");
  const relationshipId = formData.get("relationshipId");
  if (typeof treeId !== "string" || !treeId || typeof relationshipId !== "string" || !relationshipId) {
    return { error: "Choose a relationship to remove." };
  }
  const sql = getSql();
  const rows = await sql`
    DELETE FROM legacy_tree_relationships AS r
    WHERE r.id = ${relationshipId} AND r.tree_id = ${treeId}
      AND EXISTS (
        SELECT 1 FROM legacy_tree_members
        WHERE tree_id = ${treeId} AND user_id = ${user.id} AND role IN ('owner', 'admin')
      )
    RETURNING r.id
  `;
  if (!rows.length) return { error: "This relationship is unavailable or you do not have permission to remove it." };
  revalidatePath("/legacy-tree");
  return { success: "Family relationship removed." };
}

export async function updateLegacyTreeConnection(
  _previous: TreeRelationshipState,
  formData: FormData,
): Promise<TreeRelationshipState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to manage family relationships." };
  const treeId = formData.get("treeId");
  const subject = person(formData.get("person"));
  const reference = person(formData.get("relatedTo"));
  const relationship = formData.get("relationship");
  if (typeof treeId !== "string" || !treeId || !subject || !reference ||
      typeof relationship !== "string" || !relationship.trim() || relationship.trim().length > 80 ||
      (subject.kind === reference.kind && subject.id === reference.id)) {
    return { error: "Choose two family members and a relationship." };
  }
  const sql = getSql();
  const [tree] = await sql`
    SELECT t.owner_user_id AS "ownerId", t.positioning_anchor_user_id AS "anchorUserId",
           t.positioning_anchor_placeholder_id AS "anchorPlaceholderId"
    FROM legacy_trees t JOIN legacy_tree_members member ON member.tree_id = t.id
    WHERE t.id = ${treeId} AND member.user_id = ${user.id} AND member.role IN ('owner', 'admin')
  ` as { ownerId: string; anchorUserId: string | null; anchorPlaceholderId: string | null }[];
  if (!tree) return { error: "Only a tree owner or admin can manage these relationships." };
  const anchorKind = tree.anchorPlaceholderId ? "placeholder" : "member";
  const anchorId = tree.anchorPlaceholderId ?? tree.anchorUserId ?? tree.ownerId;
  if (subject.kind === "member" && subject.id === tree.ownerId && anchorKind === "member" && anchorId === tree.ownerId) {
    return { error: "Add a connection to the tree owner instead." };
  }
  const anchorReference = reference.kind === anchorKind && reference.id === anchorId;
  const referenceType = anchorReference ? null : reference.kind;
  const referenceId = anchorReference ? null : reference.id;
  const label = relationship.trim();
  try {
    let rows: { id: string }[];
    if (subject.kind === "member") {
      rows = await sql`
        UPDATE legacy_tree_members SET relationship = ${label}, line_partner_type = ${referenceType}, line_partner_id = ${referenceId}
        WHERE tree_id = ${treeId} AND user_id = ${subject.id}
          AND EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = ${treeId} AND user_id = ${user.id} AND role IN ('owner', 'admin'))
          AND legacy_tree_person_selectable(${treeId}, ${reference.kind}, ${reference.id})
        RETURNING user_id AS id
      ` as { id: string }[];
    } else if (subject.kind === "placeholder") {
      rows = await sql`
        UPDATE family_placeholders SET relationship = ${label}, line_partner_type = ${referenceType},
          line_partner_id = ${referenceId}, updated_at = ${new Date().toISOString()}
        WHERE legacy_tree_id = ${treeId} AND id = ${subject.id} AND NOT anonymized_tree_member
          AND EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = ${treeId} AND user_id = ${user.id} AND role IN ('owner', 'admin'))
          AND legacy_tree_person_selectable(${treeId}, 'placeholder', ${subject.id})
          AND legacy_tree_person_selectable(${treeId}, ${reference.kind}, ${reference.id})
        RETURNING id
      ` as { id: string }[];
    } else {
      rows = await sql`
        UPDATE future_moment_makers SET relationship = ${label}, line_partner_type = ${referenceType},
          line_partner_id = ${referenceId}, updated_at = ${new Date().toISOString()}
        WHERE legacy_tree_id = ${treeId} AND id = ${subject.id}
          AND EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = ${treeId} AND user_id = ${user.id} AND role IN ('owner', 'admin'))
          AND legacy_tree_person_selectable(${treeId}, 'future', ${subject.id})
          AND legacy_tree_person_selectable(${treeId}, ${reference.kind}, ${reference.id})
        RETURNING id
      ` as { id: string }[];
    }
    if (!rows.length) return { error: "Choose people who belong to this tree." };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error) {
      if (error.code === "23505") return { error: "This relationship already exists." };
      if (error.code === "23503") return { error: "Choose people who belong to this tree." };
      if (error.code === "23514") return { error: "This relationship is invalid or would create circular ancestry." };
    }
    throw error;
  }
  revalidatePath("/legacy-tree");
  revalidatePath("/honored-lives");
  return { success: "Family relationship updated." };
}
