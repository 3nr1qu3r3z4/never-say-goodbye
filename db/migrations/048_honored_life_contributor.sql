BEGIN;

ALTER TABLE honored_lives ADD COLUMN IF NOT EXISTS contributor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;

INSERT INTO schema_migrations (version) VALUES ('048_honored_life_contributor')
ON CONFLICT (version) DO NOTHING;
COMMIT;
