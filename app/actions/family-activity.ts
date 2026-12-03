"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import { getSql } from "@/lib/db";
import { getUnreadFamilyFeedActivity } from "@/lib/family-activity";

export async function markFamilyFeedActivityRead(notificationId: string) {
  const user = await requireUser();
  if (typeof notificationId !== "string" || !notificationId || notificationId.length > 200) {
    throw new Error("Invalid family activity.");
  }
  const eligible = await getUnreadFamilyFeedActivity(user.id);
  const item = eligible.find((activity) => activity.id === notificationId);
  if (!item) return;
  const sql = getSql();
  await sql`
    UPDATE notifications n SET read_at = clock_timestamp()::text, updated_at = clock_timestamp()::text
    WHERE n.id = ${notificationId} AND n.recipient_user_id = ${user.id} AND n.read_at IS NULL AND (
      (n.type = 'family_shout_out' AND EXISTS (
        SELECT 1 FROM family_bulletins b JOIN legacy_tree_members member
          ON member.tree_id = b.tree_id AND member.user_id = ${user.id}
        WHERE n.related_entity_type = 'family_bulletin' AND b.id = n.related_entity_id))
      OR (n.type = 'family_update' AND EXISTS (
        SELECT 1 FROM family_event_updates e JOIN legacy_tree_members member
          ON member.tree_id = e.tree_id AND member.user_id = ${user.id}
        WHERE n.related_entity_type = 'family_event_update' AND e.id = n.related_entity_id))
      OR (n.type = 'family_calendar_event' AND n.related_entity_type = 'family_calendar_occurrence'
        AND n.related_entity_id = ${item.entityId} AND EXISTS (
          SELECT 1 FROM legacy_trees tree JOIN legacy_tree_members member ON member.tree_id = tree.id
          WHERE tree.id = ${item.treeId} AND tree.owner_user_id = ${user.id} AND member.user_id = ${user.id}))
      OR (n.type = 'personal_moment_received' AND n.related_entity_type = 'moment'
        AND EXISTS (SELECT 1 FROM moments m WHERE m.id = n.related_entity_id
          AND m.user_id = n.actor_user_id AND personal_moment_recipient_has_access(m.id, ${user.id})))
      OR (n.type IN ('connected_lives_request', 'connected_lives_accepted', 'connected_lives_declined')
        AND n.related_entity_type = 'connected_lives' AND EXISTS (
          SELECT 1 FROM connected_lives cl WHERE cl.id = n.related_entity_id AND (
            (n.type = 'connected_lives_request' AND cl.status = 'pending'
              AND cl.connected_user_id = ${user.id} AND cl.owner_user_id = n.actor_user_id)
            OR (n.type = 'connected_lives_accepted' AND cl.status = 'accepted'
              AND cl.owner_user_id = ${user.id} AND cl.connected_user_id = n.actor_user_id)
            OR (n.type = 'connected_lives_declined' AND cl.status = 'declined'
              AND cl.owner_user_id = ${user.id} AND cl.connected_user_id = n.actor_user_id))))
      OR (n.type = 'shared_moment' AND n.related_entity_type = 'moment' AND EXISTS (
        SELECT 1 FROM moments m JOIN users author ON author.id = m.user_id
        WHERE m.id = n.related_entity_id AND m.kind = 'shared' AND m.archived_at IS NULL
          AND m.access_code_hash IS NULL AND m.user_id = n.actor_user_id AND (
            EXISTS (SELECT 1 FROM connected_lives c WHERE c.status = 'accepted'
              AND ((c.owner_user_id = m.user_id AND c.connected_user_id = ${user.id})
                OR (c.connected_user_id = m.user_id AND c.owner_user_id = ${user.id})))
            OR EXISTS (SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members v ON a.tree_id = v.tree_id
              WHERE a.user_id = m.user_id AND v.user_id = ${user.id})
          ) AND (
            (m.audience = 'public' AND author.discoverability IN ('searchable', 'public') AND author.public_shared_moments)
            OR (m.audience = 'connections' AND EXISTS (
              SELECT 1 FROM connected_lives c WHERE c.status = 'accepted'
              AND ((c.owner_user_id = m.user_id AND c.connected_user_id = ${user.id})
                OR (c.connected_user_id = m.user_id AND c.owner_user_id = ${user.id}))))
            OR (m.audience = 'family' AND EXISTS (
              SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members v ON a.tree_id = v.tree_id
              WHERE a.user_id = m.user_id AND v.user_id = ${user.id})))))
    )
  `;
  revalidatePath("/dashboard");
  revalidatePath("/connected-lives");
}

export async function markTimeCapsuleActivityRead(notificationId: string) {
  const user = await requireUser();
  if (!cannotOpenUntilEnabled(user.id)) throw new Error("Cannot Open Until access is unavailable.");
  if (typeof notificationId !== "string" || !notificationId || notificationId.length > 200) {
    throw new Error("Invalid family activity.");
  }
  const sql = getSql();
  await sql`
    UPDATE notifications n SET read_at = clock_timestamp()::text, updated_at = clock_timestamp()::text
    WHERE n.id = ${notificationId} AND n.recipient_user_id = ${user.id}
      AND n.type = 'cannot_open_until_received' AND n.related_entity_type = 'moment'
      AND n.read_at IS NULL AND EXISTS (
        SELECT 1 FROM cannot_open_until_settings s JOIN moments m ON m.id = s.moment_id
        WHERE s.moment_id = n.related_entity_id AND s.status = 'active'
          AND s.recipient_user_id = ${user.id}
          AND m.kind = 'cannot-open-until' AND m.archived_at IS NULL
      )
  `;
  revalidatePath("/dashboard");
}
