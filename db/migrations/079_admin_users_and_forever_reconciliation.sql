BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS theme_access_grandfathered BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS admin_account_restrictions (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK (state IN ('suspended', 'banned')),
  reason TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS admin_account_actions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  target_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (action IN (
    'suspend', 'reinstate', 'ban', 'unban', 'delete', 'warn',
    'membership_change', 'allowance_change', 'legacy_forever_reconcile'
  )),
  reason TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS admin_account_warnings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  target_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  issued_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  notify_member BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS membership_allowances (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  photos INTEGER,
  stories INTEGER,
  audio_moments INTEGER,
  videos INTEGER,
  cannot_open_until INTEGER,
  future_moment_makers INTEGER,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS membership_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  previous_membership TEXT NOT NULL,
  new_membership TEXT NOT NULL,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

UPDATE users
SET membership = 'legacy-forever',
    theme_access_grandfathered = TRUE
WHERE membership IS DISTINCT FROM 'legacy-forever'
   OR theme_access_grandfathered IS DISTINCT FROM TRUE;

INSERT INTO lifetime_memberships (current_owner_user_id)
SELECT u.id
FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM lifetime_memberships m WHERE m.current_owner_user_id = u.id
);

UPDATE beta_access_reviews
SET status = 'grandfathered', reviewed_at = clock_timestamp()
WHERE status IN ('grandfathered', 'not-grandfathered');

INSERT INTO beta_access_reviews (user_id, status)
SELECT id, 'grandfathered'
FROM users u
WHERE NOT EXISTS (SELECT 1 FROM beta_access_reviews r WHERE r.user_id = u.id);

INSERT INTO admin_account_actions (target_user_id, action, reason, details)
SELECT u.id, 'legacy_forever_reconcile', 'Founder reconciliation', '{"source":"079_admin_users_and_forever_reconciliation"}'::jsonb
FROM users u;

INSERT INTO schema_migrations (version)
VALUES ('079_admin_users_and_forever_reconciliation')
ON CONFLICT (version) DO NOTHING;

COMMIT;
