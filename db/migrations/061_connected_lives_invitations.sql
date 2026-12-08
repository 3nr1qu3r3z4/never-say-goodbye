BEGIN;

CREATE TABLE IF NOT EXISTS connected_lives_invitations (
  id TEXT PRIMARY KEY,
  inviter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invitee_email TEXT NOT NULL CHECK (char_length(invitee_email) BETWEEN 3 AND 254),
  invitee_email_normalized TEXT NOT NULL,
  personal_message TEXT CHECK (personal_message IS NULL OR char_length(personal_message) <= 500),
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'signed_up', 'accepted', 'declined', 'expired', 'cancelled')),
  email_status TEXT NOT NULL DEFAULT 'not_sent'
    CHECK (email_status IN ('not_sent', 'sending', 'sent', 'failed')),
  recipient_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  connection_id TEXT UNIQUE REFERENCES connected_lives(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  signed_up_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  declined_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  last_sent_at TIMESTAMPTZ,
  send_count INTEGER NOT NULL DEFAULT 0 CHECK (send_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (invitee_email_normalized = lower(btrim(invitee_email))),
  CHECK ((status = 'signed_up' AND recipient_user_id IS NOT NULL) OR status <> 'signed_up'),
  CHECK ((status = 'accepted' AND connection_id IS NOT NULL) OR status <> 'accepted')
);

CREATE UNIQUE INDEX IF NOT EXISTS connected_lives_invitations_active_email_idx
  ON connected_lives_invitations (inviter_user_id, invitee_email_normalized)
  WHERE status IN ('pending', 'signed_up');
CREATE INDEX IF NOT EXISTS connected_lives_invitations_inviter_idx
  ON connected_lives_invitations (inviter_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS connected_lives_invitations_recipient_idx
  ON connected_lives_invitations (recipient_user_id, status);
CREATE INDEX IF NOT EXISTS connected_lives_invitations_email_idx
  ON connected_lives_invitations (invitee_email_normalized, created_at DESC);

CREATE TABLE IF NOT EXISTS connected_lives_invitation_sends (
  id TEXT PRIMARY KEY,
  invitation_id TEXT NOT NULL REFERENCES connected_lives_invitations(id) ON DELETE CASCADE,
  inviter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS connected_lives_invitation_sends_inviter_idx
  ON connected_lives_invitation_sends (inviter_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS connected_lives_invitation_sends_invitation_idx
  ON connected_lives_invitation_sends (invitation_id, created_at DESC);

INSERT INTO schema_migrations (version)
VALUES ('061_connected_lives_invitations')
ON CONFLICT (version) DO NOTHING;

COMMIT;
