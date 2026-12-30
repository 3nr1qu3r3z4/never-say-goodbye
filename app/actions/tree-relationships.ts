"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { isTreeIdentityConflict } from "@/lib/tree-identity-errors";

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

export async function removeTreeMemberFromTree(
  _previous: TreeRelationshipState,
  formData: FormData,
): Promise<TreeRelationshipState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to manage family-tree members." };

  const treeId = formData.get("treeId");
  const selected = person(formData.get("person"));
  if (
    typeof treeId !== "string" ||
    !treeId ||
    treeId.length > 200 ||
    !selected ||
    selected.kind !== "member" ||
    selected.id.length > 200
  ) {
    return { error: "Choose a valid family member to remove." };
  }

  const sql = getSql();
  const now = new Date().toISOString();
  const [result] = await sql`
    WITH authorized AS MATERIALIZED (
      SELECT tree.id AS tree_id, target.user_id AS target_user_id,
             (tree.positioning_anchor_user_id = target.user_id) AS was_anchor
      FROM legacy_trees AS tree
      JOIN legacy_tree_members AS actor ON actor.tree_id = tree.id
        AND actor.user_id = ${user.id} AND actor.role IN ('owner', 'admin')
      JOIN legacy_tree_members AS target ON target.tree_id = tree.id
        AND target.user_id = ${selected.id}
      WHERE tree.id = ${treeId}
        AND target.user_id <> tree.owner_user_id
      FOR UPDATE OF tree, actor, target
    ),
    reset_anchor AS (
      UPDATE legacy_trees AS tree
      SET positioning_anchor_user_id = tree.owner_user_id,
          positioning_anchor_placeholder_id = NULL
      FROM authorized
      WHERE tree.id = authorized.tree_id
        AND tree.positioning_anchor_user_id = authorized.target_user_id
      RETURNING tree.id
    ),
    clear_member_references AS (
      UPDATE legacy_tree_members AS related
      SET line_partner_type = NULL, line_partner_id = NULL, line_reference_unavailable = TRUE
      FROM authorized
      WHERE related.tree_id = authorized.tree_id
        AND related.user_id <> authorized.target_user_id
        AND ((related.line_partner_type = 'member' AND related.line_partner_id = authorized.target_user_id)
          OR (authorized.was_anchor AND related.line_partner_type IS NULL))
      RETURNING related.user_id
    ),
    clear_placeholder_references AS (
      UPDATE family_placeholders AS related
      SET line_partner_type = NULL, line_partner_id = NULL, line_reference_unavailable = TRUE, updated_at = ${now}
      FROM authorized
      WHERE related.legacy_tree_id = authorized.tree_id
        AND ((related.line_partner_type = 'member' AND related.line_partner_id = authorized.target_user_id)
          OR (authorized.was_anchor AND related.line_partner_type IS NULL))
      RETURNING related.id
    ),
    clear_future_references AS (
      UPDATE future_moment_makers AS related
      SET line_partner_type = NULL, line_partner_id = NULL, line_reference_unavailable = TRUE, updated_at = ${now}
      FROM authorized
      WHERE related.legacy_tree_id = authorized.tree_id
        AND ((related.line_partner_type = 'member' AND related.line_partner_id = authorized.target_user_id)
          OR (authorized.was_anchor AND related.line_partner_type IS NULL))
      RETURNING related.id
    ),
    removed AS (
      DELETE FROM legacy_tree_members AS target
      USING authorized
      WHERE target.tree_id = authorized.tree_id
        AND target.user_id = authorized.target_user_id
      RETURNING target.user_id
    )
    SELECT EXISTS (SELECT 1 FROM removed) AS removed
  ` as { removed: boolean }[];

  if (!result?.removed) {
    return {
      error: "This family member could not be removed from the tree. Check your tree administrator access and that they are not the tree owner.",
    };
  }

  revalidatePath("/legacy-tree");
  revalidatePath("/family-calendar");
  revalidatePath("/connected-lives");
  revalidatePath("/moments");
  revalidatePath("/moments-for-us");
  revalidatePath("/dashboard");
  revalidatePath("/create-moment");
  return {
    success: "Family member removed from this Legacy Tree. Their account and Connected Lives connection remain.",
  };
}

