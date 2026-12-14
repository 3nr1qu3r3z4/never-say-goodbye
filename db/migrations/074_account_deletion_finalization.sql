BEGIN;

CREATE TABLE account_deletion_audit (
  request_id UUID PRIMARY KEY,
  requested_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  media_jobs INTEGER NOT NULL CHECK (media_jobs >= 0)
);

CREATE TABLE account_deletion_accounting_records (
  order_id UUID PRIMARY KEY,
  request_id UUID NOT NULL REFERENCES account_deletion_audit(request_id),
  product_key TEXT NOT NULL,
  price_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  billing_type TEXT NOT NULL,
  status TEXT NOT NULL,
  payment_intent_id TEXT,
  subscription_id TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE FUNCTION finalize_account_deletion(p_request UUID) RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE
  request account_deletion_requests%ROWTYPE;
  count_media INTEGER;
BEGIN
  SELECT * INTO request FROM account_deletion_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND THEN
    RETURN EXISTS (SELECT 1 FROM account_deletion_audit WHERE request_id = p_request);
  END IF;
  PERFORM 1 FROM users WHERE id = request.user_id AND account_status = 'inactive' FOR UPDATE;
  IF NOT FOUND OR request.local_cleanup_at IS NULL OR request.billing_closed_at IS NULL
    OR EXISTS (SELECT 1 FROM sessions WHERE user_id = request.user_id)
    OR EXISTS (SELECT 1 FROM account_deletion_media_jobs WHERE request_id = p_request
      AND state NOT IN ('completed', 'shared_reference'))
    OR EXISTS (SELECT 1 FROM moments WHERE user_id = request.user_id)
    OR EXISTS (SELECT 1 FROM retained_moment_deliveries WHERE recipient_user_id = request.user_id)
    OR EXISTS (SELECT 1 FROM moment_audio WHERE user_id = request.user_id)
    OR EXISTS (SELECT 1 FROM moment_videos WHERE user_id = request.user_id)
  THEN RAISE EXCEPTION 'Account deletion cleanup is incomplete'; END IF;
  PERFORM 1 FROM billing_orders WHERE user_id = request.user_id FOR UPDATE;
  SELECT count(*) INTO count_media FROM account_deletion_media_jobs WHERE request_id = p_request;
  INSERT INTO account_deletion_audit (request_id, requested_at, media_jobs)
    VALUES (request.id, request.requested_at, count_media);
  INSERT INTO account_deletion_accounting_records
    (order_id, request_id, product_key, price_id, amount_cents, currency, billing_type, status,
      payment_intent_id, subscription_id, created_at, updated_at)
  SELECT id, request.id, product_key, price_id, amount_cents, currency, billing_type, status,
    payment_intent_id, subscription_id, created_at, updated_at
  FROM billing_orders WHERE user_id = request.user_id;
  UPDATE successor_transfers SET original_owner_user_id = 'deleted_' || request.id::TEXT
    WHERE original_owner_user_id = request.user_id;
  UPDATE successor_transfers SET successor_user_id = 'deleted_' || request.id::TEXT
    WHERE successor_user_id = request.user_id;
  DELETE FROM account_status_history WHERE user_id = request.user_id;
  DELETE FROM account_deletion_requests WHERE id = request.id;
  DELETE FROM users WHERE id = request.user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account deletion finalization failed'; END IF;
  RETURN TRUE;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('074_account_deletion_finalization')
ON CONFLICT (version) DO NOTHING;
COMMIT;
