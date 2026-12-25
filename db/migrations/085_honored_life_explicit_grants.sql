BEGIN;

ALTER TABLE honored_lives ADD COLUMN IF NOT EXISTS contributor_display_name_snapshot TEXT;
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS detached_honored_life BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE family_placeholders ALTER COLUMN created_by_user_id DROP NOT NULL;
DO $$
DECLARE
  creator_column SMALLINT;
  constraint_name TEXT;
BEGIN
  SELECT attnum INTO STRICT creator_column FROM pg_attribute
    WHERE attrelid = 'family_placeholders'::regclass AND attname = 'created_by_user_id' AND NOT attisdropped;
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'family_placeholders'::regclass AND contype = 'f'
      AND conkey @> ARRAY[creator_column] AND (confrelid <> 'users'::regclass OR cardinality(conkey) <> 1)
  ) THEN
    RAISE EXCEPTION 'Unexpected family placeholder creator foreign key';
  END IF;
  FOR constraint_name IN
    SELECT conname FROM pg_constraint WHERE conrelid = 'family_placeholders'::regclass AND contype = 'f'
      AND confrelid = 'users'::regclass AND conkey = ARRAY[creator_column]
  LOOP
    EXECUTE format('ALTER TABLE family_placeholders DROP CONSTRAINT %I', constraint_name);
  END LOOP;
