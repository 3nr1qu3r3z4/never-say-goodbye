BEGIN;

CREATE TABLE IF NOT EXISTS cannot_open_until_inactivity (
  moment_id TEXT PRIMARY KEY REFERENCES moments(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  duration_days INTEGER NOT NULL CHECK (duration_days IN (30, 60, 90, 180)),
  activated_at TIMESTAMPTZ NOT NULL,
  last_login_evaluated_at TIMESTAMPTZ NOT NULL,
  deadline_at TIMESTAMPTZ NOT NULL,
  paused_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS cannot_open_until_inactivity_notices (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  moment_id TEXT NOT NULL REFERENCES moments(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('approaching', 'final', 'released')),
  cycle_deadline TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  claimed_at TIMESTAMPTZ,
  claim_token TEXT,
  attempted_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  discarded_at TIMESTAMPTZ,
  UNIQUE (moment_id, user_id, kind, cycle_deadline)
);

CREATE INDEX IF NOT EXISTS cannot_open_until_inactivity_due_idx
  ON cannot_open_until_inactivity (deadline_at)
  WHERE enabled AND released_at IS NULL AND paused_at IS NULL;

CREATE TABLE IF NOT EXISTS account_email_change_attempts (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  attempted_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS account_email_change_requests (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  old_email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  new_email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL
);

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
  UPDATE users SET email = request_row.new_email, updated_at = clock_timestamp() WHERE id = p_user;
  DELETE FROM account_email_change_requests WHERE user_id = p_user;
  DELETE FROM password_reset_tokens WHERE user_id = p_user;
  DELETE FROM sessions WHERE user_id = p_user;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION release_inactive_time_capsules(p_owner TEXT)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE item RECORD; released_count INTEGER := 0; recipient TEXT; released_time TIMESTAMPTZ;
BEGIN
  PERFORM 1 FROM users WHERE id = p_owner AND account_status = 'active' FOR UPDATE;
  IF NOT FOUND THEN RETURN 0; END IF;
  FOR item IN
    SELECT p.moment_id, p.deadline_at
    FROM cannot_open_until_inactivity p
    JOIN moments m ON m.id = p.moment_id AND m.user_id = p.owner_user_id
    WHERE p.owner_user_id = p_owner AND p.enabled AND p.released_at IS NULL
      AND p.paused_at IS NULL AND p.deadline_at <= clock_timestamp()
      AND m.archived_at IS NULL AND m.kind = 'cannot-open-until'
      AND EXISTS (SELECT 1 FROM cannot_open_until_inactivity_notices n
        WHERE n.moment_id = p.moment_id AND n.user_id = p.owner_user_id
          AND n.kind = 'approaching' AND n.cycle_deadline = p.deadline_at AND n.attempted_at IS NOT NULL)
      AND EXISTS (SELECT 1 FROM cannot_open_until_inactivity_notices n
        WHERE n.moment_id = p.moment_id AND n.user_id = p.owner_user_id
          AND n.kind = 'final' AND n.cycle_deadline = p.deadline_at AND n.attempted_at IS NOT NULL)
    ORDER BY p.moment_id FOR UPDATE OF m, p
  LOOP
    released_time := clock_timestamp();
    UPDATE cannot_open_until_settings s
      SET manual_released_at = released_time, updated_at = released_time
      WHERE s.moment_id = item.moment_id AND s.status = 'active'
        AND s.manual_released_at IS NULL AND s.unlock_at > released_time
      RETURNING s.recipient_user_id INTO recipient;
    IF FOUND THEN
      UPDATE cannot_open_until_inactivity SET released_at = released_time WHERE moment_id = item.moment_id;
      INSERT INTO cannot_open_until_inactivity_notices (moment_id, user_id, kind, cycle_deadline)
        VALUES (item.moment_id, p_owner, 'approaching', item.deadline_at),
               (item.moment_id, p_owner, 'final', item.deadline_at),
               (item.moment_id, p_owner, 'released', item.deadline_at)
        ON CONFLICT DO NOTHING;
      IF recipient IS NOT NULL AND recipient <> p_owner THEN
        INSERT INTO cannot_open_until_inactivity_notices (moment_id, user_id, kind, cycle_deadline)
          VALUES (item.moment_id, recipient, 'released', item.deadline_at)
          ON CONFLICT DO NOTHING;
      END IF;
      released_count := released_count + 1;
    END IF;
  END LOOP;
  RETURN released_count;
END;
$$;

CREATE OR REPLACE FUNCTION notify_inactivity_recipient()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.recipient_user_id IS NOT NULL AND NEW.recipient_user_id IS DISTINCT FROM OLD.recipient_user_id THEN
    INSERT INTO cannot_open_until_inactivity_notices (moment_id, user_id, kind, cycle_deadline)
      SELECT p.moment_id, NEW.recipient_user_id, 'released', p.deadline_at
      FROM cannot_open_until_inactivity p
      WHERE p.moment_id = NEW.moment_id AND p.released_at IS NOT NULL
      ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS cannot_open_until_inactivity_recipient_notice ON cannot_open_until_settings;
CREATE TRIGGER cannot_open_until_inactivity_recipient_notice
  AFTER UPDATE OF recipient_user_id ON cannot_open_until_settings FOR EACH ROW
  EXECUTE FUNCTION notify_inactivity_recipient();

CREATE OR REPLACE FUNCTION record_inactivity_login(p_owner TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE login_time TIMESTAMPTZ;
BEGIN
  PERFORM 1 FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable'; END IF;
  login_time := clock_timestamp();
  UPDATE cannot_open_until_inactivity
    SET last_login_evaluated_at = login_time,
        deadline_at = login_time + make_interval(days => duration_days),
        paused_at = CASE WHEN paused_at IS NULL THEN NULL ELSE login_time END
    WHERE owner_user_id = p_owner AND enabled AND released_at IS NULL
      AND (paused_at IS NOT NULL OR deadline_at > login_time);
END;
$$;

CREATE OR REPLACE FUNCTION configure_time_capsule_inactivity(
  p_owner TEXT, p_moment TEXT, p_duration INTEGER
) RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE changed_at TIMESTAMPTZ;
BEGIN
  IF p_duration IS NOT NULL AND p_duration NOT IN (30, 60, 90, 180) THEN
    RAISE EXCEPTION 'Invalid inactivity duration';
  END IF;
  PERFORM 1 FROM users WHERE id = p_owner AND account_status = 'active' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable'; END IF;
  IF EXISTS (SELECT 1 FROM cannot_open_until_inactivity
    WHERE moment_id = p_moment AND owner_user_id = p_owner AND enabled
      AND paused_at IS NULL AND released_at IS NULL AND deadline_at <= clock_timestamp()) THEN
    RETURN FALSE;
  END IF;
  PERFORM 1 FROM moments m JOIN cannot_open_until_settings s ON s.moment_id = m.id
    WHERE m.id = p_moment AND m.user_id = p_owner AND m.kind = 'cannot-open-until'
      AND (p_duration IS NULL OR m.archived_at IS NULL) AND s.status = 'active'
      AND s.manual_released_at IS NULL AND s.unlock_at > clock_timestamp()
    FOR UPDATE OF m, s;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  IF p_duration IS NULL THEN
    UPDATE cannot_open_until_inactivity SET enabled = FALSE WHERE moment_id = p_moment AND owner_user_id = p_owner;
    RETURN TRUE;
  END IF;
  changed_at := clock_timestamp();
  INSERT INTO cannot_open_until_inactivity
    (moment_id, owner_user_id, enabled, duration_days, activated_at, last_login_evaluated_at, deadline_at)
  VALUES (p_moment, p_owner, TRUE, p_duration, changed_at, changed_at, changed_at + make_interval(days => p_duration))
  ON CONFLICT (moment_id) DO UPDATE SET
    enabled = TRUE, duration_days = EXCLUDED.duration_days, activated_at = EXCLUDED.activated_at,
    last_login_evaluated_at = EXCLUDED.last_login_evaluated_at, deadline_at = EXCLUDED.deadline_at,
    paused_at = NULL, released_at = NULL
  WHERE cannot_open_until_inactivity.owner_user_id = p_owner
    AND cannot_open_until_inactivity.released_at IS NULL;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION pause_inactivity_for_account()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.account_status = 'active' THEN
    UPDATE cannot_open_until_inactivity p
      SET deadline_at = p.deadline_at + (clock_timestamp() - p.paused_at), paused_at = NULL
      FROM moments m WHERE p.owner_user_id = NEW.id AND m.id = p.moment_id
        AND m.archived_at IS NULL AND p.paused_at IS NOT NULL AND p.released_at IS NULL;
  ELSE
    UPDATE cannot_open_until_inactivity
      SET paused_at = clock_timestamp()
      WHERE owner_user_id = NEW.id AND paused_at IS NULL AND released_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_pause_inactivity ON users;
CREATE TRIGGER users_pause_inactivity
  AFTER UPDATE OF account_status ON users FOR EACH ROW
  WHEN (OLD.account_status IS DISTINCT FROM NEW.account_status)
  EXECUTE FUNCTION pause_inactivity_for_account();

CREATE OR REPLACE FUNCTION pause_inactivity_for_archive()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.archived_at IS NOT NULL THEN
    UPDATE cannot_open_until_inactivity SET paused_at = clock_timestamp()
      WHERE moment_id = NEW.id AND paused_at IS NULL AND released_at IS NULL;
  ELSIF EXISTS (SELECT 1 FROM users WHERE id = NEW.user_id AND account_status = 'active') THEN
    UPDATE cannot_open_until_inactivity
      SET deadline_at = deadline_at + (clock_timestamp() - paused_at), paused_at = NULL
      WHERE moment_id = NEW.id AND paused_at IS NOT NULL AND released_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS moments_pause_inactivity ON moments;
CREATE TRIGGER moments_pause_inactivity
  AFTER UPDATE OF archived_at ON moments FOR EACH ROW
  WHEN (OLD.archived_at IS DISTINCT FROM NEW.archived_at)
  EXECUTE FUNCTION pause_inactivity_for_archive();

INSERT INTO schema_migrations (version) VALUES ('066_inactivity_release') ON CONFLICT (version) DO NOTHING;
COMMIT;
