"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { datedCalendarMilestones, occurrences, validCalendarDate, type CalendarEvent, type FamilyEventActivity, type FamilyEventTarget, type FamilyEventUpdate } from "@/lib/family-calendar";
import { getCalendarEvents, getCalendarSettings, getFamilyBulletins, getFamilyEventUpdates, type CalendarTree, type FamilyBulletin } from "@/lib/family-calendar-data";
import { getTreeMilestones } from "@/lib/tree-milestones-data";
import { getTodayFamilyCalendarEvents, getUnreadFamilyFeedActivity, type TodayFamilyCalendarEvent } from "@/lib/family-activity";
import { familyFeedMessages } from "@/lib/locales/family-feed";
import { getGuestLanguage } from "@/lib/request-language";
import { familyCalendarMessages } from "@/lib/locales/family-calendar";

export type CalendarActionState = { error?: string; success?: string };

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function optionalDate(form: FormData, name: string): string | null | undefined {
  const value = field(form, name);
  if (!value) return null;
  return validCalendarDate(value) ? value : undefined;
}

export async function saveCalendarProfile(
  _state: CalendarActionState, form: FormData,
): Promise<CalendarActionState> {
  const user = await requireUser();
  const birthDate = optionalDate(form, "birthDate");
  const memorialDate = optionalDate(form, "memorialDate");
  const birthYear = field(form, "birthYear");
  const birthdayVisibility = form.get("birthdayVisibility");
  if (birthDate === undefined || memorialDate === undefined ||
      (birthdayVisibility !== null && birthdayVisibility !== "month-day" && birthdayVisibility !== "full") ||
      (birthYear && (!/^\d{4}$/.test(birthYear) || Number(birthYear) < 1000)) ||
      (birthDate && birthYear && birthDate.slice(0, 4) !== birthYear) ||
      (birthDate && memorialDate && birthDate > memorialDate) ||
      (birthYear && memorialDate && Number(birthYear) > Number(memorialDate.slice(0, 4)))) {
    return { error: "Enter valid dates, a matching birth year, and a memorial date after birth." };
  }
  const sql = getSql();
  const rows = await sql`
    UPDATE users SET birth_date = ${birthDate}::date,
      birth_year = ${birthYear ? Number(birthYear) : null},
      memorial_date = ${memorialDate}::date,
      share_birthday = ${form.get("shareBirthday") === "on"},
      share_birthday_year = CASE WHEN ${birthdayVisibility}::text IS NULL THEN share_birthday_year
        ELSE ${birthdayVisibility === "full"} END,
      share_anniversary = ${form.get("shareAnniversary") === "on"},
      share_memorial_date = ${form.get("shareMemorialDate") === "on"},
      share_relationship_milestones = ${form.get("shareMilestones") === "on"},
      updated_at = ${new Date().toISOString()}
    WHERE id = ${user.id}
      AND (${birthDate}::date IS NOT DISTINCT FROM birth_date OR NOT EXISTS (
        SELECT 1 FROM family_tree_milestones m
        JOIN legacy_tree_members member ON member.tree_id = m.tree_id AND member.user_id = m.user_id
        WHERE m.user_id = ${user.id} AND m.kind = 'birthday'
      ))
    RETURNING id
  `;
  if (rows.length === 0) return { error: "Your account is unavailable or a birthday is already saved as a tree milestone. Remove that milestone before changing your full birthday." };
  revalidatePath("/family-calendar");
  revalidatePath("/legacy-tree");
  revalidatePath("/dashboard");
  return { success: "Your family date preferences have been saved." };
}

export async function saveCalendarReminders(
  _state: CalendarActionState, form: FormData,
): Promise<CalendarActionState> {
  const user = await requireUser();
  const text = familyCalendarMessages[user.preferredLanguage];
  const sql = getSql();
  await sql`
    INSERT INTO family_calendar_reminders (user_id, day_of, one_day_before, one_week_before, one_month_before)
    VALUES (${user.id}, ${form.get("dayOf") === "on"}, ${form.get("oneDay") === "on"},
      ${form.get("oneWeek") === "on"}, ${form.get("oneMonth") === "on"})
    ON CONFLICT (user_id) DO UPDATE SET day_of = EXCLUDED.day_of,
      one_day_before = EXCLUDED.one_day_before, one_week_before = EXCLUDED.one_week_before,
      one_month_before = EXCLUDED.one_month_before
  `;
  revalidatePath("/family-calendar");
  return { success: text.remindersSaved };
}

