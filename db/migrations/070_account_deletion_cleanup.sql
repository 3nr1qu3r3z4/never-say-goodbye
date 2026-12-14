BEGIN;

ALTER TABLE account_deletion_requests ADD COLUMN local_cleanup_at TIMESTAMPTZ;

CREATE TABLE account_deletion_media_jobs (
  request_id UUID NOT NULL REFERENCES account_deletion_requests(id) ON DELETE CASCADE,
  media_kind TEXT NOT NULL CHECK (media_kind IN ('audio', 'video')),
  media_id TEXT NOT NULL,
  pathname TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('pending', 'processing', 'completed', 'shared_reference')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  lease_token UUID,
  lease_expires_at TIMESTAMPTZ,
  last_error_code TEXT,
  PRIMARY KEY (request_id, media_kind, media_id)
);
CREATE INDEX account_deletion_media_jobs_due_idx
  ON account_deletion_media_jobs (next_attempt_at) WHERE state IN ('pending', 'processing');

CREATE TABLE account_deletion_upload_tombstones (
  pathname TEXT PRIMARY KEY,
  state TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'pending', 'processing')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  lease_token UUID,
  lease_expires_at TIMESTAMPTZ
);

CREATE FUNCTION account_deletion_owns_moment(p_user TEXT, p_moment TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM moments m LEFT JOIN retained_moment_deliveries r ON r.moment_id = m.id
    WHERE m.id = p_moment AND (m.user_id = p_user OR (m.user_id IS NULL AND r.recipient_user_id = p_user))
  );
$$;

CREATE FUNCTION prepare_account_deletion_cleanup(p_request UUID)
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
  DELETE FROM honored_lives WHERE contributor_user_id = request.user_id;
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

INSERT INTO schema_migrations (version) VALUES ('070_account_deletion_cleanup')
ON CONFLICT (version) DO NOTHING;
COMMIT;
