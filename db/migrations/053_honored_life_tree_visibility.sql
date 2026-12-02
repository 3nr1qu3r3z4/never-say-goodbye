BEGIN;

ALTER TABLE honored_lives ADD COLUMN IF NOT EXISTS show_on_tree BOOLEAN NOT NULL DEFAULT TRUE;

INSERT INTO schema_migrations (version) VALUES ('053_honored_life_tree_visibility')
ON CONFLICT (version) DO NOTHING;

COMMIT;