export async function createCalendarEvent(
  _state: CalendarActionState, form: FormData,
): Promise<CalendarActionState> {
  const user = await requireUser();
  const text = familyCalendarMessages[user.preferredLanguage];
  const treeId = field(form, "treeId");
  const title = field(form, "title");
  const date = optionalDate(form, "date");
  if (!treeId || !title || title.length > 120 || !date) {
    return { error: text.invalidEvent };
  }
  const sql = getSql();
  const rows = await sql`
    INSERT INTO family_calendar_events (id, tree_id, creator_user_id, title, event_date, repeats_yearly)
    SELECT ${randomUUID()}, ltm.tree_id, ${user.id}, ${title}, ${date}::date,
           ${form.get("repeatsYearly") === "on"}
    FROM legacy_tree_members AS ltm
    WHERE ltm.tree_id = ${treeId} AND ltm.user_id = ${user.id}
    RETURNING id
  `;
  if (rows.length === 0) return { error: text.treeRequired };
  revalidatePath("/family-calendar");
  revalidatePath("/dashboard");
  return { success: text.eventSaved };
}

function validEventTarget(target: FamilyEventTarget): boolean {
  return Boolean(target && typeof target.treeId === "string" && target.treeId &&
    typeof target.eventId === "string" && target.eventId && target.eventId.length <= 512 &&
    typeof target.date === "string" && validCalendarDate(target.date));
}

async function familyEvents(userId: string, treeId: string): Promise<CalendarEvent[]> {
  const [events, milestones] = await Promise.all([
    getCalendarEvents(userId, treeId),
    getTreeMilestones(userId, treeId),
  ]);
  return [...events, ...datedCalendarMilestones(milestones)];
}

async function availableEvent(userId: string, target: FamilyEventTarget): Promise<CalendarEvent | undefined> {
  const events = await familyEvents(userId, target.treeId);
  return occurrences(events, target.date, target.date).find((event) => event.id === target.eventId);
}

export async function loadFamilyEvent(target: FamilyEventTarget): Promise<
  { error: string } | { event: CalendarEvent; updates: FamilyEventUpdate[] }
> {
  const user = await getCurrentUser();
  const messages = familyFeedMessages[user ? user.preferredLanguage : await getGuestLanguage()];
  if (!user || !validEventTarget(target)) return { error: messages.eventUnavailable };
  const event = await availableEvent(user.id, target);
  if (!event) return { error: messages.eventUnavailable };
  const updates = await getFamilyEventUpdates(user.id, target);
  const unread = await getUnreadFamilyFeedActivity(user.id);
  const visibleUpdates = new Set(updates.map((update) => update.id));
  const ids = unread.filter((item) => item.type === "family_update" && visibleUpdates.has(item.entityId)).map((item) => item.id);
  if (ids.length) {
    const sql = getSql();
    await sql`UPDATE notifications n SET read_at = clock_timestamp()::text, updated_at = clock_timestamp()::text
      WHERE n.recipient_user_id = ${user.id} AND n.id = ANY(${ids}::text[]) AND n.read_at IS NULL
        AND EXISTS (SELECT 1 FROM family_event_updates e JOIN legacy_tree_members member
          ON member.tree_id = e.tree_id AND member.user_id = ${user.id}
          WHERE e.id = n.related_entity_id AND n.type = 'family_update')`;
  }
  return { event, updates };
}

export async function postFamilyEventUpdate(target: FamilyEventTarget, message: string): Promise<
  { error: string } | { update: FamilyEventUpdate }
