BEGIN;

CREATE TABLE IF NOT EXISTS recent_activity_acknowledgments (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, activity_id, occurred_at)
);

INSERT INTO schema_migrations (version) VALUES ('051_recent_activity_acknowledgments')
ON CONFLICT (version) DO NOTHING;

COMMIT;
