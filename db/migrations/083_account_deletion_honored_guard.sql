BEGIN;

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
  LOCK TABLE honored_lives, family_placeholders, legacy_trees, legacy_tree_members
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

CREATE OR REPLACE FUNCTION request_admin_account_deletion(p_user TEXT)
RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE
  request_id UUID;
BEGIN
  PERFORM 1 FROM users WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account is unavailable'; END IF;
  SELECT id INTO request_id FROM account_deletion_requests WHERE user_id = p_user;
  IF FOUND THEN RETURN request_id; END IF;

  INSERT INTO account_deletion_requests (user_id) VALUES (p_user) RETURNING id INTO request_id;
  PERFORM set_config('nsg.account_deletion_user', p_user, TRUE);
  UPDATE users SET account_status = 'inactive', discoverability = 'private', featured = FALSE
    WHERE id = p_user;
  DELETE FROM sessions WHERE user_id = p_user;
  PERFORM preserve_account_deletion_deliveries(request_id);
  PERFORM prepare_account_deletion_cleanup(request_id);
  RETURN request_id;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('083_account_deletion_honored_guard')
ON CONFLICT (version) DO NOTHING;

COMMIT;
