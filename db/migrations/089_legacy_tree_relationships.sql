BEGIN;

ALTER TABLE legacy_trees ADD COLUMN IF NOT EXISTS positioning_anchor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE legacy_trees ADD COLUMN IF NOT EXISTS positioning_anchor_placeholder_id TEXT REFERENCES family_placeholders(id) ON DELETE SET NULL;
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS anonymized_tree_member BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE family_placeholders ALTER COLUMN created_by_user_id DROP NOT NULL;
ALTER TABLE future_moment_makers ALTER COLUMN owner_user_id DROP NOT NULL;

UPDATE legacy_trees SET positioning_anchor_user_id = owner_user_id
WHERE positioning_anchor_user_id IS NULL AND positioning_anchor_placeholder_id IS NULL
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

CREATE OR REPLACE FUNCTION prevent_anonymized_tree_recipient()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.recipient_kind = 'placeholder' AND NEW.status = 'active' AND EXISTS (
    SELECT 1 FROM family_placeholders WHERE id = NEW.placeholder_recipient_id AND anonymized_tree_member
  ) THEN
    RAISE EXCEPTION 'Recipient is unavailable';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_anonymized_tree_recipient ON cannot_open_until_settings;
CREATE TRIGGER prevent_anonymized_tree_recipient BEFORE INSERT OR UPDATE ON cannot_open_until_settings
FOR EACH ROW EXECUTE FUNCTION prevent_anonymized_tree_recipient();

CREATE TABLE IF NOT EXISTS legacy_tree_relationships (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  from_kind TEXT NOT NULL CHECK (from_kind IN ('member', 'placeholder', 'future')),
  from_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('parent', 'partner', 'sibling')),
  to_kind TEXT NOT NULL CHECK (to_kind IN ('member', 'placeholder', 'future')),
  to_id TEXT NOT NULL,
  CHECK ((from_kind, from_id) <> (to_kind, to_id)),
  UNIQUE (tree_id, from_kind, from_id, kind, to_kind, to_id)
);
CREATE INDEX IF NOT EXISTS legacy_tree_relationships_to_idx
  ON legacy_tree_relationships (tree_id, to_kind, to_id);