async function changePlaceholderTreeMembership(
  userId: string,
  treeId: string,
  placeholderId: string,
  operation: "detach" | "delete",
) {
  const sql = getSql();
  const requireCreator = operation === "delete";
  const results = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(${treeId}))`,
    sql`
      SELECT target.id, EXISTS (
        SELECT 1 FROM connected_lives_placeholder_replacements r
        WHERE r.placeholder_id = target.id AND r.tree_id = target.legacy_tree_id
          AND r.actor_user_id = ${userId} AND r.active AND r.attached
      ) AS represented
      FROM legacy_trees AS tree
      JOIN legacy_tree_members AS actor ON actor.tree_id = tree.id
        AND actor.user_id = ${userId} AND actor.role = 'owner'
      JOIN family_placeholders AS target ON target.legacy_tree_id = tree.id
        AND target.id = ${placeholderId}
      WHERE tree.id = ${treeId} AND tree.owner_user_id = ${userId}
        AND NOT target.anonymized_tree_member
        AND (${requireCreator} = FALSE OR NOT EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
          WHERE r.placeholder_id = target.id AND r.active))
        AND (${requireCreator} = FALSE OR (target.created_by_user_id = ${userId}
          AND NOT EXISTS (SELECT 1 FROM cannot_open_until_settings WHERE placeholder_recipient_id = target.id)
          AND NOT EXISTS (SELECT 1 FROM cannot_open_until_recipient_bindings WHERE recipient_kind = 'placeholder' AND recipient_id = target.id)
          AND NOT EXISTS (SELECT 1 FROM cannot_open_until_claims WHERE recipient_kind = 'placeholder' AND recipient_id = target.id AND status IN ('open', 'pending', 'approved'))))
      FOR UPDATE OF tree, actor, target
    `,
    sql`
      UPDATE legacy_tree_members AS related
      SET line_partner_type = NULL, line_partner_id = NULL, line_reference_unavailable = TRUE
      WHERE related.tree_id = ${treeId}
        AND EXISTS (
          SELECT 1 FROM legacy_trees AS tree
          JOIN legacy_tree_members AS actor ON actor.tree_id = tree.id
          JOIN family_placeholders AS target ON target.legacy_tree_id = tree.id
          WHERE tree.id = ${treeId} AND tree.owner_user_id = ${userId}
            AND actor.user_id = ${userId} AND actor.role = 'owner'
            AND target.id = ${placeholderId} AND NOT target.anonymized_tree_member
            AND (${requireCreator} = FALSE OR NOT EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
              WHERE r.placeholder_id = target.id AND r.active))
            AND ((related.line_partner_type = 'placeholder' AND related.line_partner_id = target.id)
              OR (related.line_partner_type IS NULL AND tree.positioning_anchor_placeholder_id = target.id))
            AND (${requireCreator} = FALSE OR (target.created_by_user_id = ${userId}
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_settings WHERE placeholder_recipient_id = target.id)
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_recipient_bindings WHERE recipient_kind = 'placeholder' AND recipient_id = target.id)
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_claims WHERE recipient_kind = 'placeholder' AND recipient_id = target.id AND status IN ('open', 'pending', 'approved'))))
        )
    `,
    sql`
      UPDATE family_placeholders AS related
      SET line_partner_type = NULL, line_partner_id = NULL, line_reference_unavailable = TRUE, updated_at = ${new Date().toISOString()}
      WHERE related.legacy_tree_id = ${treeId} AND related.id <> ${placeholderId}
        AND EXISTS (
          SELECT 1 FROM legacy_trees AS tree
          JOIN legacy_tree_members AS actor ON actor.tree_id = tree.id
          JOIN family_placeholders AS target ON target.legacy_tree_id = tree.id
          WHERE tree.id = ${treeId} AND tree.owner_user_id = ${userId}
            AND actor.user_id = ${userId} AND actor.role = 'owner'
            AND target.id = ${placeholderId} AND NOT target.anonymized_tree_member
            AND (${requireCreator} = FALSE OR NOT EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
              WHERE r.placeholder_id = target.id AND r.active))
            AND ((related.line_partner_type = 'placeholder' AND related.line_partner_id = target.id)
              OR (related.line_partner_type IS NULL AND tree.positioning_anchor_placeholder_id = target.id))
            AND (${requireCreator} = FALSE OR (target.created_by_user_id = ${userId}
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_settings WHERE placeholder_recipient_id = target.id)
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_recipient_bindings WHERE recipient_kind = 'placeholder' AND recipient_id = target.id)
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_claims WHERE recipient_kind = 'placeholder' AND recipient_id = target.id AND status IN ('open', 'pending', 'approved'))))
        )
    `,
    sql`
      UPDATE future_moment_makers AS related
      SET line_partner_type = NULL, line_partner_id = NULL, line_reference_unavailable = TRUE, updated_at = ${new Date().toISOString()}
      WHERE related.legacy_tree_id = ${treeId}
        AND EXISTS (
          SELECT 1 FROM legacy_trees AS tree
          JOIN legacy_tree_members AS actor ON actor.tree_id = tree.id
          JOIN family_placeholders AS target ON target.legacy_tree_id = tree.id
          WHERE tree.id = ${treeId} AND tree.owner_user_id = ${userId}
            AND actor.user_id = ${userId} AND actor.role = 'owner'
            AND target.id = ${placeholderId} AND NOT target.anonymized_tree_member
            AND (${requireCreator} = FALSE OR NOT EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
              WHERE r.placeholder_id = target.id AND r.active))
            AND ((related.line_partner_type = 'placeholder' AND related.line_partner_id = target.id)
              OR (related.line_partner_type IS NULL AND tree.positioning_anchor_placeholder_id = target.id))
            AND (${requireCreator} = FALSE OR (target.created_by_user_id = ${userId}
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_settings WHERE placeholder_recipient_id = target.id)
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_recipient_bindings WHERE recipient_kind = 'placeholder' AND recipient_id = target.id)
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_claims WHERE recipient_kind = 'placeholder' AND recipient_id = target.id AND status IN ('open', 'pending', 'approved'))))
        )
    `,
    sql`
      UPDATE legacy_trees AS tree
      SET positioning_anchor_user_id = tree.owner_user_id,
          positioning_anchor_placeholder_id = NULL
      WHERE tree.id = ${treeId} AND tree.owner_user_id = ${userId}
        AND tree.positioning_anchor_placeholder_id = ${placeholderId}
        AND EXISTS (
          SELECT 1 FROM legacy_tree_members AS actor
          JOIN family_placeholders AS target ON target.legacy_tree_id = actor.tree_id
          WHERE actor.tree_id = tree.id AND actor.user_id = ${userId} AND actor.role = 'owner'
            AND target.id = ${placeholderId} AND NOT target.anonymized_tree_member
            AND (${requireCreator} = FALSE OR NOT EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
              WHERE r.placeholder_id = target.id AND r.active))
            AND (${requireCreator} = FALSE OR (target.created_by_user_id = ${userId}
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_settings WHERE placeholder_recipient_id = target.id)
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_recipient_bindings WHERE recipient_kind = 'placeholder' AND recipient_id = target.id)
              AND NOT EXISTS (SELECT 1 FROM cannot_open_until_claims WHERE recipient_kind = 'placeholder' AND recipient_id = target.id AND status IN ('open', 'pending', 'approved'))))
        )
    `,
    operation === "detach"
      ? sql`
          UPDATE family_placeholders AS target
          SET former_tree_id = target.legacy_tree_id, legacy_tree_id = NULL, line_partner_type = NULL, line_partner_id = NULL,
              updated_at = ${new Date().toISOString()}
          WHERE target.id = ${placeholderId} AND target.legacy_tree_id = ${treeId}
            AND EXISTS (
              SELECT 1 FROM legacy_trees AS tree
              JOIN legacy_tree_members AS actor ON actor.tree_id = tree.id
              WHERE tree.id = ${treeId} AND tree.owner_user_id = ${userId}
                AND actor.user_id = ${userId} AND actor.role = 'owner'
                AND NOT target.anonymized_tree_member
            )
          RETURNING target.id
        `
      : sql`
          DELETE FROM family_placeholders AS target
          WHERE target.id = ${placeholderId} AND target.legacy_tree_id = ${treeId}
            AND NOT EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
              WHERE r.placeholder_id = target.id AND r.active)
            AND target.created_by_user_id = ${userId}
            AND NOT EXISTS (SELECT 1 FROM cannot_open_until_settings WHERE placeholder_recipient_id = target.id)
            AND NOT EXISTS (SELECT 1 FROM cannot_open_until_recipient_bindings WHERE recipient_kind = 'placeholder' AND recipient_id = target.id)
            AND NOT EXISTS (SELECT 1 FROM cannot_open_until_claims WHERE recipient_kind = 'placeholder' AND recipient_id = target.id AND status IN ('open', 'pending', 'approved'))
            AND EXISTS (
              SELECT 1 FROM legacy_trees AS tree
              JOIN legacy_tree_members AS actor ON actor.tree_id = tree.id
              WHERE tree.id = ${treeId} AND tree.owner_user_id = ${userId}
                AND actor.user_id = ${userId} AND actor.role = 'owner'
                AND NOT target.anonymized_tree_member
            )
          RETURNING target.id
        `,
  ]);
  const changed = results[results.length - 1] as { id: string }[];
  const [target] = results[1] as { represented: boolean }[];
  return { changed: changed.length > 0, represented: Boolean(target?.represented) };
}

export async function removeFamilyPlaceholderFromTree(
  _previous: TreeRelationshipState,
  formData: FormData,
): Promise<TreeRelationshipState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to manage family-tree members." };

  const treeId = formData.get("treeId");
  const selected = person(formData.get("person"));
  if (
    typeof treeId !== "string" ||
    !treeId ||
    treeId.length > 200 ||
    !selected ||
    selected.kind !== "placeholder" ||
    selected.id.length > 200
  ) {
    return { error: "Choose a valid family placeholder to remove." };
  }

  const removed = await changePlaceholderTreeMembership(user.id, treeId, selected.id, "detach");
  if (!removed.changed) {
    return { error: "This family placeholder could not be removed from the tree. Only the tree owner can remove it." };
  }

  revalidatePath("/legacy-tree");
  revalidatePath("/family-calendar");
  revalidatePath("/honored-lives");
  revalidatePath("/moments-for-us");
  revalidatePath("/dashboard");
  revalidatePath("/create-moment");
  revalidatePath("/cannot-open-until");
  return {
    success: removed.represented
      ? "Person removed from this Legacy Tree. Their family information, Honored Life, milestones, and linked Moments remain saved."
      : "Family Placeholder removed from this Legacy Tree. Its Honored Life, milestones, and linked Moments remain saved.",
  };
}

export async function restoreFamilyPlaceholderToTree(
  _previous: TreeRelationshipState,
  formData: FormData,
): Promise<TreeRelationshipState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to manage family-tree members." };

  const treeId = formData.get("treeId");
  const selected = person(formData.get("person"));
  const reference = person(formData.get("relatedTo"));
  if (typeof treeId !== "string" || !treeId || treeId.length > 200 ||
      !selected || selected.kind !== "placeholder" || selected.id.length > 200 ||
      !reference || reference.id.length > 200) {
    return { error: "Choose a saved placeholder and a person to relate them to." };
  }
  const sql = getSql();
  let result: { restored: boolean } | undefined;
  try {
    [result] = await sql`
    WITH authorized AS MATERIALIZED (
      SELECT tree.id, tree.positioning_anchor_user_id, tree.positioning_anchor_placeholder_id
      FROM legacy_trees tree
      JOIN legacy_tree_members actor ON actor.tree_id = tree.id
        AND actor.user_id = ${user.id} AND actor.role = 'owner'
      JOIN family_placeholders target ON target.former_tree_id = tree.id
        AND target.id = ${selected.id} AND target.legacy_tree_id IS NULL
      WHERE tree.id = ${treeId} AND tree.owner_user_id = ${user.id}
        AND NOT target.anonymized_tree_member
        AND NOT EXISTS (
          SELECT 1 FROM connected_lives_placeholder_replacements r
          JOIN legacy_tree_members existing ON existing.tree_id = r.tree_id AND existing.user_id = r.member_user_id
          WHERE r.placeholder_id = target.id AND r.tree_id = tree.id AND r.active
        )
        AND legacy_tree_person_selectable(tree.id, ${reference.kind}, ${reference.id})
        AND NOT (${reference.kind} = 'placeholder' AND EXISTS (
          SELECT 1 FROM family_placeholders p WHERE p.id = ${reference.id} AND p.anonymized_tree_member
        ))
      FOR UPDATE OF tree, actor, target
    ), restored AS (
      UPDATE family_placeholders target
      SET legacy_tree_id = authorized.id, former_tree_id = NULL,
          line_reference_unavailable = FALSE,
          line_partner_type = CASE
            WHEN (${reference.kind} = 'member' AND authorized.positioning_anchor_user_id = ${reference.id})
              OR (${reference.kind} = 'placeholder' AND authorized.positioning_anchor_placeholder_id = ${reference.id})
            THEN NULL ELSE ${reference.kind} END,
          line_partner_id = CASE
            WHEN (${reference.kind} = 'member' AND authorized.positioning_anchor_user_id = ${reference.id})
              OR (${reference.kind} = 'placeholder' AND authorized.positioning_anchor_placeholder_id = ${reference.id})
            THEN NULL ELSE ${reference.id} END,
          updated_at = ${new Date().toISOString()}
      FROM authorized
      WHERE target.id = ${selected.id}
      RETURNING target.id
    ), shown AS (
      UPDATE honored_lives h SET show_on_tree = TRUE
      FROM restored WHERE h.family_placeholder_id = restored.id
        AND NOT EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
          WHERE r.placeholder_id = restored.id AND r.tree_id = ${treeId} AND r.active)
      RETURNING h.id
    )
    SELECT EXISTS (SELECT 1 FROM restored) AS restored
    ` as { restored: boolean }[];
  } catch (error) {
    if (isTreeIdentityConflict(error)) {
      return { error: "This placeholder could not be restored. Check that you own the tree and selected an available person." };
    }
    throw error;
  }
  if (!result?.restored) {
    return { error: "This placeholder could not be restored. Check that you own the tree and selected an available person." };
  }
  for (const path of ["/legacy-tree", "/family-calendar", "/honored-lives", "/moments-for-us", "/dashboard", "/create-moment", "/cannot-open-until"]) {
    revalidatePath(path);
  }
  return { success: "Family Placeholder restored. Add any other family connections again." };
}

export async function deleteTreePlaceholder(
  _previous: TreeRelationshipState,
  formData: FormData,
): Promise<TreeRelationshipState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to manage family-tree members." };

  const treeId = formData.get("treeId");
  const selected = person(formData.get("person"));
  if (
    typeof treeId !== "string" ||
    !treeId ||
    treeId.length > 200 ||
    !selected ||
    selected.kind !== "placeholder" ||
    selected.id.length > 200
  ) {
    return { error: "Choose a valid family placeholder to delete." };
  }

  const deleted = await changePlaceholderTreeMembership(user.id, treeId, selected.id, "delete");
  if (!deleted.changed) {
    return { error: "This placeholder cannot be deleted. Only the tree owner who created it can delete it, and it cannot be a Cannot Open Until recipient." };
  }

  revalidatePath("/legacy-tree");
  revalidatePath("/family-calendar");
  revalidatePath("/honored-lives");
  revalidatePath("/moments");
  revalidatePath("/moments-for-us");
  revalidatePath("/dashboard");
  revalidatePath("/create-moment");
  revalidatePath("/cannot-open-until");
  return {
    success: "Family Placeholder deleted. Any attached Honored Life is preserved separately, and linked Moments remain in your account but are unlinked.",
  };
}

export async function deleteTreeHonoredLife(
  _previous: TreeRelationshipState,
  formData: FormData,
): Promise<TreeRelationshipState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to manage family-tree members." };

  const treeId = formData.get("treeId");
  const selected = person(formData.get("person"));
  if (typeof treeId !== "string" || !treeId || treeId.length > 200 ||
      !selected || selected.kind !== "placeholder" || selected.id.length > 200) {
    return { error: "Choose a valid Honored Life to delete." };
  }

  const sql = getSql();
  let result: { authorized: boolean; blocked: boolean; deletedId: string | null };
  try {
    [result] = await sql`
      WITH authorized AS MATERIALIZED (
        SELECT life.id
        FROM legacy_trees tree
        JOIN legacy_tree_members actor ON actor.tree_id = tree.id
          AND actor.user_id = ${user.id} AND actor.role = 'owner'
        JOIN family_placeholders target ON target.legacy_tree_id = tree.id
          AND target.id = ${selected.id}
        JOIN honored_lives life ON life.family_placeholder_id = target.id
          AND life.contributor_user_id = ${user.id}
        WHERE tree.id = ${treeId} AND tree.owner_user_id = ${user.id}
        FOR UPDATE OF tree, actor, target, life
      ), safety AS MATERIALIZED (
        SELECT
          to_regclass('honored_life_grants') IS NOT NULL OR
          EXISTS (SELECT 1 FROM pg_catalog.pg_constraint
            WHERE contype = 'f' AND confrelid = 'honored_lives'::regclass) OR
          EXISTS (SELECT 1 FROM pg_catalog.pg_trigger
            WHERE tgrelid = 'honored_lives'::regclass AND NOT tgisinternal
              AND (tgtype & 8) <> 0) OR
          EXISTS (
            SELECT 1 FROM pg_catalog.pg_attribute a
            JOIN pg_catalog.pg_class c ON c.oid = a.attrelid
            JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = ANY (current_schemas(FALSE))
              AND c.relkind IN ('r', 'p') AND NOT a.attisdropped
              AND a.attname IN ('honored_life_id', 'honored_lives_id')
          ) AS blocked
      ), deleted AS (
        DELETE FROM honored_lives life USING authorized, safety
        WHERE life.id = authorized.id AND NOT safety.blocked
        RETURNING life.id
      )
      SELECT EXISTS (SELECT 1 FROM authorized) AS authorized,
             (SELECT blocked FROM safety) AS blocked,
             (SELECT id FROM deleted) AS "deletedId"
    ` as { authorized: boolean; blocked: boolean; deletedId: string | null }[];
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23503") {
      return { error: "This Honored Life cannot be deleted because dependent content cannot be safely preserved." };
    }
    throw error;
  }
  if (!result?.authorized) {
    return { error: "This Honored Life is unavailable or you are not the tree owner who created it." };
  }
  if (result.blocked || !result.deletedId) {
    return { error: "This Honored Life cannot be deleted because dependent content cannot be safely preserved." };
  }
  for (const path of ["/legacy-tree", "/honored-lives", `/honored-lives/${encodeURIComponent(result.deletedId)}`, "/family-calendar", "/moments", "/moments-for-us", "/dashboard", "/create-moment", "/cannot-open-until"]) {
    revalidatePath(path);
  }
  return { success: "Honored Life deleted. The Family Placeholder and linked content remain saved." };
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
        UPDATE legacy_tree_members SET relationship = ${label}, line_partner_type = ${referenceType}, line_partner_id = ${referenceId}, line_reference_unavailable = FALSE
        WHERE tree_id = ${treeId} AND user_id = ${subject.id}
          AND EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = ${treeId} AND user_id = ${user.id} AND role IN ('owner', 'admin'))
          AND legacy_tree_person_selectable(${treeId}, ${reference.kind}, ${reference.id})
        RETURNING user_id AS id
      ` as { id: string }[];
    } else if (subject.kind === "placeholder") {
      rows = await sql`
        UPDATE family_placeholders SET relationship = ${label}, line_partner_type = ${referenceType},
          line_partner_id = ${referenceId}, line_reference_unavailable = FALSE, updated_at = ${new Date().toISOString()}
        WHERE legacy_tree_id = ${treeId} AND id = ${subject.id} AND NOT anonymized_tree_member
          AND EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = ${treeId} AND user_id = ${user.id} AND role IN ('owner', 'admin'))
          AND legacy_tree_person_selectable(${treeId}, 'placeholder', ${subject.id})
          AND legacy_tree_person_selectable(${treeId}, ${reference.kind}, ${reference.id})
        RETURNING id
      ` as { id: string }[];
    } else {
      rows = await sql`
        UPDATE future_moment_makers SET relationship = ${label}, line_partner_type = ${referenceType},
          line_partner_id = ${referenceId}, line_reference_unavailable = FALSE, updated_at = ${new Date().toISOString()}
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
