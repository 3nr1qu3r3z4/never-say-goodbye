BEGIN;

-- The original preview migration broadened access; retain Phase 1 rules until 052.
INSERT INTO schema_migrations (version) VALUES ('049_personal_moment_current_relationships')
ON CONFLICT (version) DO NOTHING;
COMMIT;
