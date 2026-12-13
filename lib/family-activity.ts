import "server-only";

import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import { getSql } from "@/lib/db";
import { getCalendarEvents } from "@/lib/family-calendar-data";
import { datedCalendarMilestones, occurrences, type CalendarEvent } from "@/lib/family-calendar";
import { getTreeMilestones } from "@/lib/tree-milestones-data";

export type TimeCapsuleActivity = {
  id: string;
  momentId: string;
  createdAt: string;
  readAt: string | null;
};

export type FamilyFeedActivity = {
  id: string;
  type: "cannot_open_until_received" | "connected_lives_request" | "connected_lives_accepted" |
    "connected_lives_declined" | "family_shout_out" | "family_update" | "shared_moment" | "personal_moment_received" |
    "family_calendar_event";
  entityId: string;
  createdAt: string;
  message: string;
  actorName: string;
  actorNameIsFallback: boolean;
  treeId: string | null;
  eventId: string | null;
  eventDate: string | null;
};

export type TodayFamilyCalendarEvent = CalendarEvent & { treeId: string; occurrenceKey: string };

export async function getTodayFamilyCalendarEvents(userId: string): Promise<TodayFamilyCalendarEvent[]> {
  const sql = getSql();
  const [tree] = await sql`
    SELECT t.id FROM legacy_trees t
    JOIN legacy_tree_members member ON member.tree_id = t.id AND member.user_id = ${userId}
    WHERE t.owner_user_id = ${userId}
    ORDER BY t.name, t.id LIMIT 1
  ` as { id: string }[];
  if (!tree) return [];
  const today = new Date().toISOString().slice(0, 10);
  const [events, milestones] = await Promise.all([
    getCalendarEvents(userId, tree.id), getTreeMilestones(userId, tree.id),
  ]);
  return occurrences([...events, ...datedCalendarMilestones(milestones)], today, today)
    .map((event) => ({ ...event, treeId: tree.id, occurrenceKey: JSON.stringify([tree.id, event.id, today]) }));
}

