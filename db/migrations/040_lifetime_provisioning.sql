BEGIN;

CREATE TABLE IF NOT EXISTS lifetime_provisioning_grants (
  membership_id UUID PRIMARY KEY REFERENCES lifetime_memberships(id),
  recipient_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  granted_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  previous_membership TEXT NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE OR REPLACE FUNCTION provision_legacy_forever(p_owner TEXT, p_granted_by TEXT)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  v_previous TEXT;
  v_membership UUID;
BEGIN
  IF p_owner IS NULL OR p_granted_by IS NULL THEN
    RAISE EXCEPTION 'Lifetime grant requires an account and an authorizer';
  END IF;
  SELECT membership INTO v_previous FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lifetime grant account is unavailable'; END IF;
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_granted_by) THEN
    RAISE EXCEPTION 'Lifetime grant authorizer is unavailable';
  END IF;
  IF v_previous IN ('tier-2', 'tier-3') THEN
    RAISE EXCEPTION 'Legacy membership requires explicit review';
  END IF;
  SELECT id INTO v_membership FROM lifetime_memberships WHERE current_owner_user_id = p_owner;
  IF FOUND THEN
    IF v_previous <> 'legacy-forever' THEN
      RAISE EXCEPTION 'Lifetime membership ownership is inconsistent';
    END IF;
    RETURN 'already_active';
  END IF;
  IF EXISTS (SELECT 1 FROM successor_transfers WHERE original_owner_user_id = p_owner) THEN
    RAISE EXCEPTION 'Previously transferred membership requires explicit review';
  END IF;
  INSERT INTO lifetime_memberships (current_owner_user_id)
    VALUES (p_owner) RETURNING id INTO v_membership;
  UPDATE users SET membership = 'legacy-forever' WHERE id = p_owner;
  INSERT INTO lifetime_provisioning_grants
    (membership_id, recipient_user_id, granted_by_user_id, previous_membership)
  VALUES (v_membership, p_owner, p_granted_by, v_previous);
  RETURN 'provisioned';
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('040_lifetime_provisioning')
ON CONFLICT (version) DO NOTHING;

COMMIT;
