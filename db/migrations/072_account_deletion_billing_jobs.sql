BEGIN;

ALTER TABLE account_deletion_requests
  ADD COLUMN billing_closed_at TIMESTAMPTZ,
  ADD COLUMN billing_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN billing_next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  ADD COLUMN billing_lease_token UUID,
  ADD COLUMN billing_lease_expires_at TIMESTAMPTZ,
  ADD COLUMN billing_last_error_code TEXT;

INSERT INTO schema_migrations (version) VALUES ('072_account_deletion_billing_jobs')
ON CONFLICT (version) DO NOTHING;
COMMIT;
