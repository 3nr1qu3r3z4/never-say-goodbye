BEGIN;

-- Backfill and trigger installation must observe the same existing tree state.
-- Old Preview request handlers should also be quiesced during deployment.
DO $$
BEGIN
  IF to_regclass('family_claim_requests') IS NOT NULL THEN
    LOCK TABLE family_claim_requests IN ACCESS EXCLUSIVE MODE;
  END IF;
END;
$$;
LOCK TABLE users, connected_lives, legacy_trees, legacy_tree_members, family_placeholders,
  future_moment_makers, honored_lives, pending_signups IN SHARE ROW EXCLUSIVE MODE;

-- These columns also exist in the old Preview; associations do not set them.
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS claimed_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS connected_lives_placeholder_decisions (
  actor_user_id TEXT NOT NULL,
  connection_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('keep_both', 'replaced')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (actor_user_id, connection_id)
);

-- Nullable live references permit normal account/tree/placeholder deletion.
-- Closed rows remain as structural audit history, not copies of private content.
CREATE TABLE IF NOT EXISTS connected_lives_placeholder_replacements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  connection_id TEXT REFERENCES connected_lives(id) ON DELETE SET NULL,
  member_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  tree_id TEXT REFERENCES legacy_trees(id) ON DELETE SET NULL,
  placeholder_id TEXT REFERENCES family_placeholders(id) ON DELETE SET NULL,
  replaced_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  attached BOOLEAN NOT NULL DEFAULT TRUE,
  ended_at TIMESTAMPTZ,
  end_reason TEXT,
  CHECK ((active AND ended_at IS NULL AND end_reason IS NULL
          AND actor_user_id IS NOT NULL AND connection_id IS NOT NULL AND member_user_id IS NOT NULL
          AND tree_id IS NOT NULL AND placeholder_id IS NOT NULL)
      OR (NOT active AND NOT attached AND ended_at IS NOT NULL AND end_reason IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS connected_lives_replacement_active_placeholder_idx
  ON connected_lives_placeholder_replacements (placeholder_id) WHERE active;
CREATE UNIQUE INDEX IF NOT EXISTS connected_lives_replacement_active_tree_member_idx
  ON connected_lives_placeholder_replacements (tree_id, member_user_id) WHERE active AND attached;
CREATE UNIQUE INDEX IF NOT EXISTS connected_lives_replacement_active_pair_idx
  ON connected_lives_placeholder_replacements (actor_user_id, connection_id) WHERE active;
REVOKE ALL ON connected_lives_placeholder_decisions, connected_lives_placeholder_replacements FROM PUBLIC;

-- A common unique row makes the member/owner/association invariant hold even
-- when a concurrent transaction uses an older repeatable-read snapshot.
CREATE TABLE IF NOT EXISTS connected_lives_tree_identity_slots (
  tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_present BOOLEAN NOT NULL DEFAULT FALSE,
  owner_present BOOLEAN NOT NULL DEFAULT FALSE,
  replacement_id UUID REFERENCES connected_lives_placeholder_replacements(id) ON DELETE SET NULL,
  PRIMARY KEY (tree_id, user_id),
  CHECK (replacement_id IS NULL OR (NOT member_present AND NOT owner_present))
);
REVOKE ALL ON connected_lives_tree_identity_slots FROM PUBLIC;
INSERT INTO connected_lives_tree_identity_slots(tree_id,user_id,member_present,owner_present)
SELECT tree_id, user_id, bool_or(is_member), bool_or(is_owner)
FROM (
  SELECT tree_id, user_id, TRUE AS is_member, FALSE AS is_owner FROM legacy_tree_members
  UNION ALL
  SELECT id, owner_user_id, FALSE, TRUE FROM legacy_trees
) people GROUP BY tree_id, user_id
ON CONFLICT (tree_id,user_id) DO UPDATE SET
  member_present = EXCLUDED.member_present, owner_present = EXCLUDED.owner_present;

CREATE TABLE IF NOT EXISTS connected_lives_legacy_signup_claim_archive (
  pending_signup_id TEXT PRIMARY KEY,
  selected_kind TEXT,
  selected_id TEXT,
  selection_hash TEXT,
  invitation_binding JSONB,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON connected_lives_legacy_signup_claim_archive FROM PUBLIC;

CREATE OR REPLACE FUNCTION archive_legacy_signup_claim()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE binding JSONB;
BEGIN
  IF to_regclass('pending_signup_invitations') IS NOT NULL THEN
    EXECUTE 'SELECT to_jsonb(b) FROM pending_signup_invitations b WHERE b.pending_signup_id = $1'
      INTO binding USING OLD.id;
  END IF;
  IF to_jsonb(OLD)->>'selected_kind' IS NOT NULL OR binding IS NOT NULL THEN
    INSERT INTO connected_lives_legacy_signup_claim_archive
      (pending_signup_id, selected_kind, selected_id, selection_hash, invitation_binding)
    VALUES (OLD.id, to_jsonb(OLD)->>'selected_kind', to_jsonb(OLD)->>'selected_id',
      to_jsonb(OLD)->>'selection_hash', binding)
    ON CONFLICT (pending_signup_id) DO NOTHING;
  END IF;
  RETURN OLD;
END;
$$;

-- Preserve the old Preview's claimed-record invariant on the clean baseline.
CREATE OR REPLACE FUNCTION prevent_replaced_placeholder_reattachment()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.claimed_at IS NOT NULL AND NEW.legacy_tree_id IS NOT NULL THEN
    RAISE EXCEPTION 'A claimed placeholder cannot be reattached';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_replaced_placeholder_reattachment ON family_placeholders;
CREATE TRIGGER prevent_replaced_placeholder_reattachment
BEFORE INSERT OR UPDATE OF claimed_at, legacy_tree_id ON family_placeholders
FOR EACH ROW EXECUTE FUNCTION prevent_replaced_placeholder_reattachment();

CREATE OR REPLACE FUNCTION close_disconnected_placeholder_replacement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.active AND (NEW.actor_user_id IS NULL OR NEW.member_user_id IS NULL OR NEW.connection_id IS NULL
      OR NEW.tree_id IS NULL OR NEW.placeholder_id IS NULL) THEN
    NEW.active := FALSE;
    NEW.attached := FALSE;
    NEW.ended_at := clock_timestamp();
    NEW.end_reason := CASE WHEN NEW.actor_user_id IS NULL THEN 'actor_deleted'
      WHEN NEW.member_user_id IS NULL THEN 'member_deleted'
      WHEN NEW.connection_id IS NULL THEN 'connection_deleted'
      WHEN NEW.tree_id IS NULL THEN 'tree_deleted' ELSE 'placeholder_deleted' END;
  END IF;
  IF NOT NEW.active THEN NEW.attached := FALSE; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS close_disconnected_placeholder_replacement ON connected_lives_placeholder_replacements;
CREATE TRIGGER close_disconnected_placeholder_replacement
BEFORE UPDATE ON connected_lives_placeholder_replacements
FOR EACH ROW EXECUTE FUNCTION close_disconnected_placeholder_replacement();

CREATE OR REPLACE FUNCTION maintain_placeholder_identity_slot()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.active AND OLD.attached AND
      (NOT NEW.active OR NOT NEW.attached OR OLD.tree_id IS DISTINCT FROM NEW.tree_id
        OR OLD.member_user_id IS DISTINCT FROM NEW.member_user_id) THEN
    UPDATE connected_lives_tree_identity_slots SET replacement_id = NULL
      WHERE tree_id = OLD.tree_id AND user_id = OLD.member_user_id AND replacement_id = OLD.id;
  END IF;
  IF NEW.active AND NEW.attached AND (TG_OP = 'INSERT' OR NOT OLD.active OR NOT OLD.attached
      OR OLD.tree_id IS DISTINCT FROM NEW.tree_id OR OLD.member_user_id IS DISTINCT FROM NEW.member_user_id) THEN
    INSERT INTO connected_lives_tree_identity_slots(tree_id,user_id,replacement_id)
      VALUES (NEW.tree_id,NEW.member_user_id,NEW.id)
    ON CONFLICT (tree_id,user_id) DO UPDATE SET replacement_id = EXCLUDED.replacement_id
      WHERE connected_lives_tree_identity_slots.replacement_id IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Account is already represented in this tree' USING ERRCODE = '23505'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS maintain_placeholder_identity_slot ON connected_lives_placeholder_replacements;
CREATE TRIGGER maintain_placeholder_identity_slot
AFTER INSERT OR UPDATE ON connected_lives_placeholder_replacements
FOR EACH ROW EXECUTE FUNCTION maintain_placeholder_identity_slot();

CREATE OR REPLACE FUNCTION maintain_tree_member_identity_slot()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    UPDATE connected_lives_tree_identity_slots SET member_present = FALSE
      WHERE tree_id = OLD.tree_id AND user_id = OLD.user_id;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    INSERT INTO connected_lives_tree_identity_slots(tree_id,user_id,member_present)
      VALUES (NEW.tree_id,NEW.user_id,TRUE)
    ON CONFLICT (tree_id,user_id) DO UPDATE SET member_present = TRUE;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS maintain_tree_member_identity_slot ON legacy_tree_members;
CREATE TRIGGER maintain_tree_member_identity_slot
AFTER INSERT OR DELETE OR UPDATE OF tree_id, user_id ON legacy_tree_members
FOR EACH ROW EXECUTE FUNCTION maintain_tree_member_identity_slot();

CREATE OR REPLACE FUNCTION maintain_tree_owner_identity_slot()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    UPDATE connected_lives_tree_identity_slots SET owner_present = FALSE
      WHERE tree_id = OLD.id AND user_id = OLD.owner_user_id;
  END IF;
  INSERT INTO connected_lives_tree_identity_slots(tree_id,user_id,owner_present)
    VALUES (NEW.id,NEW.owner_user_id,TRUE)
  ON CONFLICT (tree_id,user_id) DO UPDATE SET owner_present = TRUE;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS maintain_tree_owner_identity_slot ON legacy_trees;
CREATE TRIGGER maintain_tree_owner_identity_slot
AFTER INSERT OR UPDATE OF owner_user_id ON legacy_trees
FOR EACH ROW EXECUTE FUNCTION maintain_tree_owner_identity_slot();

CREATE OR REPLACE FUNCTION close_changed_placeholder_replacement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'connected_lives' THEN
    UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
      end_reason = 'connection_changed'
    WHERE r.active AND r.connection_id = OLD.id AND (
      (NEW.owner_user_id = r.actor_user_id AND NEW.connected_user_id = r.member_user_id)
        OR (NEW.connected_user_id = r.actor_user_id AND NEW.owner_user_id = r.member_user_id)) IS NOT TRUE;
  ELSIF TG_TABLE_NAME = 'family_placeholders' THEN
    UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
      end_reason = 'placeholder_changed'
    WHERE r.active AND r.placeholder_id = OLD.id AND (
      NEW.id IS DISTINCT FROM OLD.id OR (NEW.legacy_tree_id IS NOT NULL AND NEW.legacy_tree_id <> r.tree_id)
      OR NEW.created_by_user_id IS DISTINCT FROM OLD.created_by_user_id
      OR NEW.anonymized_tree_member OR NEW.claimed_at IS NOT NULL);
    UPDATE connected_lives_placeholder_replacements r SET attached = (NEW.legacy_tree_id IS NOT DISTINCT FROM r.tree_id)
    WHERE r.active AND r.placeholder_id = OLD.id;
  ELSE
    UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
      end_reason = 'actor_left_tree'
    WHERE r.active AND r.tree_id = OLD.tree_id AND r.actor_user_id = OLD.user_id;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS close_changed_placeholder_replacement ON connected_lives;
CREATE TRIGGER close_changed_placeholder_replacement
AFTER UPDATE OF status, owner_user_id, connected_user_id ON connected_lives
FOR EACH ROW EXECUTE FUNCTION close_changed_placeholder_replacement();
DROP TRIGGER IF EXISTS close_changed_placeholder_replacement ON family_placeholders;
CREATE TRIGGER close_changed_placeholder_replacement
AFTER UPDATE OF id, legacy_tree_id, created_by_user_id, anonymized_tree_member, claimed_at ON family_placeholders
FOR EACH ROW EXECUTE FUNCTION close_changed_placeholder_replacement();
DROP TRIGGER IF EXISTS close_changed_placeholder_replacement_delete ON legacy_tree_members;
CREATE TRIGGER close_changed_placeholder_replacement_delete
AFTER DELETE ON legacy_tree_members FOR EACH ROW EXECUTE FUNCTION close_changed_placeholder_replacement();
DROP TRIGGER IF EXISTS close_changed_placeholder_replacement_update ON legacy_tree_members;
CREATE TRIGGER close_changed_placeholder_replacement_update
AFTER UPDATE OF tree_id, user_id ON legacy_tree_members
FOR EACH ROW WHEN (OLD.tree_id IS DISTINCT FROM NEW.tree_id OR OLD.user_id IS DISTINCT FROM NEW.user_id)
EXECUTE FUNCTION close_changed_placeholder_replacement();

CREATE OR REPLACE FUNCTION close_owner_role_placeholder_replacements()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
    end_reason = 'management_authority_lost'
  WHERE r.active AND r.tree_id = NEW.tree_id AND r.actor_user_id = NEW.user_id
    AND NOT EXISTS (SELECT 1 FROM family_placeholders p
      WHERE p.id = r.placeholder_id AND p.created_by_user_id = r.actor_user_id);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS close_owner_role_placeholder_replacements ON legacy_tree_members;
CREATE TRIGGER close_owner_role_placeholder_replacements
AFTER UPDATE OF role ON legacy_tree_members
FOR EACH ROW WHEN (OLD.role IS DISTINCT FROM NEW.role AND NEW.role <> 'owner')
EXECUTE FUNCTION close_owner_role_placeholder_replacements();

-- Account inactivity suspends visibility; deletion still closes through FKs.
DROP TRIGGER IF EXISTS close_inactive_account_placeholder_replacements ON users;

CREATE OR REPLACE FUNCTION close_hidden_owner_placeholder_replacement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT NEW.show_on_tree THEN
    UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
      end_reason = 'placeholder_hidden'
    FROM family_placeholders p
    WHERE r.active AND r.placeholder_id = NEW.family_placeholder_id AND p.id = r.placeholder_id
      AND p.created_by_user_id IS DISTINCT FROM r.actor_user_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS close_hidden_owner_placeholder_replacement ON honored_lives;
CREATE TRIGGER close_hidden_owner_placeholder_replacement
AFTER INSERT OR UPDATE OF show_on_tree, family_placeholder_id ON honored_lives
FOR EACH ROW EXECUTE FUNCTION close_hidden_owner_placeholder_replacement();

-- Detach retains the mapping. Restore shares the graph lock with membership
-- changes and refuses a second representation of the same account.
CREATE OR REPLACE FUNCTION guard_associated_placeholder_tree_move()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE association RECORD;
BEGIN
  IF NEW.legacy_tree_id IS NOT DISTINCT FROM OLD.legacy_tree_id THEN RETURN NEW; END IF;
  FOR association IN SELECT r.tree_id, r.member_user_id FROM connected_lives_placeholder_replacements r
      WHERE r.active AND r.placeholder_id = OLD.id LOOP
    PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(association.tree_id));
    IF NEW.legacy_tree_id = association.tree_id AND (
      EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = association.tree_id AND user_id = association.member_user_id)
      OR EXISTS (SELECT 1 FROM legacy_trees WHERE id = association.tree_id AND owner_user_id = association.member_user_id)
      OR EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r WHERE r.active AND r.attached
        AND r.tree_id = association.tree_id AND r.member_user_id = association.member_user_id
        AND r.placeholder_id <> OLD.id)
    ) THEN
      RAISE EXCEPTION 'Account is already represented in this tree' USING ERRCODE = '23505';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_associated_placeholder_tree_move ON family_placeholders;
