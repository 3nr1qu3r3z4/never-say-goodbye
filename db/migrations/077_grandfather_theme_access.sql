BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS theme_access_grandfathered BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '077_grandfather_theme_access') THEN
    UPDATE users SET theme_access_grandfathered = TRUE;
    INSERT INTO schema_migrations (version) VALUES ('077_grandfather_theme_access');
  END IF;
END;
$$;

COMMIT;
