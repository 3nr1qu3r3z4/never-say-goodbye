BEGIN;

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (
  type IN (
    'connected_lives_request', 'connected_lives_accepted', 'connected_lives_declined',
    'legacy_tree_request', 'private_moment_access_request',
    'future_moment_maker_invitation', 'family_placeholder_request',
    'cannot_open_until_received', 'family_shout_out', 'family_update', 'shared_moment',
    'personal_moment_received'
  )
);

CREATE TABLE IF NOT EXISTS personal_moment_recipients (
  moment_id TEXT PRIMARY KEY REFERENCES moments(id) ON DELETE CASCADE,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  relationship_kind TEXT NOT NULL CHECK (relationship_kind IN ('connection', 'family'))
);
CREATE INDEX IF NOT EXISTS personal_moment_recipients_user_idx ON personal_moment_recipients(recipient_user_id);

CREATE OR REPLACE FUNCTION lock_personal_moment_draft(p_owner TEXT, p_draft TEXT, p_payload TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  item drafts%ROWTYPE;
BEGIN
  SELECT * INTO item FROM drafts WHERE id = p_draft AND user_id = p_owner FOR UPDATE;
  IF NOT FOUND OR item.kind <> 'personal' OR item.access_code_hash IS NOT NULL
      OR item.payload_json IS DISTINCT FROM p_payload THEN
    RAISE EXCEPTION 'Personal draft changed';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION personal_moment_recipient_has_access(p_moment TEXT, p_viewer TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM personal_moment_recipients r JOIN moments m ON m.id = r.moment_id
    WHERE m.id = p_moment AND r.recipient_user_id = p_viewer AND m.user_id <> p_viewer
      AND m.kind = 'personal' AND m.audience = 'private' AND m.archived_at IS NULL
      AND m.access_code_hash IS NULL
      AND m.content_json::jsonb <@ '["written"]'::jsonb
      AND COALESCE(m.details_json::jsonb ->> 'photoData', '') = ''
      AND NOT EXISTS (SELECT 1 FROM moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached')
      AND NOT EXISTS (SELECT 1 FROM moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached')
      AND (
        (r.relationship_kind = 'connection' AND EXISTS (
          SELECT 1 FROM connected_lives c WHERE c.status = 'accepted'
            AND ((c.owner_user_id = m.user_id AND c.connected_user_id = p_viewer)
              OR (c.connected_user_id = m.user_id AND c.owner_user_id = p_viewer))))
        OR (r.relationship_kind = 'family' AND EXISTS (
          SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members b ON a.tree_id = b.tree_id
          WHERE a.user_id = m.user_id AND b.user_id = p_viewer))
      )
  );
$$;

CREATE OR REPLACE FUNCTION deliver_personal_moment(p_owner TEXT, p_moment TEXT, p_kind TEXT, p_recipient TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM moments m WHERE m.id = p_moment AND m.user_id = p_owner
    AND m.kind = 'personal' AND m.audience = 'private' AND m.archived_at IS NULL
    AND m.access_code_hash IS NULL AND m.content_json::jsonb <@ '["written"]'::jsonb
    AND COALESCE(m.details_json::jsonb ->> 'photoData', '') = ''
    AND NOT EXISTS (SELECT 1 FROM moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached')
    AND NOT EXISTS (SELECT 1 FROM moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached')
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Personal Moment is unavailable'; END IF;
  IF p_recipient IS NULL OR p_recipient = p_owner THEN RAISE EXCEPTION 'Personal recipient is unavailable'; END IF;
  IF p_kind = 'connection' THEN
    PERFORM 1 FROM connected_lives c WHERE c.status = 'accepted'
      AND ((c.owner_user_id = p_owner AND c.connected_user_id = p_recipient)
        OR (c.connected_user_id = p_owner AND c.owner_user_id = p_recipient))
      LIMIT 1 FOR SHARE;
  ELSIF p_kind = 'family' THEN
    PERFORM 1 FROM legacy_tree_members a JOIN legacy_tree_members b ON b.tree_id = a.tree_id
      WHERE a.user_id = p_owner AND b.user_id = p_recipient
      LIMIT 1 FOR SHARE OF a, b;
  ELSE
    RAISE EXCEPTION 'Personal recipient is unavailable';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Personal recipient is unavailable'; END IF;
  INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind)
    VALUES (p_moment, p_recipient, p_kind);
  INSERT INTO notifications
    (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id, message, created_at, updated_at)
    VALUES (gen_random_uuid()::text, p_recipient, p_owner, 'personal_moment_received', 'moment',
      p_moment, '', clock_timestamp()::text, clock_timestamp()::text);
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('045_personal_moment_recipients')
ON CONFLICT (version) DO NOTHING;
COMMIT;