export async function getUnreadFamilyFeedActivity(userId: string): Promise<FamilyFeedActivity[]> {
  const sql = getSql();
  const calendarEvents = await getTodayFamilyCalendarEvents(userId);
  const calendarByKey = new Map(calendarEvents.map((event) => [event.occurrenceKey, event]));
  const calendarKeys = Array.from(calendarByKey.keys());
  if (calendarKeys.length) {
    await sql`
      INSERT INTO notifications
        (id, recipient_user_id, type, related_entity_type, related_entity_id, message, created_at, updated_at)
      SELECT gen_random_uuid()::text, ${userId}, 'family_calendar_event', 'family_calendar_occurrence',
        occurrence.key, '', clock_timestamp()::text, clock_timestamp()::text
      FROM unnest(${calendarKeys}::text[]) AS occurrence(key)
      WHERE EXISTS (
        SELECT 1 FROM legacy_trees tree JOIN legacy_tree_members member ON member.tree_id = tree.id
        WHERE tree.owner_user_id = ${userId} AND member.user_id = ${userId}
          AND tree.id = ${calendarEvents[0].treeId}
      )
      ON CONFLICT (recipient_user_id, type, related_entity_type, related_entity_id) DO NOTHING
    `;
  }
  const rows = await sql`
    SELECT n.id, n.type, n.related_entity_id AS "entityId", n.created_at AS "createdAt",
      n.message, COALESCE(NULLIF(BTRIM(actor.display_name), ''), 'Someone') AS "actorName",
      (NULLIF(BTRIM(actor.display_name), '') IS NULL) AS "actorNameIsFallback",
      COALESCE(b.tree_id, e.tree_id) AS "treeId", e.event_id AS "eventId",
      e.occurrence_date::text AS "eventDate"
    FROM notifications n
    LEFT JOIN users actor ON actor.id = n.actor_user_id
    LEFT JOIN family_bulletins b ON n.type = 'family_shout_out'
      AND n.related_entity_type = 'family_bulletin' AND b.id = n.related_entity_id
    LEFT JOIN family_event_updates e ON n.type = 'family_update'
      AND n.related_entity_type = 'family_event_update' AND e.id = n.related_entity_id
    LEFT JOIN moments m ON n.type IN ('shared_moment', 'cannot_open_until_received', 'personal_moment_received')
      AND n.related_entity_type = 'moment' AND m.id = n.related_entity_id
    LEFT JOIN users author ON author.id = m.user_id
    LEFT JOIN connected_lives cl ON n.type IN ('connected_lives_request', 'connected_lives_accepted', 'connected_lives_declined')
      AND n.related_entity_type = 'connected_lives' AND cl.id = n.related_entity_id
    WHERE n.recipient_user_id = ${userId} AND n.read_at IS NULL AND (
      (n.type = 'family_shout_out' AND b.id IS NOT NULL AND EXISTS (
        SELECT 1 FROM legacy_tree_members member WHERE member.tree_id = b.tree_id AND member.user_id = ${userId}))
      OR (n.type = 'family_update' AND e.id IS NOT NULL AND EXISTS (
        SELECT 1 FROM legacy_tree_members member WHERE member.tree_id = e.tree_id AND member.user_id = ${userId}))
      OR (n.type = 'family_calendar_event' AND n.related_entity_type = 'family_calendar_occurrence'
        AND n.related_entity_id = ANY(${calendarKeys}::text[]) AND EXISTS (
          SELECT 1 FROM legacy_trees tree JOIN legacy_tree_members member ON member.tree_id = tree.id
          WHERE tree.id = ${calendarEvents[0]?.treeId ?? null} AND tree.owner_user_id = ${userId} AND member.user_id = ${userId}))
      OR (n.type = 'cannot_open_until_received' AND ${cannotOpenUntilEnabled(userId)}
        AND m.kind = 'cannot-open-until' AND m.archived_at IS NULL AND EXISTS (
          SELECT 1 FROM cannot_open_until_settings s WHERE s.moment_id = m.id
            AND s.status = 'active' AND s.recipient_user_id = ${userId}))
      OR (n.type = 'personal_moment_received' AND m.user_id = n.actor_user_id
        AND personal_moment_recipient_has_access(m.id, ${userId}))
      OR (n.type = 'connected_lives_request' AND n.created_at >= (
          SELECT to_char(applied_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
          FROM schema_migrations WHERE version = '043_family_feed_activity') AND cl.status = 'pending'
        AND cl.connected_user_id = ${userId} AND cl.owner_user_id = n.actor_user_id)
      OR (n.type = 'connected_lives_accepted' AND n.created_at >= (
          SELECT to_char(applied_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
          FROM schema_migrations WHERE version = '043_family_feed_activity') AND cl.status = 'accepted'
        AND cl.owner_user_id = ${userId} AND cl.connected_user_id = n.actor_user_id)
      OR (n.type = 'connected_lives_declined' AND n.created_at >= (
          SELECT to_char(applied_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
          FROM schema_migrations WHERE version = '043_family_feed_activity') AND cl.status = 'declined'
        AND cl.owner_user_id = ${userId} AND cl.connected_user_id = n.actor_user_id)
      OR (n.type = 'shared_moment' AND m.kind = 'shared' AND m.archived_at IS NULL
        AND m.access_code_hash IS NULL AND m.user_id = n.actor_user_id
        AND (
          EXISTS (SELECT 1 FROM connected_lives c WHERE c.status = 'accepted'
            AND ((c.owner_user_id = m.user_id AND c.connected_user_id = ${userId})
              OR (c.connected_user_id = m.user_id AND c.owner_user_id = ${userId})))
          OR EXISTS (SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members v ON a.tree_id = v.tree_id
            WHERE a.user_id = m.user_id AND v.user_id = ${userId})
        ) AND (
          (m.audience = 'public' AND author.discoverability IN ('searchable', 'public') AND author.public_shared_moments)
          OR (m.audience = 'connections' AND EXISTS (
            SELECT 1 FROM connected_lives c WHERE c.status = 'accepted'
              AND ((c.owner_user_id = m.user_id AND c.connected_user_id = ${userId})
                OR (c.connected_user_id = m.user_id AND c.owner_user_id = ${userId}))))
          OR (m.audience = 'family' AND EXISTS (
            SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members v ON a.tree_id = v.tree_id
              WHERE a.user_id = m.user_id AND v.user_id = ${userId}))
        ))
    ) ORDER BY n.created_at DESC, n.id DESC
  ` as FamilyFeedActivity[];
  const treeIds = Array.from(new Set(rows.filter((item) => item.type === "family_update" && item.treeId).map((item) => item.treeId!)));
  const eventLists = await Promise.all(treeIds.map(async (treeId) => {
    const [events, milestones] = await Promise.all([getCalendarEvents(userId, treeId), getTreeMilestones(userId, treeId)]);
    return [treeId, [...events, ...datedCalendarMilestones(milestones)]] as [string, CalendarEvent[]];
  }));
  const eventsByTree = new Map(eventLists);
  return rows.flatMap((item) => {
    if (item.type === "family_calendar_event") {
      const event = calendarByKey.get(item.entityId);
      return event ? [{ ...item, message: event.title, treeId: event.treeId, eventId: event.id, eventDate: event.date }] : [];
    }
    if (item.type !== "family_update") return [item];
    if (!item.treeId || !item.eventId || !item.eventDate) return [];
    return occurrences(eventsByTree.get(item.treeId) ?? [], item.eventDate, item.eventDate)
      .some((event) => event.id === item.eventId) ? [item] : [];
  });
}

export async function getTimeCapsuleActivity(userId: string, momentId: string | null = null) {
  if (!cannotOpenUntilEnabled(userId)) return [];
  const sql = getSql();
  return await sql`
    WITH eligible AS (
      SELECT n.id, n.related_entity_id AS "momentId", n.created_at AS "createdAt",
        n.read_at AS "readAt",
        row_number() OVER (PARTITION BY (n.read_at IS NULL) ORDER BY n.created_at DESC, n.id DESC) AS position
      FROM notifications n
      JOIN cannot_open_until_settings s ON s.moment_id = n.related_entity_id
      JOIN moments m ON m.id = s.moment_id
      WHERE n.recipient_user_id = ${userId} AND n.type = 'cannot_open_until_received'
        AND n.related_entity_type = 'moment'
        AND s.status = 'active' AND s.recipient_user_id = ${userId}
        AND m.kind = 'cannot-open-until' AND m.archived_at IS NULL
        AND (${momentId}::text IS NULL OR m.id = ${momentId})
    )
    SELECT id, "momentId", "createdAt", "readAt" FROM eligible
    WHERE "readAt" IS NULL OR position <= 5
    ORDER BY "createdAt" DESC, id DESC
  ` as TimeCapsuleActivity[];
}
