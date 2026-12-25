BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '082_verified_signup_forever') THEN
    UPDATE users
    SET membership = 'legacy-forever', theme_access_grandfathered = TRUE
    WHERE membership <> 'legacy-forever' OR NOT theme_access_grandfathered;

    INSERT INTO lifetime_memberships (current_owner_user_id)
    SELECT id FROM users
    ON CONFLICT (current_owner_user_id) DO NOTHING;

    INSERT INTO beta_access_reviews (user_id, status)
    SELECT id, 'grandfathered' FROM users
    ON CONFLICT (user_id) DO UPDATE SET status = 'grandfathered';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION activate_pending_signup(p_token_hash TEXT, p_password_hash TEXT, p_tree_id TEXT)
RETURNS TABLE(user_id TEXT, user_email TEXT) LANGUAGE plpgsql AS $$
DECLARE pending pending_signups%ROWTYPE; verified_at TIMESTAMPTZ; created_text TEXT;
BEGIN
  SELECT * INTO pending FROM pending_signups
    WHERE token_hash = p_token_hash AND password_hash = p_password_hash FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  verified_at := clock_timestamp();
  IF pending.token_expires_at <= verified_at OR pending.expires_at <= verified_at THEN RETURN; END IF;
  created_text := to_char(verified_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');

  INSERT INTO users (
    id, email, username, password_hash, first_name, middle_name, last_name,
    display_name, display_style, membership, discoverability, featured,
    birth_date, share_birthday, preferred_language, email_verified_at, created_at, updated_at
  ) VALUES (
    pending.id, pending.email, pending.username, pending.password_hash,
    pending.details->>'firstName', NULLIF(pending.details->>'middleName', ''),
    pending.details->>'lastName', pending.details->>'displayName',
    pending.details->>'displayStyle', 'legacy-forever', pending.details->>'discoverability',
    (pending.details->>'featured')::boolean, NULLIF(pending.details->>'birthDate', '')::date,
    COALESCE(NULLIF(pending.details->>'birthDate', '') IS NOT NULL, FALSE),
    pending.details->>'preferredLanguage', verified_at, created_text, created_text
  );
  INSERT INTO beta_access_reviews (user_id, status) VALUES (pending.id, 'grandfathered');
  INSERT INTO lifetime_memberships (current_owner_user_id) VALUES (pending.id);
  INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
    VALUES (p_tree_id, pending.id, pending.details->>'treeName', created_text, created_text);
  INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
    VALUES (p_tree_id, pending.id, 'owner', created_text);
  DELETE FROM pending_signups WHERE id = pending.id;
  RETURN QUERY SELECT pending.id, pending.email;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('082_verified_signup_forever')
ON CONFLICT (version) DO NOTHING;

COMMIT;
