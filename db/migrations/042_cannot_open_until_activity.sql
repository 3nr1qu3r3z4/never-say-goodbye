BEGIN;

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (
  type IN (
    'connected_lives_request', 'connected_lives_accepted', 'connected_lives_declined',
    'legacy_tree_request', 'private_moment_access_request',
    'future_moment_maker_invitation', 'family_placeholder_request',
    'cannot_open_until_received'
  )
);

CREATE OR REPLACE FUNCTION notify_time_capsule_recipient()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_now TEXT := clock_timestamp()::text;
BEGIN
  IF NEW.status <> 'active' OR NEW.recipient_user_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'active'
      AND OLD.recipient_user_id IS NOT DISTINCT FROM NEW.recipient_user_id THEN
    RETURN NEW;
  END IF;
  INSERT INTO notifications
    (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id,
     message, read_at, created_at, updated_at)
  SELECT gen_random_uuid()::text, NEW.recipient_user_id, m.user_id,
    'cannot_open_until_received', 'moment', m.id,
    'Someone left you a Cannot Open Until™ Moment', NULL, v_now, v_now
  FROM moments m WHERE m.id = NEW.moment_id AND m.kind = 'cannot-open-until'
  ON CONFLICT (recipient_user_id, type, related_entity_type, related_entity_id)
  DO UPDATE SET id = EXCLUDED.id, actor_user_id = EXCLUDED.actor_user_id,
    read_at = NULL, created_at = EXCLUDED.created_at, updated_at = EXCLUDED.updated_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS cannot_open_until_recipient_activity ON cannot_open_until_settings;
CREATE TRIGGER cannot_open_until_recipient_activity
  AFTER INSERT OR UPDATE ON cannot_open_until_settings
  FOR EACH ROW EXECUTE FUNCTION notify_time_capsule_recipient();

INSERT INTO schema_migrations (version) VALUES ('042_cannot_open_until_activity')
ON CONFLICT (version) DO NOTHING;
COMMIT;
