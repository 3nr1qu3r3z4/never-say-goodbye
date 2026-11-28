BEGIN;

CREATE OR REPLACE FUNCTION provision_reviewed_legacy_forever(
  p_owner TEXT, p_granted_by TEXT, p_username TEXT, p_membership TEXT
) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  v_username TEXT;
  v_membership TEXT;
BEGIN
  IF p_owner IS NULL OR p_granted_by IS NULL OR p_username IS NULL OR p_membership IS NULL THEN
    RAISE EXCEPTION 'Lifetime grant requires a reviewed account and an authorizer';
  END IF;
  SELECT username, membership INTO v_username, v_membership FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN RETURN 'account_missing'; END IF;
  IF v_username <> p_username THEN RETURN 'review_changed'; END IF;
  IF v_membership <> p_membership AND NOT (
    v_membership = 'legacy-forever' AND EXISTS (
      SELECT 1 FROM lifetime_memberships WHERE current_owner_user_id = p_owner
    )
  ) THEN RETURN 'review_changed'; END IF;
  RETURN provision_legacy_forever(p_owner, p_granted_by);
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('041_reviewed_lifetime_grants')
ON CONFLICT (version) DO NOTHING;

COMMIT;
