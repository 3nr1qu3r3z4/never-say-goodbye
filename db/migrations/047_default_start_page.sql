BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS default_start_page TEXT NOT NULL DEFAULT 'moments-for-us'
  CHECK (default_start_page IN ('moments-for-us', 'my-legacy', 'family-tree'));

INSERT INTO schema_migrations (version) VALUES ('047_default_start_page')
ON CONFLICT (version) DO NOTHING;
COMMIT;
