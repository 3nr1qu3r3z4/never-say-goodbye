BEGIN;

ALTER TABLE family_placeholders
  ALTER COLUMN legacy_tree_id DROP NOT NULL;
ALTER TABLE family_placeholders
  ADD COLUMN IF NOT EXISTS former_tree_id TEXT REFERENCES legacy_trees(id) ON DELETE SET NULL;
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS line_reference_unavailable BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE legacy_tree_members ADD COLUMN IF NOT EXISTS line_reference_unavailable BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE future_moment_makers ADD COLUMN IF NOT EXISTS line_reference_unavailable BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS family_placeholders_former_tree_idx
  ON family_placeholders (former_tree_id) WHERE legacy_tree_id IS NULL;

CREATE OR REPLACE FUNCTION preserve_anonymous_tree_reference_status()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.anonymized_tree_member AND NULLIF(current_setting('nsg.account_deletion_user', TRUE), '') IS NOT NULL THEN
    SELECT COALESCE(member.line_reference_unavailable, FALSE)
      INTO NEW.line_reference_unavailable
      FROM legacy_tree_members member
      WHERE member.tree_id = NEW.legacy_tree_id
        AND member.user_id = current_setting('nsg.account_deletion_user', TRUE);
    NEW.line_reference_unavailable := COALESCE(NEW.line_reference_unavailable, FALSE);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS preserve_anonymous_tree_reference_status ON family_placeholders;
CREATE TRIGGER preserve_anonymous_tree_reference_status BEFORE INSERT ON family_placeholders
  FOR EACH ROW EXECUTE FUNCTION preserve_anonymous_tree_reference_status();

CREATE OR REPLACE VIEW legacy_tree_implicit_relationships AS
WITH people AS (
  SELECT tree_id, 'member'::TEXT AS person_kind, user_id AS person_id,
         relationship, line_partner_type, line_partner_id, line_reference_unavailable
  FROM legacy_tree_members
  UNION ALL
  SELECT legacy_tree_id, 'placeholder', id, relationship, line_partner_type, line_partner_id, line_reference_unavailable
  FROM family_placeholders
  UNION ALL
  SELECT legacy_tree_id, 'future', id, relationship, line_partner_type, line_partner_id, line_reference_unavailable
  FROM future_moment_makers WHERE legacy_tree_id IS NOT NULL AND status <> 'archived' AND archived_at IS NULL
), normalized AS (
  SELECT p.tree_id, p.person_kind, p.person_id,
         COALESCE(p.line_partner_type, CASE WHEN t.positioning_anchor_placeholder_id IS NOT NULL THEN 'placeholder' ELSE 'member' END) AS reference_kind,
         COALESCE(p.line_partner_id, t.positioning_anchor_placeholder_id, t.positioning_anchor_user_id, t.owner_user_id) AS reference_id,
         regexp_replace(lower(btrim(COALESCE(p.relationship, ''))), '[[:space:]-]+', '', 'g') AS label
  FROM people p JOIN legacy_trees t ON t.id = p.tree_id
  WHERE NOT p.line_reference_unavailable
)
SELECT tree_id, person_kind AS source_kind, person_id AS source_id,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN reference_kind ELSE person_kind END AS from_kind,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN reference_id ELSE person_id END AS from_id,
       CASE WHEN label IN ('spouse', 'partner', 'wife', 'husband') THEN 'partner'
            WHEN label IN ('sibling', 'brother', 'sister') THEN 'sibling'
            ELSE 'parent' END AS kind,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN person_kind ELSE reference_kind END AS to_kind,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN person_id ELSE reference_id END AS to_id
FROM normalized
WHERE label IN ('parent', 'mother', 'father', 'mom', 'mum', 'dad', 'mommy', 'daddy', 'mama',
                'child', 'son', 'daughter', 'spouse', 'partner', 'wife', 'husband',
                'sibling', 'brother', 'sister')
  AND (person_kind, person_id) <> (reference_kind, reference_id)
  AND legacy_tree_person_exists(tree_id, reference_kind, reference_id);

CREATE OR REPLACE FUNCTION activate_recipient_time_capsule(
  p_owner TEXT, p_moment TEXT, p_kind TEXT, p_recipient TEXT,
  p_date DATE, p_timezone TEXT, p_time TIME, p_delay_minutes INTEGER
) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  opening TIMESTAMPTZ;
  previous cannot_open_until_settings%ROWTYPE;
  matches INTEGER;
  local_opening TIMESTAMP;