CREATE OR REPLACE FUNCTION legacy_tree_person_exists(p_tree TEXT, p_kind TEXT, p_person TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT CASE p_kind
    WHEN 'member' THEN EXISTS (
      SELECT 1 FROM legacy_tree_members WHERE tree_id = p_tree AND user_id = p_person
      UNION ALL
      SELECT 1 FROM legacy_trees WHERE id = p_tree AND owner_user_id = p_person
    )
    WHEN 'placeholder' THEN EXISTS (
      SELECT 1 FROM family_placeholders WHERE legacy_tree_id = p_tree AND id = p_person
    )
    WHEN 'future' THEN EXISTS (
      SELECT 1 FROM future_moment_makers WHERE legacy_tree_id = p_tree AND id = p_person
    )
    ELSE FALSE
  END;
$$;

CREATE OR REPLACE FUNCTION legacy_tree_person_selectable(p_tree TEXT, p_kind TEXT, p_person TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT CASE p_kind
    WHEN 'member' THEN EXISTS (
      SELECT 1 FROM legacy_tree_members WHERE tree_id = p_tree AND user_id = p_person
      UNION ALL
      SELECT 1 FROM legacy_trees WHERE id = p_tree AND owner_user_id = p_person
    )
    WHEN 'placeholder' THEN EXISTS (
      SELECT 1 FROM family_placeholders p
      LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
      WHERE p.legacy_tree_id = p_tree AND p.id = p_person AND COALESCE(h.show_on_tree, TRUE)
    )
    WHEN 'future' THEN EXISTS (
      SELECT 1 FROM future_moment_makers
      WHERE legacy_tree_id = p_tree AND id = p_person AND status <> 'archived' AND archived_at IS NULL
    )
    ELSE FALSE
  END;
$$;

CREATE OR REPLACE VIEW legacy_tree_implicit_relationships AS
WITH people AS (
  SELECT tree_id, 'member'::TEXT AS person_kind, user_id AS person_id,
         relationship, line_partner_type, line_partner_id
  FROM legacy_tree_members
  UNION ALL
  SELECT legacy_tree_id, 'placeholder', id, relationship, line_partner_type, line_partner_id
  FROM family_placeholders
  UNION ALL
  SELECT legacy_tree_id, 'future', id, relationship, line_partner_type, line_partner_id
  FROM future_moment_makers WHERE legacy_tree_id IS NOT NULL AND status <> 'archived' AND archived_at IS NULL
), normalized AS (
  SELECT p.tree_id, p.person_kind, p.person_id,
         COALESCE(p.line_partner_type, CASE WHEN t.positioning_anchor_placeholder_id IS NOT NULL THEN 'placeholder' ELSE 'member' END) AS reference_kind,
         COALESCE(p.line_partner_id, t.positioning_anchor_placeholder_id, t.positioning_anchor_user_id, t.owner_user_id) AS reference_id,
         regexp_replace(lower(btrim(COALESCE(p.relationship, ''))), '[[:space:]-]+', '', 'g') AS label
  FROM people p JOIN legacy_trees t ON t.id = p.tree_id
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

CREATE OR REPLACE FUNCTION validate_legacy_tree_relationship()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  swapped_kind TEXT;
  swapped_id TEXT;
  retaining_endpoint BOOLEAN := FALSE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(NEW.tree_id));
  IF NEW.kind IN ('partner', 'sibling') AND (NEW.from_kind, NEW.from_id) > (NEW.to_kind, NEW.to_id) THEN
    swapped_kind := NEW.from_kind;
    swapped_id := NEW.from_id;
    NEW.from_kind := NEW.to_kind;
    NEW.from_id := NEW.to_id;
    NEW.to_kind := swapped_kind;
    NEW.to_id := swapped_id;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    SELECT EXISTS (
      SELECT 1 FROM account_deletion_requests d
      JOIN users u ON u.id = d.user_id AND u.account_status = 'inactive'
      WHERE d.user_id = current_setting('nsg.account_deletion_user', TRUE)
        AND d.local_cleanup_at IS NULL AND d.preservation_completed_at IS NOT NULL
        AND (
          ((OLD.from_kind, OLD.from_id) = ('member', d.user_id)
            AND ((NEW.from_kind, NEW.from_id) = (OLD.to_kind, OLD.to_id)
              OR (NEW.to_kind, NEW.to_id) = (OLD.to_kind, OLD.to_id)))
          OR ((OLD.to_kind, OLD.to_id) = ('member', d.user_id)
            AND ((NEW.from_kind, NEW.from_id) = (OLD.from_kind, OLD.from_id)
              OR (NEW.to_kind, NEW.to_id) = (OLD.from_kind, OLD.from_id)))
        )
        AND EXISTS (
          SELECT 1 FROM family_placeholders p WHERE p.legacy_tree_id = NEW.tree_id AND p.anonymized_tree_member
            AND ((NEW.from_kind, NEW.from_id) = ('placeholder', p.id)
              OR (NEW.to_kind, NEW.to_id) = ('placeholder', p.id))
        )
    ) INTO retaining_endpoint;
  END IF;
  IF (NOT legacy_tree_person_selectable(NEW.tree_id, NEW.from_kind, NEW.from_id)
      AND NOT (retaining_endpoint AND legacy_tree_person_exists(NEW.tree_id, NEW.from_kind, NEW.from_id)
        AND ((NEW.from_kind, NEW.from_id) = (OLD.from_kind, OLD.from_id)
          OR (NEW.from_kind, NEW.from_id) = (OLD.to_kind, OLD.to_id))))
     OR (NOT legacy_tree_person_selectable(NEW.tree_id, NEW.to_kind, NEW.to_id)
      AND NOT (retaining_endpoint AND legacy_tree_person_exists(NEW.tree_id, NEW.to_kind, NEW.to_id)
        AND ((NEW.to_kind, NEW.to_id) = (OLD.from_kind, OLD.from_id)
          OR (NEW.to_kind, NEW.to_id) = (OLD.to_kind, OLD.to_id)))) THEN
    RAISE EXCEPTION 'Both people must belong to this tree' USING ERRCODE = '23503';
  END IF;
  IF EXISTS (
    SELECT 1 FROM legacy_tree_implicit_relationships r
    WHERE r.tree_id = NEW.tree_id AND r.kind = NEW.kind AND (
      (r.from_kind, r.from_id, r.to_kind, r.to_id) = (NEW.from_kind, NEW.from_id, NEW.to_kind, NEW.to_id)
      OR (NEW.kind IN ('partner', 'sibling') AND
          (r.from_kind, r.from_id, r.to_kind, r.to_id) = (NEW.to_kind, NEW.to_id, NEW.from_kind, NEW.from_id))
    )
  ) THEN
    RAISE EXCEPTION 'This relationship already exists' USING ERRCODE = '23505';
  END IF;
  IF NEW.kind = 'parent' AND EXISTS (
    WITH RECURSIVE edges AS (
      SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships
      WHERE tree_id = NEW.tree_id AND kind = 'parent' AND (TG_OP <> 'UPDATE' OR id <> OLD.id)
      UNION
      SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_implicit_relationships
      WHERE tree_id = NEW.tree_id AND kind = 'parent'
    ), descendants(person_kind, person_id) AS (
      SELECT NEW.to_kind, NEW.to_id
      UNION
      SELECT r.to_kind, r.to_id FROM edges r
      JOIN descendants d ON r.from_kind = d.person_kind AND r.from_id = d.person_id
    )
    SELECT 1 FROM descendants WHERE person_kind = NEW.from_kind AND person_id = NEW.from_id
  ) THEN
    RAISE EXCEPTION 'A parent relationship cannot create circular ancestry' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION validate_legacy_tree_implicit_relationship()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  person_tree TEXT;
  person_kind TEXT;
  person_id TEXT;
  candidate RECORD;
BEGIN
  IF TG_TABLE_NAME = 'legacy_tree_members' THEN
    person_tree := NEW.tree_id;
    person_kind := 'member';
    person_id := NEW.user_id;
  ELSIF TG_TABLE_NAME = 'family_placeholders' THEN
    person_tree := NEW.legacy_tree_id;
    person_kind := 'placeholder';
    person_id := NEW.id;
  ELSE
    person_tree := NEW.legacy_tree_id;
    person_kind := 'future';
    person_id := NEW.id;
  END IF;
  IF person_tree IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(person_tree));
  SELECT * INTO candidate FROM legacy_tree_implicit_relationships
  WHERE tree_id = person_tree AND source_kind = person_kind AND source_id = person_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF EXISTS (
    SELECT 1 FROM legacy_tree_relationships r
    WHERE r.tree_id = person_tree AND r.kind = candidate.kind AND (
      (r.from_kind, r.from_id, r.to_kind, r.to_id) = (candidate.from_kind, candidate.from_id, candidate.to_kind, candidate.to_id)
      OR (candidate.kind IN ('partner', 'sibling') AND
          (r.from_kind, r.from_id, r.to_kind, r.to_id) = (candidate.to_kind, candidate.to_id, candidate.from_kind, candidate.from_id))
    )
  ) THEN
    RAISE EXCEPTION 'This relationship already exists' USING ERRCODE = '23505';
  END IF;
  IF candidate.kind = 'parent' AND EXISTS (
    WITH RECURSIVE edges AS (
      SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships
      WHERE tree_id = person_tree AND kind = 'parent'
      UNION
      SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_implicit_relationships
      WHERE tree_id = person_tree AND kind = 'parent'
        AND (source_kind, source_id) <> (person_kind, person_id)
    ), descendants(kind, id) AS (
      SELECT candidate.to_kind, candidate.to_id
      UNION
      SELECT e.to_kind, e.to_id FROM edges e
      JOIN descendants d ON e.from_kind = d.kind AND e.from_id = d.id
    )
    SELECT 1 FROM descendants WHERE kind = candidate.from_kind AND id = candidate.from_id
  ) THEN
    RAISE EXCEPTION 'A parent relationship cannot create circular ancestry' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_legacy_tree_relationship_before_write ON legacy_tree_relationships;
CREATE TRIGGER validate_legacy_tree_relationship_before_write
BEFORE INSERT OR UPDATE ON legacy_tree_relationships
FOR EACH ROW EXECUTE FUNCTION validate_legacy_tree_relationship();

DROP TRIGGER IF EXISTS validate_legacy_tree_member_relationship ON legacy_tree_members;
CREATE TRIGGER validate_legacy_tree_member_relationship
AFTER INSERT OR UPDATE OF relationship, line_partner_type, line_partner_id ON legacy_tree_members
FOR EACH ROW EXECUTE FUNCTION validate_legacy_tree_implicit_relationship();
DROP TRIGGER IF EXISTS validate_family_placeholder_relationship ON family_placeholders;
CREATE TRIGGER validate_family_placeholder_relationship
AFTER INSERT OR UPDATE OF relationship, line_partner_type, line_partner_id ON family_placeholders
FOR EACH ROW EXECUTE FUNCTION validate_legacy_tree_implicit_relationship();
DROP TRIGGER IF EXISTS validate_future_moment_maker_relationship ON future_moment_makers;
CREATE TRIGGER validate_future_moment_maker_relationship
AFTER INSERT OR UPDATE OF relationship, line_partner_type, line_partner_id ON future_moment_makers
FOR EACH ROW EXECUTE FUNCTION validate_legacy_tree_implicit_relationship();

CREATE OR REPLACE FUNCTION remove_legacy_tree_person_relationships()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  old_tree TEXT;
  old_kind TEXT;
  old_person TEXT;
BEGIN
  IF TG_TABLE_NAME = 'legacy_tree_members' THEN
    old_tree := OLD.tree_id;
    old_kind := 'member';
    old_person := OLD.user_id;
  ELSIF TG_TABLE_NAME = 'family_placeholders' THEN
    old_tree := OLD.legacy_tree_id;
    old_kind := 'placeholder';
    old_person := OLD.id;
  ELSE
    old_tree := OLD.legacy_tree_id;
    old_kind := 'future';
    old_person := OLD.id;
  END IF;
  IF old_kind = 'member' AND EXISTS (
    SELECT 1 FROM legacy_trees WHERE id = old_tree AND owner_user_id = old_person
  ) THEN RETURN OLD; END IF;
  IF old_tree IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(old_tree));
    DELETE FROM legacy_tree_relationships
    WHERE tree_id = old_tree AND (
      (from_kind = old_kind AND from_id = old_person) OR
      (to_kind = old_kind AND to_id = old_person)
    );
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS remove_legacy_tree_member_relationships ON legacy_tree_members;
CREATE TRIGGER remove_legacy_tree_member_relationships
AFTER DELETE ON legacy_tree_members FOR EACH ROW EXECUTE FUNCTION remove_legacy_tree_person_relationships();
DROP TRIGGER IF EXISTS move_legacy_tree_member_relationships ON legacy_tree_members;
CREATE TRIGGER move_legacy_tree_member_relationships
AFTER UPDATE OF tree_id, user_id ON legacy_tree_members
FOR EACH ROW WHEN (OLD.tree_id IS DISTINCT FROM NEW.tree_id OR OLD.user_id IS DISTINCT FROM NEW.user_id)
EXECUTE FUNCTION remove_legacy_tree_person_relationships();
DROP TRIGGER IF EXISTS remove_family_placeholder_relationships ON family_placeholders;
CREATE TRIGGER remove_family_placeholder_relationships
AFTER DELETE ON family_placeholders FOR EACH ROW EXECUTE FUNCTION remove_legacy_tree_person_relationships();
DROP TRIGGER IF EXISTS move_family_placeholder_relationships ON family_placeholders;
CREATE TRIGGER move_family_placeholder_relationships
AFTER UPDATE OF legacy_tree_id, id ON family_placeholders
FOR EACH ROW WHEN (OLD.legacy_tree_id IS DISTINCT FROM NEW.legacy_tree_id OR OLD.id IS DISTINCT FROM NEW.id)
EXECUTE FUNCTION remove_legacy_tree_person_relationships();
DROP TRIGGER IF EXISTS remove_future_moment_maker_relationships ON future_moment_makers;
CREATE TRIGGER remove_future_moment_maker_relationships
AFTER DELETE ON future_moment_makers FOR EACH ROW EXECUTE FUNCTION remove_legacy_tree_person_relationships();
DROP TRIGGER IF EXISTS move_future_moment_maker_relationships ON future_moment_makers;
CREATE TRIGGER move_future_moment_maker_relationships
AFTER UPDATE OF legacy_tree_id, id ON future_moment_makers
FOR EACH ROW WHEN (OLD.legacy_tree_id IS DISTINCT FROM NEW.legacy_tree_id OR OLD.id IS DISTINCT FROM NEW.id)
EXECUTE FUNCTION remove_legacy_tree_person_relationships();

