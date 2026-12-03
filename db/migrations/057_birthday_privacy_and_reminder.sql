BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS share_birthday_year BOOLEAN NOT NULL DEFAULT TRUE;
UPDATE users SET share_birthday_year = FALSE
WHERE birth_date IS NULL AND birth_year IS NULL
  AND NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '057_birthday_privacy_and_reminder');
ALTER TABLE users ALTER COLUMN share_birthday_year SET DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS birthday_reminder_dismissed_at TIMESTAMPTZ;

INSERT INTO schema_migrations (version) VALUES ('057_birthday_privacy_and_reminder')
ON CONFLICT (version) DO NOTHING;
COMMIT;