CREATE TRIGGER guard_associated_placeholder_tree_move
BEFORE UPDATE OF legacy_tree_id ON family_placeholders
FOR EACH ROW EXECUTE FUNCTION guard_associated_placeholder_tree_move();

-- No duplicate account node may be introduced while an association is active.
-- This does not block deletes, account deletion, or ordinary placeholder edits.
CREATE OR REPLACE FUNCTION prevent_associated_tree_member_duplicate()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.tree_id IS NOT DISTINCT FROM OLD.tree_id AND NEW.user_id IS NOT DISTINCT FROM OLD.user_id THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(NEW.tree_id));
  IF EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
      WHERE r.active AND r.attached AND r.tree_id = NEW.tree_id AND r.member_user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Account is already represented in this tree' USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_associated_tree_member_duplicate ON legacy_tree_members;
CREATE TRIGGER prevent_associated_tree_member_duplicate
BEFORE INSERT OR UPDATE OF tree_id, user_id ON legacy_tree_members
FOR EACH ROW EXECUTE FUNCTION prevent_associated_tree_member_duplicate();

CREATE OR REPLACE FUNCTION prevent_associated_tree_owner_duplicate()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.owner_user_id IS NOT DISTINCT FROM OLD.owner_user_id THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(NEW.id));
  IF EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
      WHERE r.active AND r.attached AND r.tree_id = NEW.id AND r.member_user_id = NEW.owner_user_id) THEN
    RAISE EXCEPTION 'Account is already represented in this tree' USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_associated_tree_owner_duplicate ON legacy_trees;
