BEGIN;

DO $migration$
BEGIN
IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '054_independent_honored_lives') THEN
ALTER TABLE honored_lives ADD COLUMN id TEXT;
-- NOSONAR - One-time migration backfill for independent Honored Lives identifiers.
UPDATE honored_lives SET id = family_placeholder_id;
ALTER TABLE honored_lives ALTER COLUMN id SET NOT NULL;
ALTER TABLE honored_lives DROP CONSTRAINT honored_lives_pkey;
ALTER TABLE honored_lives DROP CONSTRAINT honored_lives_family_placeholder_id_fkey;
ALTER TABLE honored_lives ALTER COLUMN family_placeholder_id DROP NOT NULL;
ALTER TABLE honored_lives ADD CONSTRAINT honored_lives_pkey PRIMARY KEY (id);
ALTER TABLE honored_lives ADD CONSTRAINT honored_lives_family_placeholder_id_key UNIQUE (family_placeholder_id);
ALTER TABLE honored_lives ADD CONSTRAINT honored_lives_family_placeholder_id_fkey
  FOREIGN KEY (family_placeholder_id) REFERENCES family_placeholders(id) ON DELETE SET NULL;
ALTER TABLE honored_lives
  ADD COLUMN name TEXT,
  ADD COLUMN relationship TEXT,
  ADD COLUMN birth_date DATE,
  ADD COLUMN birth_year INTEGER,
  ADD COLUMN death_year INTEGER,
  ADD COLUMN memorial_date DATE,
  ADD COLUMN detached_notes TEXT,
  ADD COLUMN detached_notes_visible BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE honored_lives h SET
  name = p.name, relationship = p.relationship, birth_date = p.birth_date,
  birth_year = p.birth_year, death_year = p.death_year, memorial_date = p.memorial_date
FROM family_placeholders p WHERE p.id = h.family_placeholder_id;
ALTER TABLE honored_lives ADD CONSTRAINT honored_lives_detached_details_check
  CHECK (family_placeholder_id IS NOT NULL OR (name IS NOT NULL AND relationship IS NOT NULL));
END IF;
END;
$migration$;

CREATE OR REPLACE FUNCTION honored_life_assign_id()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id IS NULL THEN NEW.id := NEW.family_placeholder_id; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS honored_life_assign_id_before_insert ON honored_lives;
CREATE TRIGGER honored_life_assign_id_before_insert
  BEFORE INSERT ON honored_lives FOR EACH ROW EXECUTE FUNCTION honored_life_assign_id();

CREATE OR REPLACE FUNCTION honored_life_initialize_details()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE honored_lives h SET
    name = p.name, relationship = p.relationship, birth_date = p.birth_date,
    birth_year = p.birth_year, death_year = p.death_year, memorial_date = p.memorial_date
  FROM family_placeholders p
  WHERE h.id = NEW.id AND h.family_placeholder_id = p.id AND h.name IS NULL;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS honored_life_initialize_details_after_insert ON honored_lives;
CREATE CONSTRAINT TRIGGER honored_life_initialize_details_after_insert
  AFTER INSERT ON honored_lives DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION honored_life_initialize_details();

CREATE OR REPLACE FUNCTION preserve_honored_life_before_placeholder_delete()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM honored_lives WHERE family_placeholder_id = OLD.id)
    AND EXISTS (SELECT 1 FROM legacy_trees WHERE id = OLD.legacy_tree_id)
    AND EXISTS (SELECT 1 FROM users WHERE id = OLD.created_by_user_id)
    AND EXISTS (
    SELECT 1 FROM legacy_tree_members WHERE tree_id = OLD.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = OLD.id
    UNION ALL
    SELECT 1 FROM family_placeholders WHERE legacy_tree_id = OLD.legacy_tree_id AND id <> OLD.id AND line_partner_type = 'placeholder' AND line_partner_id = OLD.id
    UNION ALL
    SELECT 1 FROM future_moment_makers WHERE legacy_tree_id = OLD.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Cannot remove a tree entry while others are positioned relative to it';
  END IF;
  UPDATE honored_lives SET
    name = COALESCE(name, OLD.name), relationship = COALESCE(relationship, OLD.relationship),
    birth_date = CASE WHEN name IS NULL THEN OLD.birth_date ELSE birth_date END,
    birth_year = CASE WHEN name IS NULL THEN OLD.birth_year ELSE birth_year END,
    death_year = CASE WHEN name IS NULL THEN OLD.death_year ELSE death_year END,
    memorial_date = CASE WHEN name IS NULL THEN OLD.memorial_date ELSE memorial_date END,
    detached_notes = OLD.notes, detached_notes_visible = COALESCE(contributor_user_id = OLD.created_by_user_id, FALSE),
    show_on_tree = FALSE
  WHERE family_placeholder_id = OLD.id;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS preserve_honored_life_before_placeholder_delete ON family_placeholders;
CREATE TRIGGER preserve_honored_life_before_placeholder_delete
  BEFORE DELETE ON family_placeholders FOR EACH ROW EXECUTE FUNCTION preserve_honored_life_before_placeholder_delete();

INSERT INTO schema_migrations (version) VALUES ('054_independent_honored_lives')
ON CONFLICT (version) DO NOTHING;
COMMIT;
