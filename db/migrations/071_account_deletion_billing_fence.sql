BEGIN;

CREATE TABLE account_checkout_operations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp() + interval '10 minutes',
  finished_at TIMESTAMPTZ,
  customer_creation_email TEXT,
  customer_creation_name TEXT,
  customer_creation_pending BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX account_checkout_operations_user_idx ON account_checkout_operations (user_id, expires_at);

CREATE FUNCTION begin_account_checkout(p_user TEXT) RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE
  operation_id UUID;
BEGIN
  PERFORM 1 FROM users WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = p_user) THEN
    RAISE EXCEPTION 'Account checkout is unavailable';
  END IF;
  INSERT INTO account_checkout_operations (user_id) VALUES (p_user) RETURNING id INTO operation_id;
  RETURN operation_id;
END;
$$;

CREATE FUNCTION assert_account_checkout(p_user TEXT, p_operation UUID) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM users WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = p_user)
    OR NOT EXISTS (SELECT 1 FROM account_checkout_operations WHERE id = p_operation AND user_id = p_user
      AND finished_at IS NULL AND expires_at > clock_timestamp()) THEN
    RAISE EXCEPTION 'Account checkout is unavailable';
  END IF;
END;
$$;

CREATE FUNCTION finish_account_checkout(p_user TEXT, p_operation UUID) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE account_checkout_operations SET finished_at = clock_timestamp()
    WHERE id = p_operation AND user_id = p_user AND finished_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account checkout operation is unavailable'; END IF;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('071_account_deletion_billing_fence')
ON CONFLICT (version) DO NOTHING;
COMMIT;
