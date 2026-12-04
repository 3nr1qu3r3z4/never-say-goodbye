BEGIN;

CREATE OR REPLACE FUNCTION enforce_future_moment_maker_quota(
  p_owner TEXT, p_policies JSONB, p_operation TEXT, p_future_id TEXT
) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  v_membership TEXT;
  v_policy JSONB;
  v_limit INTEGER;
  v_current INTEGER;
BEGIN
  SELECT membership INTO v_membership FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membership account is unavailable'; END IF;
  IF p_operation = 'restore' THEN
    PERFORM 1 FROM future_moment_makers
      WHERE id = p_future_id AND owner_user_id = p_owner
        AND (archived_at IS NOT NULL OR status = 'archived') FOR UPDATE;
    IF NOT FOUND THEN RETURN; END IF;
  ELSIF p_operation IS DISTINCT FROM 'create' THEN
    RAISE EXCEPTION 'Unknown Future Moment Maker quota operation';
  END IF;
  IF v_membership IN ('tier-2', 'tier-3') OR NOT EXISTS (
    SELECT 1 FROM beta_access_reviews WHERE user_id = p_owner AND status = 'not-grandfathered'
  ) THEN RETURN; END IF;
  v_policy := p_policies -> v_membership;
  IF v_policy IS NULL OR NOT (v_policy ? 'futureMomentMakers')
      OR jsonb_typeof(v_policy -> 'futureMomentMakers') NOT IN ('number', 'null') THEN
    RAISE EXCEPTION 'Future Moment Maker quota policy is unavailable';
  END IF;
  v_limit := (v_policy ->> 'futureMomentMakers')::integer;
  IF v_limit IS NULL THEN RETURN; END IF;
  SELECT COUNT(*)::integer INTO v_current FROM future_moment_makers
    WHERE owner_user_id = p_owner AND status <> 'archived' AND archived_at IS NULL;
  IF v_current + 1 > v_limit THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'NSG_MEMBERSHIP_QUOTA:futureMomentMakers';
  END IF;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('059_future_moment_maker_quota')
ON CONFLICT (version) DO NOTHING;

COMMIT;
