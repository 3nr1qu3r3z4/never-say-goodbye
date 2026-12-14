BEGIN;

CREATE TABLE account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  preservation_completed_at TIMESTAMPTZ
);

CREATE FUNCTION protect_account_deletion_request_identity() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.requested_at IS DISTINCT FROM OLD.requested_at THEN
    RAISE EXCEPTION 'Account deletion request identity cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER account_deletion_request_identity_guard
  BEFORE UPDATE ON account_deletion_requests
  FOR EACH ROW EXECUTE FUNCTION protect_account_deletion_request_identity();

CREATE TABLE account_deletion_moment_classifications (
  request_id UUID NOT NULL REFERENCES account_deletion_requests(id) ON DELETE CASCADE,
  moment_id TEXT NOT NULL,
  classification TEXT NOT NULL CHECK (classification IN ('sender', 'recipient', 'shared')),
  PRIMARY KEY (request_id, moment_id)
);

CREATE TABLE retained_moment_deliveries (
  moment_id TEXT PRIMARY KEY REFERENCES moments(id) ON DELETE CASCADE,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  sender_display_name TEXT NOT NULL,
  released_by_inactivity BOOLEAN NOT NULL DEFAULT FALSE,
  retained_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX retained_moment_deliveries_recipient_idx
  ON retained_moment_deliveries (recipient_user_id);

CREATE FUNCTION protect_retained_moment_delivery() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Retained delivery ownership cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER retained_moment_delivery_immutable
  BEFORE UPDATE ON retained_moment_deliveries
  FOR EACH ROW EXECUTE FUNCTION protect_retained_moment_delivery();

ALTER TABLE moments ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE moments DROP CONSTRAINT moments_user_id_fkey;
ALTER TABLE moments ADD CONSTRAINT moments_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE moments ADD CONSTRAINT moments_retained_kind_check
  CHECK (user_id IS NOT NULL OR kind IN ('personal', 'cannot-open-until'));

CREATE FUNCTION check_retained_moment_delivery() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  target_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'moments' THEN target_id := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN target_id := OLD.moment_id;
  ELSE target_id := NEW.moment_id;
  END IF;
  IF EXISTS (
    SELECT 1 FROM moments m WHERE m.id = target_id AND
      ((m.user_id IS NULL) <> EXISTS (SELECT 1 FROM retained_moment_deliveries r WHERE r.moment_id = m.id))
  ) THEN
    RAISE EXCEPTION 'Detached Moments must have exactly one retained recipient';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER moments_retained_delivery_check
  AFTER INSERT OR UPDATE ON moments DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION check_retained_moment_delivery();
CREATE CONSTRAINT TRIGGER retained_delivery_moment_check
  AFTER INSERT OR UPDATE OR DELETE ON retained_moment_deliveries DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION check_retained_moment_delivery();

CREATE FUNCTION preserve_account_deletion_deliveries(p_request UUID)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  request account_deletion_requests%ROWTYPE;
  sender_name TEXT;
  preserved INTEGER;
BEGIN
  SELECT * INTO request FROM account_deletion_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account deletion request not found'; END IF;
  IF request.preservation_completed_at IS NOT NULL THEN
    SELECT count(*) INTO preserved FROM account_deletion_moment_classifications
      WHERE request_id = p_request AND classification = 'recipient';
    RETURN preserved;
  END IF;

  SELECT display_name INTO sender_name FROM users
    WHERE id = request.user_id AND account_status = 'inactive' FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM sessions WHERE user_id = request.user_id) THEN
    RAISE EXCEPTION 'Account deletion access has not been disabled';
  END IF;
  PERFORM set_config('nsg.account_deletion_user', request.user_id, TRUE);

  PERFORM 1 FROM moments WHERE user_id = request.user_id ORDER BY id FOR UPDATE;
  PERFORM 1 FROM personal_moment_recipients r JOIN moments m ON m.id = r.moment_id
    WHERE m.user_id = request.user_id ORDER BY r.moment_id FOR UPDATE OF r;
  PERFORM 1 FROM cannot_open_until_settings s JOIN moments m ON m.id = s.moment_id
    WHERE m.user_id = request.user_id ORDER BY s.moment_id FOR UPDATE OF s;
  PERFORM 1 FROM moment_audio a JOIN moments m ON m.id = a.moment_id
    WHERE m.user_id = request.user_id ORDER BY a.id FOR UPDATE OF a;
  PERFORM 1 FROM moment_videos v JOIN moments m ON m.id = v.moment_id
    WHERE m.user_id = request.user_id ORDER BY v.id FOR UPDATE OF v;

  INSERT INTO account_deletion_moment_classifications (request_id, moment_id, classification)
  SELECT request.id, m.id, CASE
    WHEN m.kind = 'shared' THEN 'shared'
    WHEN m.kind = 'personal' AND EXISTS (
      SELECT 1 FROM personal_moment_recipients r
      WHERE r.moment_id = m.id AND r.recipient_user_id <> request.user_id
    ) THEN 'recipient'
    WHEN m.kind = 'cannot-open-until' AND EXISTS (
      SELECT 1 FROM cannot_open_until_settings s
      WHERE s.moment_id = m.id AND s.status = 'active'
        AND s.recipient_user_id IS NOT NULL AND s.recipient_user_id <> request.user_id
        AND (s.manual_released_at <= request.requested_at OR s.unlock_at <= request.requested_at)
    ) THEN 'recipient'
    ELSE 'sender'
  END
  FROM moments m WHERE m.user_id = request.user_id;

  INSERT INTO retained_moment_deliveries (moment_id, recipient_user_id, sender_display_name, released_by_inactivity)
  SELECT m.id, COALESCE(r.recipient_user_id, s.recipient_user_id), sender_name,
    EXISTS (SELECT 1 FROM cannot_open_until_inactivity i
      WHERE i.moment_id = m.id AND i.released_at <= request.requested_at)
  FROM account_deletion_moment_classifications c
  JOIN moments m ON m.id = c.moment_id AND m.user_id = request.user_id
  LEFT JOIN personal_moment_recipients r ON r.moment_id = m.id AND m.kind = 'personal'
  LEFT JOIN cannot_open_until_settings s ON s.moment_id = m.id AND m.kind = 'cannot-open-until'
  WHERE c.request_id = request.id AND c.classification = 'recipient';
  GET DIAGNOSTICS preserved = ROW_COUNT;

  UPDATE moment_audio a SET user_id = NULL
  FROM account_deletion_moment_classifications c
  WHERE c.request_id = request.id AND c.classification = 'recipient'
    AND a.moment_id = c.moment_id AND a.user_id = request.user_id;
  UPDATE moment_videos v SET user_id = NULL
  FROM account_deletion_moment_classifications c
  WHERE c.request_id = request.id AND c.classification = 'recipient'
    AND v.moment_id = c.moment_id AND v.user_id = request.user_id;
  UPDATE moments m SET user_id = NULL
  FROM account_deletion_moment_classifications c
  WHERE c.request_id = request.id AND c.classification = 'recipient'
    AND m.id = c.moment_id AND m.user_id = request.user_id;

  UPDATE cannot_open_until_settings s
    SET connection_id = NULL, future_recipient_id = NULL, placeholder_recipient_id = NULL
  FROM account_deletion_moment_classifications c
  WHERE c.request_id = request.id AND c.classification = 'recipient' AND s.moment_id = c.moment_id;
  DELETE FROM cannot_open_until_claims claim USING account_deletion_moment_classifications c
    WHERE c.request_id = request.id AND c.classification = 'recipient' AND claim.moment_id = c.moment_id;

  UPDATE account_deletion_requests SET preservation_completed_at = clock_timestamp()
    WHERE id = request.id;
  RETURN preserved;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('068_account_deletion_recipient_retention')
ON CONFLICT (version) DO NOTHING;
COMMIT;