> {
  const user = await requireUser();
  const messages = familyFeedMessages[user.preferredLanguage];
  if (!validEventTarget(target) || typeof message !== "string" || !message.trim() || message.length > 1000) {
    return { error: messages.invalidUpdate };
  }
  if (!await availableEvent(user.id, target)) return { error: messages.eventUnavailable };
  const sql = getSql();
  const rows = await sql`
    WITH inserted AS (
      INSERT INTO family_event_updates (id, tree_id, event_id, occurrence_date, author_user_id, message)
      SELECT ${randomUUID()}, member.tree_id, ${target.eventId}, ${target.date}::date, ${user.id}, ${message.trim()}
      FROM legacy_tree_members member
      WHERE member.tree_id = ${target.treeId} AND member.user_id = ${user.id}
      RETURNING id, author_user_id, message, created_at
    )
    SELECT inserted.id, inserted.message, inserted.created_at::text AS "createdAt",
           COALESCE(NULLIF(BTRIM(author.display_name), ''), 'Moment Maker') AS "authorName"
    FROM inserted JOIN users author ON author.id = inserted.author_user_id
  ` as FamilyEventUpdate[];
  if (!rows.length) return { error: messages.eventUnavailable };
  revalidatePath("/family-calendar");
  revalidatePath("/dashboard");
  revalidatePath("/legacy-tree");
  revalidatePath("/connected-lives");
  return { update: rows[0] };
}

export async function createFamilyBulletin(
  _state: CalendarActionState, form: FormData,
): Promise<CalendarActionState> {
  const user = await requireUser();
  const messages = familyFeedMessages[user.preferredLanguage];
  const treeId = field(form, "treeId");
  const message = field(form, "message");
  if (!treeId || !message || Array.from(message).length > 300) {
    return { error: messages.invalidShout };
  }
  const sql = getSql();
  const rows = await sql`
    INSERT INTO family_bulletins (id, tree_id, author_user_id, message)
    SELECT ${randomUUID()}, tree_id, ${user.id}, ${message}
    FROM legacy_tree_members
    WHERE tree_id = ${treeId} AND user_id = ${user.id}
    RETURNING id
  `;
  if (!rows.length) return { error: messages.notTreeMember };
  revalidatePath("/family-calendar");
  revalidatePath("/dashboard");
  revalidatePath("/legacy-tree");
  revalidatePath("/connected-lives");
  return { success: messages.shoutShared };
}

export async function loadFamilyFeed(treeId: string | null, preferOwnedTree = false): Promise<
  { error: string; errorCode: "signInRequired" | "chooseTree" | "treeUnavailable"; signIn?: boolean } |
  { trees: CalendarTree[]; selectedTreeId: string | null; bulletins: FamilyBulletin[]; updates: FamilyEventActivity[]; todayEvents: TodayFamilyCalendarEvent[] }
> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to view Family Feed™.", errorCode: "signInRequired", signIn: true } as const;
  if (treeId !== null && (typeof treeId !== "string" || !treeId.trim())) {
    return { error: "Choose an available family tree.", errorCode: "chooseTree" } as const;
  }
  const { trees } = await getCalendarSettings(user.id);
  const selected = treeId === null
    ? (preferOwnedTree ? trees.find((tree) => tree.ownerId === user.id) : undefined) ?? trees[0]
    : trees.find((tree) => tree.id === treeId);
  if (treeId !== null && !selected) return { error: "This family tree is no longer available.", errorCode: "treeUnavailable" } as const;
  const [bulletins, activity, todayEvents] = await Promise.all([
    selected ? getFamilyBulletins(user.id, selected.id) : Promise.resolve([]),
    getFamilyEventUpdates(user.id),
    getTodayFamilyCalendarEvents(user.id),
  ]);
  const treeIds = Array.from(new Set(activity.map((item) => item.treeId)));
  const eventLists = await Promise.all(treeIds.map((id) => familyEvents(user.id, id)));
  const eventsByTree = new Map(treeIds.map((id, index) => [
    id, new Map(eventLists[index].map((event) => [event.id, event])),
  ]));
  const updates = activity.flatMap((item) => {
    const source = eventsByTree.get(item.treeId)?.get(item.eventId);
    const event = source && occurrences([source], item.date, item.date)[0];
    return event ? [{ ...item, title: event.title }] : [];
  }).reverse();
  return {
    trees,
    selectedTreeId: selected?.id ?? null,
    bulletins,
    updates,
    todayEvents,
  };
}