CREATE TRIGGER prevent_associated_tree_owner_duplicate
BEFORE UPDATE OF owner_user_id ON legacy_trees
FOR EACH ROW EXECUTE FUNCTION prevent_associated_tree_owner_duplicate();

CREATE OR REPLACE FUNCTION close_unauthorized_placeholder_replacements()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
    end_reason = 'management_authority_lost'
  WHERE r.active AND r.tree_id = NEW.id AND r.actor_user_id IS DISTINCT FROM NEW.owner_user_id
    AND NOT EXISTS (SELECT 1 FROM family_placeholders p
      WHERE p.id = r.placeholder_id AND p.created_by_user_id = r.actor_user_id);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS close_unauthorized_placeholder_replacements ON legacy_trees;
CREATE TRIGGER close_unauthorized_placeholder_replacements
AFTER UPDATE OF owner_user_id ON legacy_trees
FOR EACH ROW EXECUTE FUNCTION close_unauthorized_placeholder_replacements();

-- Caller supplies the server-side authenticated session hash. The acting
-- creator or tree owner explicitly chooses both the connection and placeholder.
-- Results: kept_both, replaced, unavailable, member_already_in_tree,
-- association_conflict. Existing graph/content rows are never modified.
CREATE OR REPLACE FUNCTION decide_connected_lives_placeholder(
  p_actor TEXT, p_session_hash TEXT, p_connection TEXT, p_placeholder TEXT, p_decision TEXT
) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  target family_placeholders%ROWTYPE;
  connection connected_lives%ROWTYPE;
  member_id TEXT;
  candidate_tree TEXT;
  prior TEXT;
  recorded TEXT;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('keep_both', 'replaced') THEN RETURN 'unavailable'; END IF;
  SELECT legacy_tree_id INTO candidate_tree FROM family_placeholders WHERE id = p_placeholder;
  IF candidate_tree IS NULL THEN RETURN 'unavailable'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(candidate_tree));

  PERFORM 1 FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = p_session_hash AND s.user_id = p_actor
      AND s.expires_at::timestamptz > clock_timestamp() AND u.account_status = 'active'
      AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id = u.id)
    FOR SHARE OF s, u;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  SELECT * INTO connection FROM connected_lives WHERE id = p_connection AND status = 'accepted'
    AND p_actor IN (owner_user_id, connected_user_id) FOR SHARE;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  member_id := CASE WHEN connection.owner_user_id = p_actor THEN connection.connected_user_id ELSE connection.owner_user_id END;
  PERFORM 1 FROM users u WHERE u.id = member_id AND u.id <> p_actor AND u.account_status = 'active'
    AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id = u.id) FOR SHARE;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  SELECT * INTO target FROM family_placeholders
    WHERE id = p_placeholder AND legacy_tree_id = candidate_tree
      AND NOT anonymized_tree_member AND claimed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  PERFORM 1 FROM legacy_tree_members m JOIN legacy_trees t ON t.id = m.tree_id
    WHERE m.tree_id = candidate_tree AND m.user_id = p_actor
      AND (target.created_by_user_id = p_actor OR (t.owner_user_id = p_actor AND m.role = 'owner'))
    FOR SHARE OF m, t;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  -- The locked placeholder fences new Honored Life foreign-key inserts; this
  -- row lock also fences concurrent changes to an existing life's visibility.
  PERFORM 1 FROM honored_lives h WHERE h.family_placeholder_id = target.id FOR SHARE;
  IF target.created_by_user_id IS DISTINCT FROM p_actor AND EXISTS (
    SELECT 1 FROM honored_lives h WHERE h.family_placeholder_id = target.id AND NOT h.show_on_tree
  ) THEN RETURN 'unavailable'; END IF;
  SELECT decision INTO prior FROM connected_lives_placeholder_decisions
    WHERE actor_user_id = p_actor AND connection_id = p_connection FOR UPDATE;
  IF prior IS NOT NULL THEN
    IF prior = 'keep_both' AND p_decision = 'keep_both' THEN RETURN 'kept_both'; END IF;
    RETURN 'unavailable';
  END IF;
  IF p_decision = 'replaced' THEN
    IF EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = candidate_tree AND user_id = member_id)
      OR EXISTS (SELECT 1 FROM legacy_trees WHERE id = candidate_tree AND owner_user_id = member_id)
      THEN RETURN 'member_already_in_tree'; END IF;
    IF EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r WHERE r.active AND
      (r.placeholder_id = target.id OR (r.attached AND r.tree_id = candidate_tree AND r.member_user_id = member_id)))
      THEN RETURN 'association_conflict'; END IF;
  END IF;

  -- The nested transaction rolls back the decision if any unique association
  -- constraint rejects a concurrent transition.
  BEGIN
    INSERT INTO connected_lives_placeholder_decisions(actor_user_id, connection_id, decision)
      VALUES (p_actor, p_connection, p_decision)
      ON CONFLICT (actor_user_id, connection_id) DO NOTHING RETURNING decision INTO recorded;
    IF recorded IS NULL THEN RETURN 'unavailable'; END IF;
    IF p_decision = 'replaced' THEN
      INSERT INTO connected_lives_placeholder_replacements(actor_user_id, connection_id, member_user_id, tree_id, placeholder_id)
        VALUES (p_actor, p_connection, member_id, candidate_tree, target.id);
    END IF;
  EXCEPTION WHEN unique_violation OR check_violation THEN
    RETURN 'association_conflict';
  END;
  RETURN CASE WHEN p_decision = 'keep_both' THEN 'kept_both' ELSE 'replaced' END;