BEGIN
  PERFORM 1 FROM moments WHERE id = p_moment AND user_id = p_owner AND kind = 'cannot-open-until' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Moment is unavailable'; END IF;
  IF p_kind = 'current' THEN
    PERFORM 1 FROM users u WHERE u.id = p_recipient AND u.id <> p_owner AND (
      u.discoverability IN ('searchable', 'public') OR EXISTS (
        SELECT 1 FROM connected_lives c WHERE c.status = 'accepted' AND
          ((c.owner_user_id = p_owner AND c.connected_user_id = u.id)
            OR (c.connected_user_id = p_owner AND c.owner_user_id = u.id))
      ) OR EXISTS (SELECT 1 FROM cannot_open_until_settings s
        WHERE s.moment_id = p_moment AND s.recipient_kind = 'current' AND s.intended_user_id = u.id));
  ELSIF p_kind = 'future' THEN
    PERFORM 1 FROM future_moment_makers f WHERE f.id = p_recipient AND f.archived_at IS NULL
      AND f.status <> 'archived' AND (f.owner_user_id = p_owner OR EXISTS (
        SELECT 1 FROM legacy_tree_members t WHERE t.tree_id = f.legacy_tree_id AND t.user_id = p_owner));
  ELSIF p_kind = 'placeholder' THEN
    PERFORM 1 FROM family_placeholders f WHERE f.id = p_recipient AND f.death_year IS NULL
      AND NOT EXISTS (SELECT 1 FROM honored_lives h WHERE h.family_placeholder_id = f.id)
      AND (EXISTS (SELECT 1 FROM legacy_tree_members t WHERE t.tree_id = f.legacy_tree_id AND t.user_id = p_owner)
        OR (f.legacy_tree_id IS NULL AND EXISTS (
          SELECT 1 FROM cannot_open_until_settings s
          WHERE s.moment_id = p_moment AND s.status = 'active' AND s.recipient_kind = 'placeholder'
            AND s.placeholder_recipient_id = f.id
        )));
  ELSE
    RAISE EXCEPTION 'Recipient is unavailable';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recipient is unavailable'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_timezone) THEN
    RAISE EXCEPTION 'Choose a valid time zone';
  END IF;
  SELECT * INTO previous FROM cannot_open_until_settings WHERE moment_id = p_moment FOR UPDATE;
  IF p_delay_minutes IS NOT NULL THEN
    IF p_date IS NOT NULL OR p_time IS NOT NULL OR p_delay_minutes < 1 OR p_delay_minutes > 525600
        OR previous.status = 'active' THEN
      RAISE EXCEPTION 'Choose a valid delay of at most 365 days';
    END IF;
    opening := clock_timestamp() + p_delay_minutes * INTERVAL '1 minute';
  ELSE
    IF p_date IS NULL OR p_time IS NULL OR EXTRACT(SECOND FROM p_time) <> 0 THEN
      RAISE EXCEPTION 'Choose a valid future date and time';
    END IF;
    local_opening := p_date + p_time;
    IF previous.status = 'active'
        AND date_trunc('minute', previous.unlock_at AT TIME ZONE p_timezone) = local_opening THEN
      opening := previous.unlock_at;
    ELSE
      SELECT COUNT(*), MIN(t.instant) INTO matches, opening
      FROM generate_series(local_opening AT TIME ZONE 'UTC' - INTERVAL '16 hours',
        local_opening AT TIME ZONE 'UTC' + INTERVAL '16 hours', INTERVAL '1 minute') t(instant)
      WHERE t.instant AT TIME ZONE p_timezone = local_opening;
      IF matches <> 1 THEN
        RAISE EXCEPTION 'Choose a date and time that exists exactly once in the selected time zone';
      END IF;
    END IF;
  END IF;
  IF opening <= clock_timestamp() THEN RAISE EXCEPTION 'Choose a valid future date and time'; END IF;
  INSERT INTO cannot_open_until_settings
    (moment_id, status, recipient_kind, intended_user_id, future_recipient_id, placeholder_recipient_id,
     recipient_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
  VALUES (p_moment, 'active', p_kind, CASE WHEN p_kind = 'current' THEN p_recipient END,
    CASE WHEN p_kind = 'future' THEN p_recipient END, CASE WHEN p_kind = 'placeholder' THEN p_recipient END,
    CASE WHEN p_kind = 'current' THEN p_recipient END, NULL, (opening AT TIME ZONE p_timezone)::date,
    p_timezone, opening, clock_timestamp())
  ON CONFLICT (moment_id) DO UPDATE SET status = 'active', recipient_kind = EXCLUDED.recipient_kind,
    intended_user_id = EXCLUDED.intended_user_id, future_recipient_id = EXCLUDED.future_recipient_id,
    placeholder_recipient_id = EXCLUDED.placeholder_recipient_id,
    recipient_user_id = CASE WHEN cannot_open_until_settings.status = 'active'
      AND ROW(cannot_open_until_settings.recipient_kind, cannot_open_until_settings.intended_user_id,
        cannot_open_until_settings.future_recipient_id, cannot_open_until_settings.placeholder_recipient_id)
      IS NOT DISTINCT FROM ROW(EXCLUDED.recipient_kind, EXCLUDED.intended_user_id,
        EXCLUDED.future_recipient_id, EXCLUDED.placeholder_recipient_id)
      THEN cannot_open_until_settings.recipient_user_id
      ELSE EXCLUDED.recipient_user_id END,
    connection_id = NULL, release_date = EXCLUDED.release_date, release_timezone = EXCLUDED.release_timezone,
    unlock_at = EXCLUDED.unlock_at, reviewed_at = EXCLUDED.reviewed_at, updated_at = clock_timestamp();
END;
$$;

INSERT INTO schema_migrations (version)
VALUES ('090_detachable_family_placeholders')
ON CONFLICT (version) DO NOTHING;

COMMIT;
