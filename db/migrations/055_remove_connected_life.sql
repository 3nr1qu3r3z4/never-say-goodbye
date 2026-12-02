BEGIN;

ALTER TABLE personal_moment_recipients
  ADD COLUMN IF NOT EXISTS preserved_after_connection_removal BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE family_relationship_milestones
  DROP CONSTRAINT IF EXISTS family_relationship_milestones_connection_id_fkey;
ALTER TABLE family_relationship_milestones ALTER COLUMN connection_id DROP NOT NULL;
ALTER TABLE family_relationship_milestones
  ADD CONSTRAINT family_relationship_milestones_connection_id_fkey
  FOREIGN KEY (connection_id) REFERENCES connected_lives(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION personal_moment_recipient_has_access(p_moment TEXT, p_viewer TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM personal_moment_recipients r JOIN moments m ON m.id = r.moment_id
    WHERE m.id = p_moment AND r.recipient_user_id = p_viewer AND m.user_id <> p_viewer
      AND m.kind = 'personal' AND m.audience = 'private' AND m.archived_at IS NULL
      AND m.access_code_hash IS NULL
      AND m.content_json::jsonb <@ '["written", "photo", "voice", "video"]'::jsonb
      AND (
        (r.relationship_kind = 'connection' AND (r.preserved_after_connection_removal OR EXISTS (
          SELECT 1 FROM connected_lives c WHERE c.status = 'accepted'
            AND (r.relationship_id IS NULL OR c.id = r.relationship_id)
            AND ((c.owner_user_id = m.user_id AND c.connected_user_id = p_viewer)
              OR (c.connected_user_id = m.user_id AND c.owner_user_id = p_viewer)))))
        OR (r.relationship_kind = 'family' AND EXISTS (
          SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members b ON a.tree_id = b.tree_id
          WHERE a.user_id = m.user_id AND b.user_id = p_viewer
            AND (r.relationship_id IS NULL OR a.tree_id = r.relationship_id)))
      )
  );
$$;

CREATE OR REPLACE FUNCTION invalidate_cannot_open_until_assignments()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF OLD.status = 'accepted' AND (NEW.status <> 'accepted'
      OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
      OR NEW.connected_user_id IS DISTINCT FROM OLD.connected_user_id) THEN
    UPDATE cannot_open_until_settings s
    SET recipient_user_id = NULL, connection_id = NULL, updated_at = clock_timestamp()
    FROM moments m WHERE m.id = s.moment_id AND (
      (m.user_id = OLD.owner_user_id AND (
        s.intended_user_id = OLD.connected_user_id OR s.recipient_user_id = OLD.connected_user_id
        OR EXISTS (SELECT 1 FROM cannot_open_until_claims c
          WHERE c.moment_id = s.moment_id AND c.claimant_user_id = OLD.connected_user_id
            AND c.status IN ('pending', 'approved') AND c.recipient_kind = s.recipient_kind
            AND c.recipient_id = COALESCE(s.future_recipient_id, s.placeholder_recipient_id))))
      OR (m.user_id = OLD.connected_user_id AND (
        s.intended_user_id = OLD.owner_user_id OR s.recipient_user_id = OLD.owner_user_id
        OR EXISTS (SELECT 1 FROM cannot_open_until_claims c
          WHERE c.moment_id = s.moment_id AND c.claimant_user_id = OLD.owner_user_id
            AND c.status IN ('pending', 'approved') AND c.recipient_kind = s.recipient_kind
            AND c.recipient_id = COALESCE(s.future_recipient_id, s.placeholder_recipient_id)))));
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION remove_connected_life(p_connection_id TEXT, p_actor_id TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE connection connected_lives%ROWTYPE;
BEGIN
  SELECT * INTO connection FROM connected_lives
    WHERE id = p_connection_id AND status = 'accepted'
      AND p_actor_id IN (owner_user_id, connected_user_id)
    FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;

  UPDATE personal_moment_recipients r
  SET preserved_after_connection_removal = TRUE, relationship_id = NULL
  FROM moments m
  WHERE r.moment_id = m.id AND r.relationship_kind = 'connection'
    AND (r.relationship_id IS NULL OR r.relationship_id = connection.id)
    AND ((m.user_id = connection.owner_user_id AND r.recipient_user_id = connection.connected_user_id)
      OR (m.user_id = connection.connected_user_id AND r.recipient_user_id = connection.owner_user_id));

  DELETE FROM connected_lives WHERE id = connection.id;
  RETURN TRUE;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('055_remove_connected_life')
ON CONFLICT (version) DO NOTHING;
COMMIT;
