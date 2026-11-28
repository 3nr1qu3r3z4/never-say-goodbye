BEGIN;

CREATE OR REPLACE FUNCTION enforce_membership_family_audience(p_owner TEXT, p_audience TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  v_membership TEXT;
BEGIN
  SELECT membership INTO v_membership FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Membership account is unavailable';
  END IF;
  IF p_audience <> 'family'
      AND v_membership IN ('free', 'legacy-plus', 'family-legacy', 'legacy-forever')
      AND EXISTS (
        SELECT 1 FROM beta_access_reviews
        WHERE user_id = p_owner AND status = 'not-grandfathered'
      ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'NSG_MEMBERSHIP_FAMILY_ONLY';
  END IF;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('038_membership_family_audience')
ON CONFLICT (version) DO NOTHING;

COMMIT;
