BEGIN;

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (
  type IN (
    'connected_lives_request', 'connected_lives_accepted', 'connected_lives_declined',
    'legacy_tree_request', 'private_moment_access_request',
    'future_moment_maker_invitation', 'family_placeholder_request',
    'cannot_open_until_received', 'family_shout_out', 'family_update', 'shared_moment'
  )
);

CREATE OR REPLACE FUNCTION notify_family_feed_tree_activity()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  activity_type TEXT;
  entity_type TEXT;
BEGIN
  IF TG_TABLE_NAME = 'family_bulletins' THEN
    activity_type := 'family_shout_out';
    entity_type := 'family_bulletin';
  ELSE
    activity_type := 'family_update';
    entity_type := 'family_event_update';
  END IF;
  INSERT INTO notifications
    (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id,
     message, created_at, updated_at)
  SELECT gen_random_uuid()::text, member.user_id, NEW.author_user_id, activity_type,
    entity_type, NEW.id, '', clock_timestamp()::text, clock_timestamp()::text
  FROM legacy_tree_members member
  WHERE member.tree_id = NEW.tree_id AND member.user_id <> NEW.author_user_id
  ON CONFLICT (recipient_user_id, type, related_entity_type, related_entity_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS family_bulletin_activity ON family_bulletins;
CREATE TRIGGER family_bulletin_activity AFTER INSERT ON family_bulletins
  FOR EACH ROW EXECUTE FUNCTION notify_family_feed_tree_activity();
DROP TRIGGER IF EXISTS family_event_update_activity ON family_event_updates;
CREATE TRIGGER family_event_update_activity AFTER INSERT ON family_event_updates
  FOR EACH ROW EXECUTE FUNCTION notify_family_feed_tree_activity();

CREATE OR REPLACE FUNCTION notify_family_feed_shared_moment()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.kind <> 'shared' OR NEW.archived_at IS NOT NULL OR NEW.access_code_hash IS NOT NULL
      OR NEW.audience = 'private' THEN RETURN NEW; END IF;
  INSERT INTO notifications
    (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id,
     message, created_at, updated_at)
  SELECT gen_random_uuid()::text, viewer.id, NEW.user_id, 'shared_moment', 'moment',
    NEW.id, '', clock_timestamp()::text, clock_timestamp()::text
  FROM users viewer
  JOIN users author ON author.id = NEW.user_id
  WHERE viewer.id <> NEW.user_id
    AND (
      EXISTS (SELECT 1 FROM connected_lives cl WHERE cl.status = 'accepted'
        AND ((cl.owner_user_id = NEW.user_id AND cl.connected_user_id = viewer.id)
          OR (cl.connected_user_id = NEW.user_id AND cl.owner_user_id = viewer.id)))
      OR EXISTS (SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members b ON a.tree_id = b.tree_id
        WHERE a.user_id = NEW.user_id AND b.user_id = viewer.id)
    )
    AND (
      (NEW.audience = 'public' AND author.discoverability IN ('searchable', 'public')
        AND author.public_shared_moments)
      OR (NEW.audience = 'connections' AND EXISTS (
        SELECT 1 FROM connected_lives cl WHERE cl.status = 'accepted'
          AND ((cl.owner_user_id = NEW.user_id AND cl.connected_user_id = viewer.id)
            OR (cl.connected_user_id = NEW.user_id AND cl.owner_user_id = viewer.id))))
      OR (NEW.audience = 'family' AND EXISTS (
        SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members b ON a.tree_id = b.tree_id
        WHERE a.user_id = NEW.user_id AND b.user_id = viewer.id))
    )
  ON CONFLICT (recipient_user_id, type, related_entity_type, related_entity_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS shared_moment_activity ON moments;
CREATE TRIGGER shared_moment_activity AFTER INSERT ON moments
  FOR EACH ROW EXECUTE FUNCTION notify_family_feed_shared_moment();

INSERT INTO schema_migrations (version) VALUES ('043_family_feed_activity')
ON CONFLICT (version) DO NOTHING;
COMMIT;
