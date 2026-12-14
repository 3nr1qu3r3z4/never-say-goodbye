BEGIN;

ALTER TABLE account_deletion_requests
  ADD COLUMN state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'processing', 'completed')),
  ADD COLUMN next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  ADD COLUMN last_error_code TEXT;

CREATE FUNCTION prevent_deletion_pending_session() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM users WHERE id = NEW.user_id FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Account is unavailable';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER sessions_block_pending_deletion
  BEFORE INSERT OR UPDATE OF user_id ON sessions
  FOR EACH ROW EXECUTE FUNCTION prevent_deletion_pending_session();

CREATE FUNCTION request_account_deletion(p_user TEXT, p_session_hash TEXT, p_password_hash TEXT)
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
  UPDATE users SET account_status = 'inactive', discoverability = 'private', featured = FALSE
    WHERE id = p_user;
  DELETE FROM sessions WHERE user_id = p_user;
  PERFORM preserve_account_deletion_deliveries(request_id);
  RETURN request_id;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('069_account_deletion_request')
ON CONFLICT (version) DO NOTHING;
COMMIT;
