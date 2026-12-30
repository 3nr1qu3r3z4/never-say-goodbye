import "server-only";

import { getSql } from "@/lib/db";

export type PlaceholderMatch = {
  connectionId: string;
  memberName: string;
  placeholders: { id: string; name: string; relationship: string; treeName: string }[];
};

export async function findConnectedLivesPlaceholderMatches(userId: string): Promise<PlaceholderMatch[]> {
  const rows = await getSql()`
    SELECT c.id AS "connectionId", other.display_name AS "memberName",
      p.id, p.name, p.relationship, tree.name AS "treeName"
    FROM connected_lives c
    JOIN users actor ON actor.id = ${userId} AND actor.account_status = 'active'
    JOIN users other ON other.id = CASE WHEN c.owner_user_id = ${userId}
      THEN c.connected_user_id ELSE c.owner_user_id END
      AND other.account_status = 'active'
    JOIN family_placeholders p ON p.legacy_tree_id IS NOT NULL
      AND NOT p.anonymized_tree_member AND p.claimed_at IS NULL
    JOIN legacy_trees tree ON tree.id = p.legacy_tree_id
    JOIN legacy_tree_members member ON member.tree_id = tree.id AND member.user_id = ${userId}
    WHERE c.status = 'accepted' AND (c.owner_user_id = ${userId} OR c.connected_user_id = ${userId})
      AND (p.created_by_user_id = ${userId} OR (
        tree.owner_user_id = ${userId} AND member.role = 'owner'
        AND NOT EXISTS (SELECT 1 FROM honored_lives h WHERE h.family_placeholder_id = p.id AND NOT h.show_on_tree)
      ))
      AND NOT EXISTS (
        SELECT 1 FROM connected_lives_placeholder_decisions d
        WHERE d.actor_user_id = ${userId} AND d.connection_id = c.id
      )
      AND NOT EXISTS (
        SELECT 1 FROM connected_lives_placeholder_replacements r
        WHERE r.placeholder_id = p.id AND r.active
      )
      AND lower(regexp_replace(regexp_replace(p.name, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '[[:space:]]+', ' ', 'g'))
        = lower(regexp_replace(regexp_replace(other.display_name, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '[[:space:]]+', ' ', 'g'))
    ORDER BY other.display_name, c.id, tree.name, p.name, p.id
  ` as { connectionId: string; memberName: string; id: string; name: string; relationship: string; treeName: string }[];
  const groups = new Map<string, PlaceholderMatch>();
  for (const row of rows) {
    let group = groups.get(row.connectionId);
    if (!group) {
      group = { connectionId: row.connectionId, memberName: row.memberName, placeholders: [] };
      groups.set(row.connectionId, group);
    }
    group.placeholders.push({ id: row.id, name: row.name, relationship: row.relationship, treeName: row.treeName });
  }
  return [...groups.values()];
}