END;
$$;

CREATE OR REPLACE FUNCTION replace_connected_lives_placeholder(
  p_actor TEXT, p_connection TEXT, p_placeholder TEXT
) RETURNS BOOLEAN LANGUAGE sql AS $$
  SELECT decide_connected_lives_placeholder(
    p_actor, current_setting('nsg.session_hash', true), p_connection, p_placeholder, 'replaced'
  ) = 'replaced'
$$;

-- Identity is exposed only to the authenticated acting manager, not all tree members.
CREATE OR REPLACE FUNCTION connected_lives_placeholder_associations(
  p_actor TEXT, p_session_hash TEXT, p_tree TEXT
) RETURNS TABLE(placeholder_id TEXT, member_user_id TEXT, connection_id TEXT, attached BOOLEAN)
LANGUAGE sql STABLE AS $$
  SELECT r.placeholder_id, r.member_user_id, r.connection_id, r.attached
  FROM connected_lives_placeholder_replacements r
  JOIN family_placeholders p ON p.id = r.placeholder_id
  LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
  JOIN legacy_tree_members m ON m.tree_id = r.tree_id AND m.user_id = r.actor_user_id
  JOIN users u ON u.id = m.user_id AND u.account_status = 'active'
  JOIN users represented ON represented.id = r.member_user_id AND represented.account_status = 'active'
  JOIN sessions s ON s.user_id = u.id AND s.token_hash = p_session_hash
  JOIN connected_lives c ON c.id = r.connection_id AND c.status = 'accepted'
    AND ((c.owner_user_id = r.actor_user_id AND c.connected_user_id = r.member_user_id)
      OR (c.connected_user_id = r.actor_user_id AND c.owner_user_id = r.member_user_id))
  WHERE r.active AND r.actor_user_id = p_actor AND r.tree_id = p_tree
    AND (h.id IS NULL OR h.show_on_tree OR p.created_by_user_id = p_actor)
    AND s.expires_at::timestamptz > clock_timestamp()
    AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id IN (p_actor, r.member_user_id))
