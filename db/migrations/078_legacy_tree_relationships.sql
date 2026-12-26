BEGIN;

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
         COALESCE(p.line_partner_type, 'member') AS reference_kind,
         COALESCE(p.line_partner_id, t.owner_user_id) AS reference_id,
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
  IF NOT legacy_tree_person_selectable(NEW.tree_id, NEW.from_kind, NEW.from_id)
     OR NOT legacy_tree_person_selectable(NEW.tree_id, NEW.to_kind, NEW.to_id) THEN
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

INSERT INTO schema_migrations (version) VALUES ('078_legacy_tree_relationships')
ON CONFLICT (version) DO NOTHING;
COMMIT;
