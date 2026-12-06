BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_language VARCHAR(2) NOT NULL DEFAULT 'en'
  CHECK (preferred_language IN ('en', 'es'));

INSERT INTO schema_migrations (version) VALUES ('060_preferred_language')
ON CONFLICT (version) DO NOTHING;

COMMIT;