export async function enableCalendarImports(
  _state: CalendarActionState, form: FormData,
): Promise<CalendarActionState> {
  const user = await requireUser();
  const treeId = field(form, "treeId");
  const sql = getSql();
  const rows = await sql`
    INSERT INTO family_calendar_import_settings (tree_id, enabled)
    SELECT tree_id, TRUE FROM legacy_tree_members
    WHERE tree_id = ${treeId} AND user_id = ${user.id}
    ON CONFLICT (tree_id) DO UPDATE SET enabled = TRUE
    RETURNING tree_id
  `;
  if (rows.length === 0) return { error: "You must belong to the selected tree." };
  revalidatePath("/family-calendar");
  return { success: "Family dates are synchronized with this tree." };
}

export async function saveTreeSourceDate(
  _state: CalendarActionState, form: FormData,
): Promise<CalendarActionState> {
  const user = await requireUser();
  const treeId = field(form, "treeId");
  const sourceId = field(form, "sourceId");
  const sourceType = field(form, "sourceType");
  const first = optionalDate(form, "firstDate");
  const second = optionalDate(form, "secondDate");
  if (!treeId || !sourceId || first === undefined || second === undefined) {
    return { error: "Enter valid dates and select a family record." };
  }
  const sql = getSql();
  let rows;
  if (sourceType === "placeholder") {
    rows = await sql`
      UPDATE family_placeholders AS fp SET birth_date = ${first}::date,
        memorial_date = ${second}::date, updated_at = ${new Date().toISOString()}
      WHERE fp.id = ${sourceId} AND fp.legacy_tree_id = ${treeId}
        AND (${first}::date IS NOT DISTINCT FROM fp.birth_date OR NOT EXISTS (
          SELECT 1 FROM family_tree_milestones m WHERE m.tree_id = fp.legacy_tree_id AND m.placeholder_id = fp.id AND m.kind = 'birthday'
        ))
        AND (${first}::date IS NULL OR fp.birth_year IS NULL OR EXTRACT(YEAR FROM ${first}::date) = fp.birth_year)
        AND (${second}::date IS NULL OR fp.death_year IS NULL OR EXTRACT(YEAR FROM ${second}::date) = fp.death_year)
        AND (${first}::date IS NULL OR fp.death_year IS NULL OR EXTRACT(YEAR FROM ${first}::date) <= fp.death_year)
        AND (${second}::date IS NULL OR fp.birth_year IS NULL OR EXTRACT(YEAR FROM ${second}::date) >= fp.birth_year)
        AND (${first}::date IS NULL OR ${second}::date IS NULL OR ${first}::date <= ${second}::date)
        AND NOT EXISTS (SELECT 1 FROM honored_lives AS honored
          WHERE honored.family_placeholder_id = fp.id
            AND honored.passing_date IS NOT NULL
            AND ${first}::date > honored.passing_date)
        AND EXISTS (SELECT 1 FROM legacy_tree_members AS admin WHERE admin.tree_id = fp.legacy_tree_id
          AND admin.user_id = ${user.id} AND admin.role IN ('owner', 'admin'))
      RETURNING fp.id
    `;
  } else if (sourceType === "user") {
    rows = await sql`
      UPDATE users AS target SET birth_date = ${first}::date, updated_at = ${new Date().toISOString()}
      WHERE target.id = ${sourceId} AND target.share_birthday AND target.share_birthday_year
        AND (${first}::date IS NULL OR target.birth_year IS NULL OR EXTRACT(YEAR FROM ${first}::date) = target.birth_year)
        AND (${first}::date IS NULL OR target.memorial_date IS NULL OR ${first}::date <= target.memorial_date)
        AND (${first}::date IS NOT DISTINCT FROM target.birth_date OR NOT EXISTS (
          SELECT 1 FROM family_tree_milestones m
          JOIN legacy_tree_members member ON member.tree_id = m.tree_id AND member.user_id = m.user_id
          WHERE m.user_id = target.id AND m.kind = 'birthday'
        ))
        AND EXISTS (
          SELECT 1 FROM legacy_tree_members admin
          JOIN legacy_tree_members member ON member.tree_id = admin.tree_id AND member.user_id = target.id
          WHERE admin.tree_id = ${treeId} AND admin.user_id = ${user.id}
            AND admin.role IN ('owner', 'admin') AND member.allow_milestone_admin
        )
      RETURNING target.id
    `;
  } else if (sourceType === "future") {
    rows = await sql`
      UPDATE future_moment_makers AS f SET expected_birth_date = ${first}::date,
        updated_at = ${new Date().toISOString()}
      WHERE f.id = ${sourceId} AND f.legacy_tree_id = ${treeId} AND f.status = 'awaiting-claim' AND f.archived_at IS NULL
        AND EXISTS (SELECT 1 FROM legacy_tree_members AS admin WHERE admin.tree_id = f.legacy_tree_id
          AND admin.user_id = ${user.id} AND admin.role IN ('owner', 'admin'))
      RETURNING f.id
    `;
  } else if (sourceType === "connection") {
    rows = await sql`
      UPDATE connected_lives AS cl SET anniversary_date = ${first}::date,
        updated_at = ${new Date().toISOString()}
      WHERE cl.id = ${sourceId} AND cl.status = 'accepted'
        AND EXISTS (SELECT 1 FROM legacy_tree_members AS admin WHERE admin.tree_id = ${treeId}
          AND admin.user_id = ${user.id} AND admin.role IN ('owner', 'admin'))
        AND EXISTS (SELECT 1 FROM legacy_tree_members AS m JOIN users AS u ON u.id = m.user_id
          WHERE m.tree_id = ${treeId} AND m.user_id = cl.owner_user_id AND u.share_anniversary)
        AND EXISTS (SELECT 1 FROM legacy_tree_members AS m JOIN users AS u ON u.id = m.user_id
          WHERE m.tree_id = ${treeId} AND m.user_id = cl.connected_user_id AND u.share_anniversary)
      RETURNING cl.id
    `;
  } else {
    return { error: "Choose a valid family record." };
  }
  if (rows.length === 0) return { error: "This record cannot be updated. Check access, consent, and any recorded years." };
  revalidatePath("/family-calendar");
  revalidatePath("/legacy-tree");
  revalidatePath("/dashboard");
  return { success: "Family dates saved." };
}

