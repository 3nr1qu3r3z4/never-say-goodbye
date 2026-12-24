"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { validCalendarDate } from "@/lib/family-calendar";
import { validatePhoto } from "@/lib/profile-photo";
import { getGuestLanguage } from "@/lib/request-language";
import { honoredLifeCreateMessages } from "@/lib/locales/honored-life-create";
import { profileEditorMessages } from "@/lib/locales/profile-editor";
import { honoredLifeDetailMessages } from "@/lib/locales/honored-life-detail";

export type HonoredLifeState = { error?: string; success?: string; treeId?: string };

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function createHonoredLife(
  _state: HonoredLifeState,
  form: FormData,
): Promise<HonoredLifeState> {
  const user = await getCurrentUser();
  const language = user ? user.preferredLanguage : await getGuestLanguage();
  const text = honoredLifeCreateMessages[language];
  if (!user) return { error: text.signIn };

  const treeId = field(form, "treeId");
  const placeholderId = field(form, "placeholderId");
  const name = field(form, "name");
  const relationship = field(form, "relationship");
  const birthDate = field(form, "birthDate");
  const passingDate = field(form, "passingDate");
  const story = field(form, "story");
  const photo = field(form, "photoData");

  if (!treeId || !name || name.length > 120 || !relationship || relationship.length > 80 || story.length > 1000) {
    return { error: text.invalidFields };
  }
  if (
    (birthDate && (!validCalendarDate(birthDate) || Number(birthDate.slice(0, 4)) < 1000)) ||
    (passingDate && (!validCalendarDate(passingDate) || Number(passingDate.slice(0, 4)) < 1000)) ||
    (birthDate && passingDate && birthDate > passingDate)
  ) {
    return { error: text.invalidDates };
  }
  if (photo) {
    const photoText = profileEditorMessages[language];
    const validated = validatePhoto(photo, { tooLarge: photoText.photoTooLarge, wrongType: photoText.photoType, invalid: photoText.photoInvalid });
    if (typeof validated !== "string") return validated;
  }

  const sql = getSql();
  const now = new Date().toISOString();
  const birthYear = birthDate ? Number(birthDate.slice(0, 4)) : null;
  const passingYear = passingDate ? Number(passingDate.slice(0, 4)) : null;
  let rows;
  try {
    rows = placeholderId
      ? await sql`
          WITH updated AS (
            UPDATE family_placeholders fp
            SET name = ${name}, relationship = ${relationship},
                birth_date = ${birthDate || null}::date,
                birth_year = COALESCE(fp.birth_year, ${birthYear}),
                death_year = COALESCE(fp.death_year, ${passingYear}),
                updated_at = ${now}
            WHERE fp.id = ${placeholderId} AND fp.legacy_tree_id = ${treeId}
              AND EXISTS (SELECT 1 FROM legacy_tree_members member
                WHERE member.tree_id = fp.legacy_tree_id
                  AND member.user_id = ${user.id} AND member.role IN ('owner', 'admin'))
              AND (${birthYear}::int IS NULL OR fp.birth_year IS NULL OR fp.birth_year = ${birthYear})
              AND (${passingYear}::int IS NULL OR fp.death_year IS NULL OR fp.death_year = ${passingYear})
              AND (${birthYear}::int IS NULL OR fp.death_year IS NULL OR ${birthYear} <= fp.death_year)
              AND (${passingYear}::int IS NULL OR fp.birth_year IS NULL OR ${passingYear} >= fp.birth_year)
              AND (${birthDate || null}::date IS NULL OR fp.memorial_date IS NULL OR ${birthDate || null}::date <= fp.memorial_date)
              AND (${passingYear}::int IS NULL OR fp.memorial_date IS NULL OR EXTRACT(YEAR FROM fp.memorial_date) = ${passingYear})
            RETURNING fp.id, fp.name, fp.relationship, fp.birth_date, fp.birth_year, fp.death_year, fp.memorial_date
          )
          INSERT INTO honored_lives (id, family_placeholder_id, name, relationship, birth_date, birth_year, death_year, memorial_date, passing_date, short_story, profile_photo_data, contributor_user_id)
          SELECT id, id, name, relationship, birth_date, birth_year, death_year, memorial_date, ${passingDate || null}::date, ${story}, ${photo || null}, ${user.id} FROM updated
          RETURNING id
        `
      : await sql`
          WITH created AS (
            INSERT INTO family_placeholders (
              id, legacy_tree_id, created_by_user_id, name, relationship,
              birth_year, death_year, birth_date, created_at, updated_at
            )
            SELECT ${randomUUID()}, ${treeId}, ${user.id}, ${name}, ${relationship},
                   ${birthYear}, ${passingYear}, ${birthDate || null}::date, ${now}, ${now}
            WHERE EXISTS (SELECT 1 FROM legacy_tree_members member
              WHERE member.tree_id = ${treeId}
                AND member.user_id = ${user.id} AND member.role IN ('owner', 'admin'))
            RETURNING id, name, relationship, birth_date, birth_year, death_year, memorial_date
          )
          INSERT INTO honored_lives (id, family_placeholder_id, name, relationship, birth_date, birth_year, death_year, memorial_date, passing_date, short_story, profile_photo_data, contributor_user_id)
          SELECT id, id, name, relationship, birth_date, birth_year, death_year, memorial_date, ${passingDate || null}::date, ${story}, ${photo || null}, ${user.id} FROM created
          RETURNING id
        `;
  } catch (error) {
    if (placeholderId && error && typeof error === "object" && "code" in error && error.code === "23505") {
      return { error: text.duplicate };
    }
    throw error;
  }
  if (!rows.length) {
    return { error: text.saveFailure };
  }
  revalidatePath("/legacy-tree");
  revalidatePath("/honored-lives");
  revalidatePath("/family-calendar");
  revalidatePath("/dashboard");
  revalidatePath("/moments-for-us");
  return { success: text.saved, treeId };
}

