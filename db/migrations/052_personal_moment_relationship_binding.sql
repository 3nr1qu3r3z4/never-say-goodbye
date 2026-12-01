BEGIN;

ALTER TABLE personal_moment_recipients ADD COLUMN IF NOT EXISTS relationship_id TEXT;

CREATE OR REPLACE FUNCTION personal_moment_recipient_has_access(p_moment TEXT, p_viewer TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM personal_moment_recipients r JOIN moments m ON m.id = r.moment_id
    WHERE m.id = p_moment AND r.recipient_user_id = p_viewer AND m.user_id <> p_viewer
      AND m.kind = 'personal' AND m.audience = 'private' AND m.archived_at IS NULL
      AND m.access_code_hash IS NULL
      AND m.content_json::jsonb <@ '["written", "photo", "voice", "video"]'::jsonb
      AND (
        (r.relationship_kind = 'connection' AND EXISTS (
          SELECT 1 FROM connected_lives c WHERE c.status = 'accepted'
            AND (r.relationship_id IS NULL OR c.id = r.relationship_id)
            AND ((c.owner_user_id = m.user_id AND c.connected_user_id = p_viewer)
              OR (c.connected_user_id = m.user_id AND c.owner_user_id = p_viewer))))
        OR (r.relationship_kind = 'family' AND EXISTS (
          SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members b ON a.tree_id = b.tree_id
          WHERE a.user_id = m.user_id AND b.user_id = p_viewer
            AND (r.relationship_id IS NULL OR a.tree_id = r.relationship_id)))
      )
  );
$$;

CREATE OR REPLACE FUNCTION deliver_personal_moment(p_owner TEXT, p_moment TEXT, p_kind TEXT, p_recipient TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  selected_relationship_id TEXT;
BEGIN
  PERFORM 1 FROM moments m WHERE m.id = p_moment AND m.user_id = p_owner
    AND m.kind = 'personal' AND m.audience = 'private' AND m.archived_at IS NULL
    AND m.access_code_hash IS NULL
    AND m.content_json::jsonb <@ '["written", "photo", "voice", "video"]'::jsonb
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Personal Moment is unavailable'; END IF;
  IF p_recipient IS NULL OR p_recipient = p_owner THEN RAISE EXCEPTION 'Personal recipient is unavailable'; END IF;
  IF p_kind = 'connection' THEN
    SELECT c.id INTO selected_relationship_id FROM connected_lives c WHERE c.status = 'accepted'
      AND ((c.owner_user_id = p_owner AND c.connected_user_id = p_recipient)
        OR (c.connected_user_id = p_owner AND c.owner_user_id = p_recipient))
      ORDER BY c.id LIMIT 1 FOR SHARE;
  ELSIF p_kind = 'family' THEN
    SELECT a.tree_id INTO selected_relationship_id FROM legacy_tree_members a
      JOIN legacy_tree_members b ON b.tree_id = a.tree_id
      WHERE a.user_id = p_owner AND b.user_id = p_recipient
      ORDER BY a.tree_id LIMIT 1 FOR SHARE OF a, b;
  ELSE
    RAISE EXCEPTION 'Personal recipient is unavailable';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Personal recipient is unavailable'; END IF;
  INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind, relationship_id)
    VALUES (p_moment, p_recipient, p_kind, selected_relationship_id);
  INSERT INTO notifications
    (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id, message, created_at, updated_at)
    VALUES (gen_random_uuid()::text, p_recipient, p_owner, 'personal_moment_received', 'moment',
      p_moment, '', clock_timestamp()::text, clock_timestamp()::text);
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('052_personal_moment_relationship_binding')
ON CONFLICT (version) DO NOTHING;
COMMIT;
