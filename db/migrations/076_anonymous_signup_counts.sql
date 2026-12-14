BEGIN;

LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE IF NOT EXISTS account_signup_tracking (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  started_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO account_signup_tracking (singleton) VALUES (TRUE)
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS account_signup_daily (
  signup_date DATE PRIMARY KEY,
  signup_count BIGINT NOT NULL CHECK (signup_count >= 0)
);

CREATE OR REPLACE FUNCTION count_anonymous_signup() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO account_signup_daily (signup_date, signup_count)
  VALUES ((clock_timestamp() AT TIME ZONE 'UTC')::date, 1)
  ON CONFLICT (signup_date) DO UPDATE
    SET signup_count = account_signup_daily.signup_count + 1;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS count_anonymous_signup ON users;
CREATE TRIGGER count_anonymous_signup AFTER INSERT ON users
FOR EACH ROW EXECUTE FUNCTION count_anonymous_signup();

INSERT INTO schema_migrations (version) VALUES ('076_anonymous_signup_counts')
ON CONFLICT (version) DO NOTHING;

COMMIT;
