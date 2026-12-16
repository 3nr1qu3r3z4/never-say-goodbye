BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS pending_signups (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  details JSONB NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (clock_timestamp() + INTERVAL '7 days')
);
CREATE INDEX IF NOT EXISTS pending_signups_email_idx ON pending_signups (email, created_at DESC);
CREATE INDEX IF NOT EXISTS pending_signups_expiry_idx ON pending_signups (expires_at);

CREATE TABLE IF NOT EXISTS signup_verification_limits (
  key_hash TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  attempt_count INTEGER NOT NULL DEFAULT 1
);

CREATE OR REPLACE FUNCTION activate_pending_signup(p_token_hash TEXT, p_password_hash TEXT, p_tree_id TEXT)
RETURNS TABLE(user_id TEXT, user_email TEXT) LANGUAGE plpgsql AS $$
DECLARE pending pending_signups%ROWTYPE; verified_at TIMESTAMPTZ; created_text TEXT;
BEGIN
  SELECT * INTO pending FROM pending_signups
    WHERE token_hash = p_token_hash AND password_hash = p_password_hash FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  verified_at := clock_timestamp();
  IF pending.token_expires_at <= verified_at OR pending.expires_at <= verified_at THEN RETURN; END IF;
  created_text := to_char(verified_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');

  INSERT INTO users (
    id, email, username, password_hash, first_name, middle_name, last_name,
    display_name, display_style, membership, discoverability, featured,
    birth_date, share_birthday, preferred_language, email_verified_at, created_at, updated_at
  ) VALUES (
    pending.id, pending.email, pending.username, pending.password_hash,
    pending.details->>'firstName', NULLIF(pending.details->>'middleName', ''),
    pending.details->>'lastName', pending.details->>'displayName',
    pending.details->>'displayStyle', 'free', pending.details->>'discoverability',
    (pending.details->>'featured')::boolean, NULLIF(pending.details->>'birthDate', '')::date,
    COALESCE(NULLIF(pending.details->>'birthDate', '') IS NOT NULL, FALSE),
    pending.details->>'preferredLanguage', verified_at, created_text, created_text
  );
  INSERT INTO beta_access_reviews (user_id, status) VALUES (pending.id, 'not-grandfathered');
  INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
    VALUES (p_tree_id, pending.id, pending.details->>'treeName', created_text, created_text);
  INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
    VALUES (p_tree_id, pending.id, 'owner', created_text);
  DELETE FROM pending_signups WHERE id = pending.id;
  RETURN QUERY SELECT pending.id, pending.email;
END;
$$;

CREATE OR REPLACE FUNCTION confirm_account_email_change(p_user TEXT, p_token_hash TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE account_row users%ROWTYPE; request_row account_email_change_requests%ROWTYPE;
BEGIN
  SELECT * INTO account_row FROM users WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  SELECT * INTO request_row FROM account_email_change_requests
    WHERE user_id = p_user AND token_hash = p_token_hash AND expires_at > clock_timestamp() FOR UPDATE;
  IF NOT FOUND OR account_row.account_status <> 'active' OR account_row.email IS DISTINCT FROM request_row.old_email
      OR account_row.password_hash IS DISTINCT FROM request_row.password_hash THEN RETURN FALSE; END IF;
  UPDATE users SET email = request_row.new_email, email_verified_at = clock_timestamp(),
    updated_at = clock_timestamp() WHERE id = p_user;
  DELETE FROM account_email_change_requests WHERE user_id = p_user;
  DELETE FROM password_reset_tokens WHERE user_id = p_user;
  DELETE FROM sessions WHERE user_id = p_user;
  RETURN TRUE;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('078_signup_email_verification')
ON CONFLICT (version) DO NOTHING;

COMMIT;
