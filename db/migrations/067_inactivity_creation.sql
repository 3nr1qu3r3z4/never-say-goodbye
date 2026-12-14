BEGIN;

CREATE OR REPLACE FUNCTION enable_created_time_capsule_inactivity(
  p_owner TEXT, p_moment TEXT, p_duration INTEGER
) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF p_duration IS NULL OR NOT configure_time_capsule_inactivity(p_owner, p_moment, p_duration) THEN
    RAISE EXCEPTION 'Inactivity protection could not be enabled';
  END IF;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('067_inactivity_creation') ON CONFLICT (version) DO NOTHING;
COMMIT;
