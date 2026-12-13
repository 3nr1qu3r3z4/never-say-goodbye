BEGIN;

ALTER TABLE connected_lives_invitations
  ADD COLUMN IF NOT EXISTS history_cleared_at TIMESTAMPTZ
  CHECK (history_cleared_at IS NULL OR status IN ('accepted', 'declined', 'cancelled'));

INSERT INTO schema_migrations (version)
VALUES ('062_connected_lives_invitation_history')
ON CONFLICT (version) DO NOTHING;

COMMIT;
