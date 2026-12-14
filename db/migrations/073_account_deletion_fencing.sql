BEGIN;

CREATE FUNCTION prevent_pending_deletion_content_write() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  old_user TEXT;
  new_user TEXT;
  old_moment TEXT;
  new_moment TEXT;
  owner_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'moments' THEN
    IF TG_OP <> 'INSERT' THEN old_user := OLD.user_id; old_moment := OLD.id; END IF;
    IF TG_OP <> 'DELETE' THEN new_user := NEW.user_id; new_moment := NEW.id; END IF;
  ELSIF TG_TABLE_NAME IN ('moment_audio', 'moment_videos') THEN
    IF TG_OP <> 'INSERT' THEN old_user := OLD.user_id; old_moment := OLD.moment_id; END IF;
    IF TG_OP <> 'DELETE' THEN new_user := NEW.user_id; new_moment := NEW.moment_id; END IF;
  ELSE
    IF TG_OP <> 'INSERT' THEN old_moment := OLD.moment_id; END IF;
    IF TG_OP <> 'DELETE' THEN new_moment := NEW.moment_id; END IF;
  END IF;
  FOR owner_id IN
    SELECT DISTINCT id FROM (
      SELECT old_user AS id UNION ALL SELECT new_user
      UNION ALL SELECT m.user_id FROM moments m WHERE m.id IN (old_moment, new_moment)
      UNION ALL SELECT r.recipient_user_id FROM retained_moment_deliveries r
        WHERE r.moment_id IN (old_moment, new_moment)
    ) owners WHERE id IS NOT NULL ORDER BY id
  LOOP
    PERFORM 1 FROM users WHERE id = owner_id FOR SHARE;
    IF EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = owner_id)
      AND current_setting('nsg.account_deletion_user', TRUE) IS DISTINCT FROM owner_id THEN
      RAISE EXCEPTION 'Account deletion blocks content changes';
    END IF;
  END LOOP;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER moments_deletion_fence BEFORE INSERT OR UPDATE OR DELETE ON moments
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_content_write();
CREATE TRIGGER audio_deletion_fence BEFORE INSERT OR UPDATE OR DELETE ON moment_audio
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_content_write();
CREATE TRIGGER videos_deletion_fence BEFORE INSERT OR UPDATE OR DELETE ON moment_videos
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_content_write();
CREATE TRIGGER personal_recipients_deletion_fence BEFORE INSERT OR UPDATE OR DELETE ON personal_moment_recipients
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_content_write();
CREATE TRIGGER capsule_settings_deletion_fence BEFORE INSERT OR UPDATE OR DELETE ON cannot_open_until_settings
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_content_write();

CREATE FUNCTION prevent_pending_deletion_user_update() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = OLD.id)
    AND current_setting('nsg.account_deletion_user', TRUE) IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Account deletion blocks account changes';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER users_deletion_fence BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_user_update();

CREATE OR REPLACE FUNCTION request_account_deletion(p_user TEXT, p_session_hash TEXT, p_password_hash TEXT)
RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE
  request_id UUID;
BEGIN
  PERFORM 1 FROM users WHERE id = p_user AND account_status = 'active'
    AND password_hash = p_password_hash FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM sessions WHERE user_id = p_user AND token_hash = p_session_hash
      AND expires_at::timestamptz > clock_timestamp()
  ) THEN
    RAISE EXCEPTION 'Account deletion authentication is unavailable';
  END IF;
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

INSERT INTO schema_migrations (version) VALUES ('073_account_deletion_fencing')
ON CONFLICT (version) DO NOTHING;
COMMIT;
