BEGIN;

ALTER TABLE legacy_trees ADD COLUMN IF NOT EXISTS positioning_anchor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE legacy_trees ADD COLUMN IF NOT EXISTS positioning_anchor_placeholder_id TEXT REFERENCES family_placeholders(id) ON DELETE SET NULL;
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS anonymized_tree_member BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE future_moment_makers ALTER COLUMN owner_user_id DROP NOT NULL;
UPDATE legacy_trees SET positioning_anchor_user_id = owner_user_id
  WHERE positioning_anchor_user_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '086_family_tree_ownership_transfers');

CREATE OR REPLACE FUNCTION initialize_legacy_tree_anchor()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.positioning_anchor_user_id := NEW.owner_user_id;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS initialize_legacy_tree_anchor ON legacy_trees;
CREATE TRIGGER initialize_legacy_tree_anchor BEFORE INSERT ON legacy_trees
  FOR EACH ROW EXECUTE FUNCTION initialize_legacy_tree_anchor();

CREATE OR REPLACE FUNCTION prevent_detached_honored_life_recipient()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  unavailable BOOLEAN;
BEGIN
  IF NEW.recipient_kind = 'placeholder' AND NEW.status = 'active' THEN
    SELECT detached_honored_life OR anonymized_tree_member INTO unavailable FROM family_placeholders
      WHERE id = NEW.placeholder_recipient_id FOR SHARE;
    IF unavailable THEN RAISE EXCEPTION 'Recipient is unavailable'; END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS legacy_tree_ownership_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id TEXT NOT NULL,
  live_tree_id TEXT REFERENCES legacy_trees(id) ON DELETE SET NULL,
  original_owner_account_id TEXT NOT NULL,
  new_owner_account_id TEXT NOT NULL,
  original_owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  new_owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  original_owner_name TEXT NOT NULL,
  new_owner_name TEXT NOT NULL,
  authorization_method TEXT NOT NULL DEFAULT 'authenticated_confirmation'
    CHECK (authorization_method = 'authenticated_confirmation'),
  authorized_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  accepted_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'cancelled')),
  CHECK (original_owner_account_id <> new_owner_account_id),
  CHECK (live_tree_id IS NULL OR live_tree_id = tree_id),
  CHECK (original_owner_user_id IS NULL OR original_owner_user_id = original_owner_account_id),
  CHECK (new_owner_user_id IS NULL OR new_owner_user_id = new_owner_account_id),
  CHECK ((status = 'accepted') = (accepted_at IS NOT NULL)),
  CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL)),
  CHECK (status <> 'pending' OR (live_tree_id IS NOT NULL AND original_owner_user_id IS NOT NULL AND new_owner_user_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS legacy_tree_one_pending_transfer_idx
  ON legacy_tree_ownership_transfers (tree_id) WHERE status = 'pending';

CREATE OR REPLACE FUNCTION propose_legacy_tree_transfer(p_tree TEXT, p_owner TEXT, p_recipient TEXT)
RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE
  owner_name TEXT;
  recipient_name TEXT;
  result UUID;
BEGIN
  IF p_owner = p_recipient THEN RETURN NULL; END IF;
  PERFORM 1 FROM users WHERE id IN (p_owner, p_recipient) ORDER BY id FOR SHARE;
  SELECT display_name INTO owner_name FROM users WHERE id = p_owner AND account_status = 'active';
  SELECT display_name INTO recipient_name FROM users WHERE id = p_recipient AND account_status = 'active';
  IF owner_name IS NULL OR recipient_name IS NULL OR EXISTS (
    SELECT 1 FROM account_deletion_requests WHERE user_id IN (p_owner, p_recipient)
  ) THEN RETURN NULL; END IF;
  PERFORM 1 FROM legacy_trees WHERE id = p_tree AND owner_user_id = p_owner FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM legacy_tree_members WHERE tree_id = p_tree AND user_id = p_recipient
  ) OR EXISTS (
    SELECT 1 FROM legacy_tree_ownership_transfers WHERE tree_id = p_tree AND status = 'pending'
  ) THEN RETURN NULL; END IF;
  INSERT INTO legacy_tree_ownership_transfers
    (tree_id, live_tree_id, original_owner_account_id, new_owner_account_id,
     original_owner_user_id, new_owner_user_id, original_owner_name, new_owner_name)
  VALUES (p_tree, p_tree, p_owner, p_recipient, p_owner, p_recipient, owner_name, recipient_name)
  RETURNING id INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION accept_legacy_tree_transfer(p_transfer UUID, p_recipient TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE
  offer legacy_tree_ownership_transfers%ROWTYPE;
BEGIN
  SELECT * INTO offer FROM legacy_tree_ownership_transfers WHERE id = p_transfer AND new_owner_user_id = p_recipient;
  IF NOT FOUND OR offer.status <> 'pending' THEN RETURN FALSE; END IF;
  PERFORM 1 FROM users WHERE id IN (offer.original_owner_user_id, p_recipient) ORDER BY id FOR SHARE;
  IF (SELECT count(*) FROM users WHERE id IN (offer.original_owner_user_id, p_recipient) AND account_status = 'active') <> 2
    OR EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id IN (offer.original_owner_user_id, p_recipient))
  THEN RETURN FALSE; END IF;
  PERFORM 1 FROM legacy_trees WHERE id = offer.tree_id AND owner_user_id = offer.original_owner_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  SELECT * INTO offer FROM legacy_tree_ownership_transfers
    WHERE id = p_transfer AND new_owner_user_id = p_recipient AND status = 'pending' FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM legacy_tree_members WHERE tree_id = offer.tree_id AND user_id = p_recipient
  ) THEN RETURN FALSE; END IF;
  UPDATE legacy_tree_members SET role = 'member'
    WHERE tree_id = offer.tree_id AND user_id = offer.original_owner_user_id;
  UPDATE legacy_tree_members SET role = 'owner' WHERE tree_id = offer.tree_id AND user_id = p_recipient;
  UPDATE legacy_trees SET owner_user_id = p_recipient, updated_at = clock_timestamp()::TEXT WHERE id = offer.tree_id;
  UPDATE legacy_tree_ownership_transfers SET status = 'accepted', accepted_at = clock_timestamp() WHERE id = p_transfer;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION cancel_legacy_tree_transfer(p_transfer UUID, p_user TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
BEGIN
  UPDATE legacy_tree_ownership_transfers SET status = 'cancelled', cancelled_at = clock_timestamp()
    WHERE id = p_transfer AND status = 'pending' AND p_user IN (original_owner_user_id, new_owner_user_id);
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION prevent_legacy_tree_anchor_removal()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM legacy_trees WHERE id = OLD.legacy_tree_id AND positioning_anchor_placeholder_id = OLD.id) THEN
    RAISE EXCEPTION 'The tree positioning reference cannot be removed';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS prevent_legacy_tree_anchor_removal ON family_placeholders;