END;
$$;
ALTER TABLE family_placeholders ADD CONSTRAINT family_placeholders_created_by_user_id_fkey
  FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION preserve_honored_life_before_placeholder_delete()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM honored_lives WHERE family_placeholder_id = OLD.id)
    AND EXISTS (SELECT 1 FROM legacy_trees WHERE id = OLD.legacy_tree_id)
    AND (OLD.created_by_user_id IS NULL OR EXISTS (SELECT 1 FROM users WHERE id = OLD.created_by_user_id))
    AND EXISTS (
    SELECT 1 FROM legacy_tree_members WHERE tree_id = OLD.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = OLD.id
    UNION ALL
    SELECT 1 FROM family_placeholders WHERE legacy_tree_id = OLD.legacy_tree_id AND id <> OLD.id AND line_partner_type = 'placeholder' AND line_partner_id = OLD.id
    UNION ALL
    SELECT 1 FROM future_moment_makers WHERE legacy_tree_id = OLD.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Cannot remove a tree entry while others are positioned relative to it';
  END IF;
  UPDATE honored_lives SET
    name = COALESCE(name, OLD.name), relationship = COALESCE(relationship, OLD.relationship),
    birth_date = CASE WHEN name IS NULL THEN OLD.birth_date ELSE birth_date END,
    birth_year = CASE WHEN name IS NULL THEN OLD.birth_year ELSE birth_year END,
    death_year = CASE WHEN name IS NULL THEN OLD.death_year ELSE death_year END,
    memorial_date = CASE WHEN name IS NULL THEN OLD.memorial_date ELSE memorial_date END,
    detached_notes = OLD.notes, detached_notes_visible = COALESCE(contributor_user_id = OLD.created_by_user_id, FALSE),
    show_on_tree = FALSE
  WHERE family_placeholder_id = OLD.id;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION prevent_detached_honored_life_recipient()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  unavailable BOOLEAN;
BEGIN
  IF NEW.recipient_kind = 'placeholder' AND NEW.status = 'active' THEN
    SELECT detached_honored_life INTO unavailable FROM family_placeholders
      WHERE id = NEW.placeholder_recipient_id FOR SHARE;
    IF unavailable THEN RAISE EXCEPTION 'Recipient is unavailable'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_detached_honored_life_recipient ON cannot_open_until_settings;
CREATE TRIGGER prevent_detached_honored_life_recipient
  BEFORE INSERT OR UPDATE OF recipient_kind, placeholder_recipient_id, status ON cannot_open_until_settings
  FOR EACH ROW EXECUTE FUNCTION prevent_detached_honored_life_recipient();

CREATE TABLE IF NOT EXISTS honored_life_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  honored_life_id TEXT NOT NULL,
  live_honored_life_id TEXT REFERENCES honored_lives(id) ON DELETE SET NULL,
  grantor_account_id TEXT NOT NULL,
  recipient_account_id TEXT NOT NULL,
  grantor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  recipient_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  grantor_display_name TEXT NOT NULL,
  recipient_display_name TEXT NOT NULL,
  permission TEXT NOT NULL CHECK (permission IN ('view', 'edit_content')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  revoked_at TIMESTAMPTZ,
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL)),
  CHECK (live_honored_life_id IS NULL OR live_honored_life_id = honored_life_id),
  CHECK (grantor_user_id IS NULL OR grantor_user_id = grantor_account_id),
  CHECK (recipient_user_id IS NULL OR recipient_user_id = recipient_account_id),
  CHECK (status <> 'active' OR live_honored_life_id IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS honored_life_grants_active_recipient_idx
  ON honored_life_grants (honored_life_id, recipient_user_id)
  WHERE status = 'active' AND recipient_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS honored_life_grants_recipient_idx ON honored_life_grants (recipient_user_id)
  WHERE status = 'active';

CREATE OR REPLACE FUNCTION grant_honored_life_access(p_life TEXT, p_grantor TEXT, p_username TEXT, p_permission TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE
  recipient TEXT;
  grantor_name TEXT;
  recipient_name TEXT;
  existing_permission TEXT;
BEGIN
  IF p_permission NOT IN ('view', 'edit_content') THEN
    RAISE EXCEPTION 'Unsupported Honored Life permission';
  END IF;
  SELECT id INTO recipient FROM users
    WHERE lower(username) = lower(p_username) AND account_status = 'active';
  IF recipient IS NULL OR recipient = p_grantor THEN RETURN FALSE; END IF;

  PERFORM 1 FROM users WHERE id IN (p_grantor, recipient) ORDER BY id FOR SHARE;
  SELECT display_name INTO grantor_name FROM users WHERE id = p_grantor AND account_status = 'active';
  SELECT display_name INTO recipient_name FROM users WHERE id = recipient AND account_status = 'active';
  IF grantor_name IS NULL OR recipient_name IS NULL OR EXISTS (
    SELECT 1 FROM account_deletion_requests WHERE user_id IN (p_grantor, recipient)
  ) THEN RETURN FALSE; END IF;
  PERFORM 1 FROM honored_lives WHERE id = p_life AND contributor_user_id = p_grantor FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;

  SELECT permission INTO existing_permission FROM honored_life_grants
    WHERE honored_life_id = p_life AND recipient_user_id = recipient AND status = 'active'
    FOR UPDATE;
  IF existing_permission = p_permission THEN RETURN TRUE; END IF;
  UPDATE honored_life_grants SET status = 'revoked', revoked_at = clock_timestamp()
    WHERE honored_life_id = p_life AND recipient_user_id = recipient AND status = 'active';
  INSERT INTO honored_life_grants
    (honored_life_id, live_honored_life_id, grantor_account_id, recipient_account_id,
      grantor_user_id, recipient_user_id, grantor_display_name, recipient_display_name, permission)
    VALUES (p_life, p_life, p_grantor, recipient, p_grantor, recipient, grantor_name, recipient_name, p_permission);
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION revoke_honored_life_access(p_grant UUID, p_grantor TEXT, p_life TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE
  life_id TEXT;
BEGIN
  PERFORM 1 FROM users WHERE id = p_grantor AND account_status = 'active' FOR SHARE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = p_grantor) THEN RETURN FALSE; END IF;
  SELECT honored_life_id INTO life_id FROM honored_life_grants WHERE id = p_grant AND honored_life_id = p_life;
  PERFORM 1 FROM honored_lives WHERE id = life_id AND contributor_user_id = p_grantor FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  UPDATE honored_life_grants SET status = 'revoked', revoked_at = clock_timestamp()
    WHERE id = p_grant AND grantor_user_id = p_grantor AND status = 'active';
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION prepare_account_deletion_cleanup(p_request UUID)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  request account_deletion_requests%ROWTYPE;
  job_count INTEGER;
BEGIN
  SELECT * INTO request FROM account_deletion_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account deletion request not found'; END IF;
  IF request.local_cleanup_at IS NOT NULL THEN
    SELECT count(*) INTO job_count FROM account_deletion_media_jobs WHERE request_id = p_request;
    RETURN job_count;
  END IF;
  PERFORM 1 FROM users WHERE id = request.user_id AND account_status = 'inactive' FOR UPDATE;
  IF NOT FOUND OR request.preservation_completed_at IS NULL
    OR EXISTS (SELECT 1 FROM sessions WHERE user_id = request.user_id) THEN
    RAISE EXCEPTION 'Account deletion cleanup prerequisites are unavailable';
  END IF;
  LOCK TABLE honored_lives, family_placeholders, legacy_trees, legacy_tree_members, honored_life_grants
    IN SHARE ROW EXCLUSIVE MODE;
  IF EXISTS (
    SELECT 1
    FROM honored_lives h
    JOIN family_placeholders p ON p.id = h.family_placeholder_id
    JOIN legacy_trees t ON t.id = p.legacy_tree_id
    WHERE (h.contributor_user_id = request.user_id OR p.created_by_user_id = request.user_id
      OR t.owner_user_id = request.user_id)
      AND (t.owner_user_id <> request.user_id OR EXISTS (
        SELECT 1 FROM legacy_tree_members m
        WHERE m.tree_id = t.id AND m.user_id <> request.user_id
      ))
      AND NOT (h.contributor_user_id IS NOT DISTINCT FROM request.user_id
        AND EXISTS (SELECT 1 FROM honored_life_grants g WHERE g.honored_life_id = h.id
          AND g.status = 'active' AND g.recipient_user_id IS NOT NULL)
        AND ((t.owner_user_id <> request.user_id)
          OR (t.owner_user_id = request.user_id AND NOT EXISTS (
            SELECT 1 FROM legacy_tree_members m WHERE m.tree_id = t.id AND m.user_id <> request.user_id
          ))))
  ) THEN
    RAISE EXCEPTION 'Account deletion requires review of shared Honored Lives' USING ERRCODE = 'NSG01';
  END IF;

  PERFORM set_config('nsg.account_deletion_user', request.user_id, TRUE);

  INSERT INTO account_deletion_media_jobs (request_id, media_kind, media_id, pathname, state)
  WITH media AS (
    SELECT 'audio'::TEXT AS kind, id, user_id, moment_id, pathname FROM moment_audio
    UNION ALL
    SELECT 'video'::TEXT, id, user_id, moment_id, pathname FROM moment_videos
  ), candidates AS (
    SELECT * FROM media x WHERE
      account_deletion_owns_moment(request.user_id, x.moment_id)
      OR x.user_id = request.user_id
  )
  SELECT request.id, c.kind, c.id, c.pathname, CASE WHEN EXISTS (
    SELECT 1 FROM media other WHERE other.pathname = c.pathname
      AND (other.kind, other.id) <> (c.kind, c.id)
      AND NOT account_deletion_owns_moment(request.user_id, other.moment_id)
      AND other.user_id IS DISTINCT FROM request.user_id
  ) THEN 'shared_reference' ELSE 'pending' END
  FROM candidates c;
  GET DIAGNOSTICS job_count = ROW_COUNT;

  INSERT INTO account_deletion_upload_tombstones (pathname)
  SELECT pathname FROM moment_audio WHERE state = 'pending'
    AND (user_id = request.user_id OR account_deletion_owns_moment(request.user_id, moment_id))
  UNION
  SELECT pathname FROM moment_videos WHERE state = 'pending'
    AND (user_id = request.user_id OR account_deletion_owns_moment(request.user_id, moment_id))
  ON CONFLICT (pathname) DO NOTHING;

  DELETE FROM cannot_open_until_settings s
    WHERE account_deletion_owns_moment(request.user_id, s.moment_id);
  DELETE FROM moment_audio a USING account_deletion_media_jobs j
    WHERE j.request_id = request.id AND j.media_kind = 'audio' AND j.media_id = a.id;
  DELETE FROM moment_videos v USING account_deletion_media_jobs j
    WHERE j.request_id = request.id AND j.media_kind = 'video' AND j.media_id = v.id;
  UPDATE moment_audio SET user_id = NULL WHERE user_id = request.user_id;
  UPDATE moment_videos SET user_id = NULL WHERE user_id = request.user_id;
  DELETE FROM moments m WHERE account_deletion_owns_moment(request.user_id, m.id);
  DELETE FROM connected_lives_invitations
    WHERE inviter_user_id = request.user_id OR recipient_user_id = request.user_id;
  DELETE FROM connected_lives
    WHERE owner_user_id = request.user_id OR connected_user_id = request.user_id
      OR relationship_subject_user_id = request.user_id;
  UPDATE honored_life_grants SET status = 'revoked', revoked_at = clock_timestamp()
    WHERE recipient_user_id = request.user_id AND status = 'active';
  UPDATE family_placeholders p SET detached_honored_life = TRUE
    FROM honored_lives h, legacy_trees t
    WHERE h.family_placeholder_id = p.id AND t.id = p.legacy_tree_id
      AND t.owner_user_id <> request.user_id AND h.contributor_user_id = request.user_id
      AND EXISTS (SELECT 1 FROM honored_life_grants g
        WHERE g.honored_life_id = h.id AND g.status = 'active' AND g.recipient_user_id IS NOT NULL);
  UPDATE honored_lives h SET
    contributor_display_name_snapshot = u.display_name, contributor_user_id = NULL,
    family_placeholder_id = NULL, show_on_tree = FALSE,
    detached_notes = NULL, detached_notes_visible = FALSE
  FROM users u WHERE u.id = request.user_id AND h.contributor_user_id = request.user_id
    AND EXISTS (SELECT 1 FROM honored_life_grants g
      WHERE g.honored_life_id = h.id AND g.status = 'active' AND g.recipient_user_id IS NOT NULL);
  DELETE FROM honored_lives WHERE contributor_user_id = request.user_id;
  UPDATE family_placeholders p SET created_by_user_id = NULL
    FROM legacy_trees t WHERE t.id = p.legacy_tree_id
      AND t.owner_user_id <> request.user_id AND p.created_by_user_id = request.user_id;
  DELETE FROM family_calendar_events WHERE creator_user_id = request.user_id;
  DELETE FROM legacy_trees WHERE owner_user_id = request.user_id;
  DELETE FROM legacy_tree_members WHERE user_id = request.user_id;
  DELETE FROM drafts WHERE user_id = request.user_id;
  DELETE FROM notifications WHERE recipient_user_id = request.user_id OR actor_user_id = request.user_id;
  DELETE FROM password_reset_tokens WHERE user_id = request.user_id;
  DELETE FROM account_email_change_requests WHERE user_id = request.user_id;
  UPDATE users SET email = 'deleted+' || request.id::TEXT || '@example.invalid',
    username = 'deleted_' || replace(request.id::TEXT, '-', ''),
    password_hash = 'disabled:' || request.id::TEXT,
    first_name = 'Deleted', middle_name = NULL, last_name = 'Account', display_name = 'Deleted Account',
    profile_photo_data = NULL, bio = '', descriptor_one = '', descriptor_two = '', descriptor_three = '',
    birthplace = NULL, location = NULL, personal_motto = NULL, birth_date = NULL, birth_year = NULL,
    memorial_date = NULL, share_birthday = FALSE, share_birthday_year = FALSE,
    share_anniversary = FALSE, share_memorial_date = FALSE, share_relationship_milestones = FALSE,
    public_profile_photo = FALSE, public_profile_bio = FALSE, public_birthplace = FALSE,
    public_location = FALSE, public_shared_moments = FALSE, public_connected_lives = FALSE,
    public_legacy_tree = FALSE, public_future_moment_makers = FALSE, public_personal_moments = FALSE
  WHERE id = request.user_id;

  UPDATE account_deletion_requests SET local_cleanup_at = clock_timestamp() WHERE id = request.id;
  RETURN job_count;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('085_honored_life_explicit_grants')
ON CONFLICT (version) DO NOTHING;
COMMIT;