$$;

-- Other tree members may suppress duplicate placeholder controls without
-- learning the connected account's identity or profile.
CREATE OR REPLACE FUNCTION connected_lives_represented_placeholders(
  p_actor TEXT, p_session_hash TEXT, p_tree TEXT
) RETURNS TABLE(placeholder_id TEXT) LANGUAGE sql STABLE AS $$
  SELECT r.placeholder_id FROM connected_lives_placeholder_replacements r
  JOIN family_placeholders p ON p.id = r.placeholder_id
  LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
  JOIN legacy_tree_members m ON m.tree_id = r.tree_id AND m.user_id = p_actor
  JOIN users u ON u.id = m.user_id AND u.account_status = 'active'
  JOIN users manager ON manager.id = r.actor_user_id AND manager.account_status = 'active'
  JOIN users represented ON represented.id = r.member_user_id AND represented.account_status = 'active'
  JOIN connected_lives c ON c.id = r.connection_id AND c.status = 'accepted'
    AND ((c.owner_user_id = r.actor_user_id AND c.connected_user_id = r.member_user_id)
      OR (c.connected_user_id = r.actor_user_id AND c.owner_user_id = r.member_user_id))
  JOIN sessions s ON s.user_id = u.id AND s.token_hash = p_session_hash
  WHERE r.active AND r.attached AND r.tree_id = p_tree AND s.expires_at::timestamptz > clock_timestamp()
    AND (h.id IS NULL OR h.show_on_tree OR p.created_by_user_id = p_actor)
    AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id IN (p_actor, r.actor_user_id, r.member_user_id))