CREATE TRIGGER prevent_legacy_tree_anchor_removal BEFORE DELETE ON family_placeholders
  FOR EACH ROW EXECUTE FUNCTION prevent_legacy_tree_anchor_removal();

CREATE OR REPLACE FUNCTION prevent_shared_legacy_tree_deletion()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = OLD.id AND user_id <> OLD.owner_user_id) THEN
    RAISE EXCEPTION 'Transfer ownership of the shared Legacy Tree before deleting the account' USING ERRCODE = 'NSG02';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS prevent_shared_legacy_tree_deletion ON legacy_trees;
CREATE TRIGGER prevent_shared_legacy_tree_deletion BEFORE DELETE ON legacy_trees
  FOR EACH ROW EXECUTE FUNCTION prevent_shared_legacy_tree_deletion();

DO $$
BEGIN
  IF to_regprocedure('prepare_account_deletion_cleanup_before_tree_transfer(uuid)') IS NULL THEN
    ALTER FUNCTION prepare_account_deletion_cleanup(UUID) RENAME TO prepare_account_deletion_cleanup_before_tree_transfer;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION prepare_account_deletion_cleanup(p_request UUID)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  request account_deletion_requests%ROWTYPE;
  tree_record RECORD;
  anonymous_id TEXT;
BEGIN
  SELECT * INTO request FROM account_deletion_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account deletion request not found'; END IF;
  IF request.local_cleanup_at IS NOT NULL THEN
    RETURN prepare_account_deletion_cleanup_before_tree_transfer(p_request);
  END IF;
  PERFORM 1 FROM users WHERE id = request.user_id AND account_status = 'inactive' FOR UPDATE;
  IF NOT FOUND OR request.preservation_completed_at IS NULL
    OR EXISTS (SELECT 1 FROM sessions WHERE user_id = request.user_id) THEN
    RAISE EXCEPTION 'Account deletion cleanup prerequisites are unavailable';
  END IF;
  LOCK TABLE honored_lives, family_placeholders, legacy_trees, legacy_tree_members, honored_life_grants
    IN SHARE ROW EXCLUSIVE MODE;
  LOCK TABLE future_moment_makers IN SHARE ROW EXCLUSIVE MODE;
  IF EXISTS (
    SELECT 1 FROM legacy_trees t JOIN legacy_tree_members m ON m.tree_id = t.id
    WHERE t.owner_user_id = request.user_id AND m.user_id <> request.user_id
  ) THEN
    RAISE EXCEPTION 'Transfer ownership of the shared Legacy Tree before deleting the account' USING ERRCODE = 'NSG02';
  END IF;
  UPDATE legacy_tree_ownership_transfers SET status = 'cancelled', cancelled_at = clock_timestamp()
    WHERE status = 'pending' AND request.user_id IN (original_owner_user_id, new_owner_user_id);
  UPDATE future_moment_makers f SET owner_user_id = NULL FROM legacy_trees t
    WHERE f.legacy_tree_id = t.id AND t.owner_user_id <> request.user_id AND f.owner_user_id = request.user_id;
  FOR tree_record IN
    SELECT t.id, t.positioning_anchor_user_id FROM legacy_trees t
    WHERE t.owner_user_id <> request.user_id AND (
      t.positioning_anchor_user_id = request.user_id OR EXISTS (
        SELECT 1 FROM legacy_tree_members m WHERE m.tree_id = t.id AND m.line_partner_type = 'member' AND m.line_partner_id = request.user_id
        UNION ALL
        SELECT 1 FROM family_placeholders p WHERE p.legacy_tree_id = t.id AND p.line_partner_type = 'member' AND p.line_partner_id = request.user_id
        UNION ALL
        SELECT 1 FROM future_moment_makers f WHERE f.legacy_tree_id = t.id AND f.line_partner_type = 'member' AND f.line_partner_id = request.user_id
      )
    )
  LOOP
    anonymous_id := gen_random_uuid()::TEXT;
    INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, anonymized_tree_member, created_at, updated_at)
      VALUES (anonymous_id, tree_record.id, NULL, 'Former family member', 'Family Member', TRUE, clock_timestamp()::TEXT, clock_timestamp()::TEXT);
    UPDATE legacy_tree_members SET line_partner_type = 'placeholder', line_partner_id = anonymous_id
      WHERE tree_id = tree_record.id AND line_partner_type = 'member' AND line_partner_id = request.user_id;
    UPDATE family_placeholders SET line_partner_type = 'placeholder', line_partner_id = anonymous_id
      WHERE legacy_tree_id = tree_record.id AND line_partner_type = 'member' AND line_partner_id = request.user_id;
    UPDATE future_moment_makers SET line_partner_type = 'placeholder', line_partner_id = anonymous_id
      WHERE legacy_tree_id = tree_record.id AND line_partner_type = 'member' AND line_partner_id = request.user_id;
    IF tree_record.positioning_anchor_user_id = request.user_id THEN
      UPDATE legacy_trees SET positioning_anchor_user_id = NULL, positioning_anchor_placeholder_id = anonymous_id
        WHERE id = tree_record.id;
    END IF;
  END LOOP;
  UPDATE family_placeholders p SET detached_honored_life = TRUE
    FROM honored_lives h, legacy_trees t
    WHERE h.family_placeholder_id = p.id AND t.id = p.legacy_tree_id
      AND t.owner_user_id <> request.user_id AND h.contributor_user_id = request.user_id
      AND EXISTS (SELECT 1 FROM honored_life_grants g
        WHERE g.honored_life_id = h.id AND g.status = 'active' AND g.recipient_user_id IS NOT NULL);
  UPDATE honored_lives h SET contributor_display_name_snapshot = u.display_name,
    contributor_user_id = NULL, family_placeholder_id = NULL, show_on_tree = FALSE,
    detached_notes = NULL, detached_notes_visible = FALSE
    FROM family_placeholders p, legacy_trees t, users u
    WHERE p.id = h.family_placeholder_id AND t.id = p.legacy_tree_id
      AND t.owner_user_id <> request.user_id AND u.id = request.user_id
      AND h.contributor_user_id = request.user_id AND EXISTS (
        SELECT 1 FROM honored_life_grants g WHERE g.honored_life_id = h.id
          AND g.status = 'active' AND g.recipient_user_id IS NOT NULL
      );
  DELETE FROM honored_lives h USING family_placeholders p, legacy_trees t
    WHERE p.id = h.family_placeholder_id AND t.id = p.legacy_tree_id
      AND t.owner_user_id <> request.user_id AND h.contributor_user_id = request.user_id;
  UPDATE family_placeholders p SET created_by_user_id = NULL FROM legacy_trees t
    WHERE t.id = p.legacy_tree_id AND t.owner_user_id <> request.user_id AND p.created_by_user_id = request.user_id;
  RETURN prepare_account_deletion_cleanup_before_tree_transfer(p_request);
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('086_family_tree_ownership_transfers')
ON CONFLICT (version) DO NOTHING;
COMMIT;
