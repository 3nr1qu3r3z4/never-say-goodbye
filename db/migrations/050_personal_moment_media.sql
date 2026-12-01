BEGIN;

-- Install media authorization atomically with relationship binding in 052.
INSERT INTO schema_migrations (version) VALUES ('050_personal_moment_media')
ON CONFLICT (version) DO NOTHING;
COMMIT;