$$;

-- Old Preview entry points cannot bypass explicit creator selection.
DO $$
BEGIN
  IF to_regprocedure('transfer_family_claim(uuid)') IS NOT NULL THEN
    EXECUTE 'CREATE OR REPLACE FUNCTION transfer_family_claim(p_request uuid) RETURNS boolean LANGUAGE sql AS ''SELECT false''';
  END IF;
  IF to_regprocedure('decide_family_claim(uuid,text,boolean)') IS NOT NULL THEN
    EXECUTE 'CREATE OR REPLACE FUNCTION decide_family_claim(p_request uuid,p_creator text,p_approve boolean) RETURNS boolean LANGUAGE sql AS ''SELECT false''';
  END IF;
  IF to_regclass('family_claim_contacts') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS cancel_changed_family_claim_contact ON family_claim_contacts';
    EXECUTE 'DROP TRIGGER IF EXISTS revoke_ineligible_family_claim_contact ON family_placeholders';
    EXECUTE 'DROP TRIGGER IF EXISTS revoke_ineligible_family_claim_contact ON future_moment_makers';
    EXECUTE 'DROP TRIGGER IF EXISTS revoke_ineligible_family_claim_contact ON honored_lives';
    EXECUTE 'DROP TRIGGER IF EXISTS revoke_claim_contacts_when_creator_leaves_tree ON legacy_tree_members';
    EXECUTE 'DROP TRIGGER IF EXISTS invalidate_family_claim_contact_creator ON family_placeholders';
    EXECUTE 'DROP TRIGGER IF EXISTS invalidate_family_claim_contact_creator ON future_moment_makers';
  END IF;
  IF to_regclass('pending_signup_invitations') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS pending_signup_invitation_link ON pending_signups';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema()
      AND table_name = 'pending_signups' AND column_name = 'selected_kind')
      OR to_regclass('pending_signup_invitations') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS archive_legacy_signup_claim ON pending_signups';
    EXECUTE 'CREATE TRIGGER archive_legacy_signup_claim BEFORE DELETE ON pending_signups FOR EACH ROW EXECUTE FUNCTION archive_legacy_signup_claim()';
  END IF;
  IF to_regprocedure('activate_pending_signup_claim(text,text,text)') IS NOT NULL THEN
    EXECUTE $sql$
      CREATE OR REPLACE FUNCTION activate_pending_signup_claim(p_token_hash TEXT, p_password_hash TEXT, p_tree_id TEXT)
      RETURNS TABLE(user_id TEXT, user_email TEXT, claim_id UUID, creator_email TEXT, claimant_name TEXT, claim_unavailable BOOLEAN)
      LANGUAGE plpgsql AS $body$
      DECLARE pending pending_signups%ROWTYPE; activated RECORD;
      BEGIN
        SELECT * INTO pending FROM pending_signups WHERE token_hash = p_token_hash
          AND password_hash = p_password_hash AND selection_hash IS NULL FOR UPDATE;
        IF NOT FOUND OR pending.details->>'existingAccount' = 'true' THEN RETURN; END IF;
        SELECT * INTO activated FROM activate_pending_signup(p_token_hash, p_password_hash, p_tree_id);
        IF NOT FOUND THEN RETURN; END IF;
        RETURN QUERY SELECT activated.user_id, activated.user_email, NULL::uuid, NULL::text, NULL::text,
          pending.selected_kind IS NOT NULL;
      END;
      $body$
    $sql$;
  END IF;
END;
$$;

INSERT INTO schema_migrations(version) VALUES ('097_connected_lives_placeholder_replacement')
ON CONFLICT (version) DO NOTHING;
COMMIT;
