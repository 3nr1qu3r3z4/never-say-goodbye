BEGIN;

DO $$
DECLARE
  existing_tables INTEGER;
BEGIN
  IF current_setting('nsg.preview_schema_repair', TRUE) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Preview schema repair requires explicit session opt-in';
  END IF;

  IF current_setting('neon.project_id', TRUE) IS DISTINCT FROM 'shy-brook-35803031'
    OR current_setting('neon.branch_id', TRUE) IS DISTINCT FROM 'br-dry-term-be0pijp7'
    OR current_database() <> 'neondb' THEN
    RAISE EXCEPTION 'Preview schema repair is restricted to the approved Neon database';
  END IF;

  SELECT count(*) INTO existing_tables
  FROM unnest(ARRAY[
    'admin_account_restrictions',
    'admin_account_actions',
    'admin_account_warnings',
    'membership_allowances',
    'membership_history'
  ]) AS name
  WHERE to_regclass('public.' || name) IS NOT NULL;

  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '080_preview_admin_schema') THEN
    IF existing_tables <> 5 THEN
      RAISE EXCEPTION 'Preview admin schema marker exists but required tables are missing';
    END IF;
    RETURN;
  END IF;

  IF existing_tables <> 0 THEN
    RAISE EXCEPTION 'Existing admin tables require individual schema review before this migration';
  END IF;

  CREATE TABLE admin_account_restrictions (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    state TEXT NOT NULL CHECK (state IN ('suspended', 'banned')),
    reason TEXT NOT NULL,
    expires_at TIMESTAMPTZ,
    updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
  );

  CREATE TABLE admin_account_actions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    target_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    reason TEXT,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
  );

  CREATE TABLE admin_account_warnings (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    target_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    issued_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    message TEXT NOT NULL,
    notify_member BOOLEAN NOT NULL DEFAULT FALSE,
    acknowledged_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
  );

  CREATE TABLE membership_allowances (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    photos INTEGER,
    stories INTEGER,
    audio_moments INTEGER,
    videos INTEGER,
    cannot_open_until INTEGER,
    future_moment_makers INTEGER,
    updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
  );

  CREATE TABLE membership_history (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    previous_membership TEXT NOT NULL,
    new_membership TEXT NOT NULL,
    actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
  );

  INSERT INTO schema_migrations (version) VALUES ('080_preview_admin_schema');
END;
$$;

COMMIT;