DO $$
BEGIN
  IF to_regprocedure('prepare_account_deletion_cleanup_before_tree_relationships(uuid)') IS NULL THEN
    ALTER FUNCTION prepare_account_deletion_cleanup(UUID) RENAME TO prepare_account_deletion_cleanup_before_tree_relationships;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION prepare_account_deletion_cleanup(p_request UUID)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  request account_deletion_requests%ROWTYPE;
  tree_record RECORD;
  former_member RECORD;
  anonymous_id TEXT;
BEGIN
  SELECT * INTO request FROM account_deletion_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account deletion request not found'; END IF;
  IF request.local_cleanup_at IS NOT NULL THEN
    RETURN prepare_account_deletion_cleanup_before_tree_relationships(p_request);
  END IF;
  PERFORM 1 FROM users WHERE id = request.user_id AND account_status = 'inactive' FOR UPDATE;
  IF NOT FOUND OR request.preservation_completed_at IS NULL
    OR EXISTS (SELECT 1 FROM sessions WHERE user_id = request.user_id) THEN
    RAISE EXCEPTION 'Account deletion cleanup prerequisites are unavailable';
  END IF;
  PERFORM set_config('nsg.account_deletion_user', request.user_id, TRUE);

  LOCK TABLE honored_lives, family_placeholders, legacy_trees, legacy_tree_members IN SHARE ROW EXCLUSIVE MODE;
  IF to_regclass('honored_life_grants') IS NOT NULL THEN
    LOCK TABLE honored_life_grants IN SHARE ROW EXCLUSIVE MODE;
  END IF;
  LOCK TABLE future_moment_makers, legacy_tree_relationships IN SHARE ROW EXCLUSIVE MODE;
  UPDATE legacy_tree_ownership_transfers SET status = 'cancelled', cancelled_at = clock_timestamp()
    WHERE status = 'pending' AND request.user_id IN (original_owner_user_id, new_owner_user_id);
  FOR tree_record IN
    SELECT t.id, t.positioning_anchor_user_id
    FROM legacy_trees t
    WHERE t.owner_user_id <> request.user_id AND (
      t.positioning_anchor_user_id = request.user_id OR EXISTS (
        SELECT 1 FROM legacy_tree_relationships r WHERE r.tree_id = t.id AND
          ((r.from_kind = 'member' AND r.from_id = request.user_id) OR
           (r.to_kind = 'member' AND r.to_id = request.user_id))
        UNION ALL
        SELECT 1 FROM legacy_tree_implicit_relationships r
          WHERE r.tree_id = t.id AND r.source_kind = 'member' AND r.source_id = request.user_id
        UNION ALL
        SELECT 1 FROM legacy_tree_members m
          WHERE m.tree_id = t.id AND m.user_id = request.user_id
            AND regexp_replace(lower(btrim(m.relationship)), '[[:space:]-]+', '', 'g') IN
              ('grandparent', 'grandmother', 'grandfather', 'grandma', 'grandpa', 'grandmom', 'granddad',
               'nana', 'papa', 'grandchild', 'grandson', 'granddaughter',
               'aunt', 'uncle', 'cousin', 'greataunt', 'greatuncle', 'niece', 'nephew')
        UNION ALL
        SELECT 1 FROM legacy_tree_members m
          WHERE m.tree_id = t.id AND m.line_partner_type = 'member' AND m.line_partner_id = request.user_id
        UNION ALL
        SELECT 1 FROM family_placeholders p
          WHERE p.legacy_tree_id = t.id AND p.line_partner_type = 'member' AND p.line_partner_id = request.user_id
        UNION ALL
        SELECT 1 FROM future_moment_makers f
          WHERE f.legacy_tree_id = t.id AND f.line_partner_type = 'member' AND f.line_partner_id = request.user_id
      )
    )
    ORDER BY t.id
  LOOP
    PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(tree_record.id));
    SELECT relationship, line_partner_type, line_partner_id INTO former_member
      FROM legacy_tree_members WHERE tree_id = tree_record.id AND user_id = request.user_id;
    anonymous_id := gen_random_uuid()::TEXT;
    INSERT INTO family_placeholders
      (id, legacy_tree_id, created_by_user_id, name, relationship, anonymized_tree_member, created_at, updated_at)
    VALUES (anonymous_id, tree_record.id, NULL, 'Former family member', 'Family Member', TRUE,
      clock_timestamp()::TEXT, clock_timestamp()::TEXT);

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
    UPDATE legacy_tree_relationships SET
      from_kind = CASE WHEN from_kind = 'member' AND from_id = request.user_id THEN 'placeholder' ELSE from_kind END,
      from_id = CASE WHEN from_kind = 'member' AND from_id = request.user_id THEN anonymous_id ELSE from_id END,
      to_kind = CASE WHEN to_kind = 'member' AND to_id = request.user_id THEN 'placeholder' ELSE to_kind END,
      to_id = CASE WHEN to_kind = 'member' AND to_id = request.user_id THEN anonymous_id ELSE to_id END
      WHERE tree_id = tree_record.id AND
        ((from_kind = 'member' AND from_id = request.user_id) OR
         (to_kind = 'member' AND to_id = request.user_id));

    IF regexp_replace(lower(btrim(COALESCE(former_member.relationship, ''))), '[[:space:]-]+', '', 'g') IN
      ('grandparent', 'grandmother', 'grandfather', 'grandma', 'grandpa', 'grandmom', 'granddad',
       'nana', 'papa', 'grandchild', 'grandson', 'granddaughter',
       'aunt', 'uncle', 'cousin', 'greataunt', 'greatuncle', 'niece', 'nephew',
       'parent', 'mother', 'father', 'mom', 'mum', 'dad', 'mommy', 'daddy', 'mama',
       'child', 'son', 'daughter', 'spouse', 'partner', 'wife', 'husband',
       'sibling', 'brother', 'sister')
      AND (former_member.line_partner_type IS NULL OR
        legacy_tree_person_exists(tree_record.id, former_member.line_partner_type, former_member.line_partner_id)) THEN
      UPDATE family_placeholders SET relationship = former_member.relationship,
        line_partner_type = CASE WHEN former_member.line_partner_type = 'member'
          AND former_member.line_partner_id = request.user_id THEN 'placeholder' ELSE former_member.line_partner_type END,
        line_partner_id = CASE WHEN former_member.line_partner_type = 'member'
          AND former_member.line_partner_id = request.user_id THEN anonymous_id ELSE former_member.line_partner_id END
      WHERE id = anonymous_id;
    END IF;
  END LOOP;

  IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '086_family_tree_ownership_transfers') THEN
    UPDATE family_placeholders p SET created_by_user_id = NULL FROM legacy_trees t
      WHERE t.id = p.legacy_tree_id AND t.owner_user_id <> request.user_id AND p.created_by_user_id = request.user_id;
    UPDATE future_moment_makers f SET owner_user_id = NULL FROM legacy_trees t
      WHERE t.id = f.legacy_tree_id AND t.owner_user_id <> request.user_id AND f.owner_user_id = request.user_id;
  END IF;
  RETURN prepare_account_deletion_cleanup_before_tree_relationships(p_request);
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('089_legacy_tree_relationships')
ON CONFLICT (version) DO NOTHING;
COMMIT;