export async function updateHonoredLife(
  _state: HonoredLifeState,
  form: FormData,
): Promise<HonoredLifeState> {
  const user = await getCurrentUser();
  const language = user ? user.preferredLanguage : await getGuestLanguage();
  const text = honoredLifeDetailMessages[language];
  if (!user) return { error: text.signIn };
  const id = field(form, "id");
  const name = field(form, "name");
  const relationship = field(form, "relationship");
  const birthDate = field(form, "birthDate");
  const passingDate = field(form, "passingDate");
  const memorialDate = field(form, "memorialDate");
  const birthYearText = field(form, "birthYear");
  const deathYearText = field(form, "deathYear");
  const story = field(form, "story");
  const notes = field(form, "notes");
  const changeNotes = form.has("notes");
  const photo = field(form, "photoData");
  const reference = field(form, "relationshipTo");
  const changePosition = form.has("relationshipTo");
  const showOnTree = form.get("showOnTree") === "on";
  const separator = reference.indexOf(":");
  let referenceType = reference && reference !== "owner" ? reference.slice(0, separator) : null;
  let referenceId = referenceType ? reference.slice(separator + 1) : null;
  if (!id || !name || name.length > 120 || !relationship || relationship.length > 80 || story.length > 1000 || notes.length > 2000) {
    return { error: text.invalidFields };
  }
  if (reference && reference !== "owner" && (separator < 0 || !referenceType || !["member", "placeholder", "future"].includes(referenceType) || !referenceId || (referenceType === "placeholder" && referenceId === id))) {
    return { error: text.invalidRelationship };
  }
  const validYear = (value: string) => !value || (/^\d{4}$/.test(value) && Number(value) >= 1000);
  if (!validYear(birthYearText) || !validYear(deathYearText) ||
      [birthDate, passingDate, memorialDate].some((date) => date && (!validCalendarDate(date) || Number(date.slice(0, 4)) < 1000))) {
    return { error: text.invalidDates };
  }
  const birthYear = birthYearText ? Number(birthYearText) : birthDate ? Number(birthDate.slice(0, 4)) : null;
  const deathYear = deathYearText ? Number(deathYearText) : passingDate ? Number(passingDate.slice(0, 4)) : null;
  if ((birthDate && birthYear !== Number(birthDate.slice(0, 4))) ||
      (passingDate && deathYear !== Number(passingDate.slice(0, 4))) ||
      (birthYear && deathYear && birthYear > deathYear) ||
      (birthDate && passingDate && birthDate > passingDate) ||
      (birthDate && memorialDate && birthDate > memorialDate) ||
      (memorialDate && deathYear && Number(memorialDate.slice(0, 4)) !== deathYear)) {
    return { error: text.inconsistentDates };
  }
  if (photo) {
    const photoText = profileEditorMessages[language];
    const validated = validatePhoto(photo, { tooLarge: photoText.photoTooLarge, wrongType: photoText.photoType, invalid: photoText.photoInvalid });
    if (typeof validated !== "string") return validated;
  }
  const sql = getSql();
  if (field(form, "grantEdit") === "on") {
    if (changeNotes || changePosition || form.has("showOnTree")) return { error: text.saveFailure };
    const updated = await sql`
      WITH authorized AS (
        SELECT h.id FROM honored_lives h
        JOIN honored_life_grants g ON g.honored_life_id = h.id
        WHERE h.id = ${id} AND g.recipient_user_id = ${user.id}
          AND g.status = 'active' AND g.permission = 'edit_content'
        FOR UPDATE OF h, g
      )
      UPDATE honored_lives h SET
        passing_date = ${passingDate || null}::date, short_story = ${story},
        profile_photo_data = ${photo || null}, name = ${name}, relationship = ${relationship},
        birth_date = ${birthDate || null}::date, birth_year = ${birthYear},
        death_year = ${deathYear}, memorial_date = ${memorialDate || null}::date
      FROM authorized WHERE h.id = authorized.id RETURNING h.id
    ` as { id: string }[];
    if (!updated.length) return { error: text.saveFailure };
    for (const path of ["/honored-lives", `/honored-lives/${encodeURIComponent(id)}`, "/legacy-tree", "/family-calendar", "/dashboard", "/moments-for-us"]) {
      revalidatePath(path);
    }
    return { success: text.saved };
  }
  let selectedOwner: string | null = null;
  if (changePosition && reference === "owner") {
    const [tree] = await sql`
      SELECT t.owner_user_id AS "ownerId", t.positioning_anchor_user_id AS "anchorId"
      FROM honored_lives h JOIN family_placeholders p ON p.id = h.family_placeholder_id
      JOIN legacy_trees t ON t.id = p.legacy_tree_id
      JOIN legacy_tree_members member ON member.tree_id = t.id AND member.user_id = ${user.id}
      WHERE h.id = ${id} AND h.contributor_user_id = ${user.id}
    ` as { ownerId: string; anchorId: string | null }[];
    if (!tree) return { error: text.saveFailure };
    selectedOwner = tree.ownerId;
    if (tree.anchorId !== tree.ownerId) {
      referenceType = "member";
      referenceId = tree.ownerId;
    }
  }
  const rows = await sql`
    WITH updated AS (
      UPDATE family_placeholders fp
      SET name = CASE WHEN fp.name = original.name THEN ${name} ELSE fp.name END,
          relationship = CASE WHEN fp.relationship = original.relationship THEN ${relationship} ELSE fp.relationship END,
          birth_date = CASE WHEN fp.birth_date IS NOT DISTINCT FROM original.birth_date
              AND fp.birth_year IS NOT DISTINCT FROM original.birth_year
              AND fp.death_year IS NOT DISTINCT FROM original.death_year
              AND fp.memorial_date IS NOT DISTINCT FROM original.memorial_date
            THEN ${birthDate || null}::date ELSE fp.birth_date END,
          birth_year = CASE WHEN fp.birth_date IS NOT DISTINCT FROM original.birth_date
              AND fp.birth_year IS NOT DISTINCT FROM original.birth_year
              AND fp.death_year IS NOT DISTINCT FROM original.death_year
              AND fp.memorial_date IS NOT DISTINCT FROM original.memorial_date
            THEN ${birthYear} ELSE fp.birth_year END,
          death_year = CASE WHEN fp.birth_date IS NOT DISTINCT FROM original.birth_date
              AND fp.birth_year IS NOT DISTINCT FROM original.birth_year
              AND fp.death_year IS NOT DISTINCT FROM original.death_year
              AND fp.memorial_date IS NOT DISTINCT FROM original.memorial_date
            THEN ${deathYear} ELSE fp.death_year END,
          memorial_date = CASE WHEN fp.birth_date IS NOT DISTINCT FROM original.birth_date
              AND fp.birth_year IS NOT DISTINCT FROM original.birth_year
              AND fp.death_year IS NOT DISTINCT FROM original.death_year
              AND fp.memorial_date IS NOT DISTINCT FROM original.memorial_date
            THEN ${memorialDate || null}::date ELSE fp.memorial_date END,
          notes = CASE WHEN ${changeNotes} THEN ${notes || null} ELSE fp.notes END,
          line_partner_type = CASE WHEN ${changePosition} THEN ${referenceType} ELSE fp.line_partner_type END,
          line_partner_id = CASE WHEN ${changePosition} THEN ${referenceId} ELSE fp.line_partner_id END,
          updated_at = ${new Date().toISOString()}
      FROM honored_lives original
      WHERE original.id = ${id} AND original.contributor_user_id = ${user.id}
        AND fp.id = original.family_placeholder_id
        AND (NOT (${changePosition} OR ${changeNotes}) OR EXISTS (
          SELECT 1 FROM legacy_tree_members member
          WHERE member.tree_id = fp.legacy_tree_id AND member.user_id = ${user.id}
        ))
        AND (${selectedOwner}::text IS NULL OR EXISTS (
          SELECT 1 FROM legacy_trees tree WHERE tree.id = fp.legacy_tree_id
            AND tree.owner_user_id = ${selectedOwner}
        ))
        AND (NOT ${changePosition} OR
          (${referenceType}::text IS NOT DISTINCT FROM fp.line_partner_type AND ${referenceId}::text IS NOT DISTINCT FROM fp.line_partner_id) OR
          ${referenceType}::text IS NULL OR EXISTS (
          SELECT 1 FROM (
            SELECT 'member' AS kind, user_id AS id FROM legacy_tree_members WHERE tree_id = fp.legacy_tree_id
            UNION ALL
            SELECT 'placeholder' AS kind, p.id FROM family_placeholders p
              LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
              WHERE p.legacy_tree_id = fp.legacy_tree_id AND COALESCE(h.show_on_tree, TRUE)
            UNION ALL
            SELECT 'future' AS kind, id FROM future_moment_makers WHERE legacy_tree_id = fp.legacy_tree_id AND status <> 'archived' AND archived_at IS NULL
          ) candidates WHERE kind = ${referenceType} AND id = ${referenceId}
        ))
        AND (NOT ${changePosition} OR
          (${referenceType}::text IS NOT DISTINCT FROM fp.line_partner_type AND ${referenceId}::text IS NOT DISTINCT FROM fp.line_partner_id) OR
          ${referenceType}::text IS NULL OR NOT EXISTS (
          WITH RECURSIVE people AS (
            SELECT 'member' AS kind, user_id AS id, line_partner_type, line_partner_id FROM legacy_tree_members WHERE tree_id = fp.legacy_tree_id
            UNION ALL
            SELECT 'placeholder', id, line_partner_type, line_partner_id FROM family_placeholders WHERE legacy_tree_id = fp.legacy_tree_id
            UNION ALL
            SELECT 'future', id, line_partner_type, line_partner_id FROM future_moment_makers WHERE legacy_tree_id = fp.legacy_tree_id
          ), ancestors AS (
            SELECT * FROM people WHERE kind = ${referenceType} AND id = ${referenceId}
            UNION
            SELECT p.* FROM people p JOIN ancestors a ON p.kind = a.line_partner_type AND p.id = a.line_partner_id
          )
          SELECT 1 FROM ancestors WHERE kind = 'placeholder' AND id = fp.id
        ))
        AND (${showOnTree} OR EXISTS (
          SELECT 1 FROM honored_lives h WHERE h.family_placeholder_id = fp.id AND NOT h.show_on_tree
        ) OR NOT EXISTS (
          SELECT 1 FROM legacy_tree_members WHERE tree_id = fp.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = fp.id
          UNION ALL
          SELECT 1 FROM family_placeholders WHERE legacy_tree_id = fp.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = fp.id
          UNION ALL
          SELECT 1 FROM future_moment_makers WHERE legacy_tree_id = fp.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = fp.id
        ))
      RETURNING fp.id
    )
    UPDATE honored_lives h
    SET passing_date = ${passingDate || null}::date, short_story = ${story},
        profile_photo_data = ${photo || null}, show_on_tree = ${showOnTree},
        name = ${name}, relationship = ${relationship}, birth_date = ${birthDate || null}::date,
        birth_year = ${birthYear}, death_year = ${deathYear}, memorial_date = ${memorialDate || null}::date,
        detached_notes = CASE WHEN h.family_placeholder_id IS NULL AND ${changeNotes} THEN ${notes || null} ELSE h.detached_notes END
    WHERE h.id = ${id} AND h.contributor_user_id = ${user.id}
      AND (EXISTS (SELECT 1 FROM updated WHERE updated.id = h.family_placeholder_id) OR
        (h.family_placeholder_id IS NULL AND NOT ${showOnTree} AND NOT ${changePosition}
         AND (NOT ${changeNotes} OR h.detached_notes_visible)))
    RETURNING h.id
  ` as { id: string }[];
  if (!rows.length) return { error: text.saveFailure };
  for (const path of ["/honored-lives", `/honored-lives/${encodeURIComponent(id)}`, "/legacy-tree", "/family-calendar", "/dashboard", "/moments-for-us"]) {
    revalidatePath(path);
  }
  return { success: text.saved };
}