export async function addRelationshipMilestone(
  _state: CalendarActionState, form: FormData,
): Promise<CalendarActionState> {
  const user = await requireUser();
  const treeId = field(form, "treeId");
  const connectionId = field(form, "sourceId");
  const title = field(form, "title");
  const date = optionalDate(form, "date");
  if (!treeId || !connectionId || !title || title.length > 120 || !date) {
    return { error: "Enter a milestone title and valid date." };
  }
  const sql = getSql();
  const rows = await sql`
    INSERT INTO family_relationship_milestones (id, connection_id, title, event_date, repeats_yearly)
    SELECT ${randomUUID()}, cl.id, ${title}, ${date}::date, ${form.get("repeatsYearly") === "on"}
    FROM connected_lives AS cl
    WHERE cl.id = ${connectionId} AND cl.status = 'accepted'
      AND EXISTS (SELECT 1 FROM legacy_tree_members AS admin WHERE admin.tree_id = ${treeId}
        AND admin.user_id = ${user.id} AND admin.role IN ('owner', 'admin'))
      AND EXISTS (SELECT 1 FROM legacy_tree_members AS m JOIN users AS u ON u.id = m.user_id
        WHERE m.tree_id = ${treeId} AND m.user_id = cl.owner_user_id AND u.share_relationship_milestones)
      AND EXISTS (SELECT 1 FROM legacy_tree_members AS m JOIN users AS u ON u.id = m.user_id
        WHERE m.tree_id = ${treeId} AND m.user_id = cl.connected_user_id AND u.share_relationship_milestones)
    RETURNING id
  `;
  if (rows.length === 0) return { error: "Both members must share milestones, and you must be a tree owner or admin." };
  revalidatePath("/family-calendar");
  revalidatePath("/legacy-tree");
  revalidatePath("/dashboard");
  return { success: "Relationship milestone added." };
}
