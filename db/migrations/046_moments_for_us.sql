BEGIN;

ALTER TABLE moment_videos ADD COLUMN IF NOT EXISTS uploaded_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS moments_for_us_mutes (
  viewer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ,
  PRIMARY KEY (viewer_user_id, author_user_id),
  CHECK (viewer_user_id <> author_user_id)
);

INSERT INTO schema_migrations (version) VALUES ('046_moments_for_us')
ON CONFLICT (version) DO NOTHING;
COMMIT;
