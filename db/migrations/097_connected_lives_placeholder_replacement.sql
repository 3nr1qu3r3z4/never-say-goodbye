BEGIN;

-- Contract: decide_connected_lives_placeholder(actor, session_hash, connection,
-- placeholder, 'keep_both'|'replaced') returns kept_both, replaced, unavailable,
-- member_not_in_tree, recipient_binding, permission_conflict,
-- content_visibility_conflict, or graph_conflict.
-- Integrity errors during a graph transition raise and roll back the statement.
-- Decisions are final for an actor/connection; repeating keep_both is idempotent.
-- The three-argument replace wrapper reads SET LOCAL nsg.session_hash and returns
-- true only on replacement. All callers must be trusted server-side code.
-- Retained content remains under its original owners and ACLs. Calendar/tree
-- consumers must use connected_lives_replacement_content rather than treating
-- the placeholder's milestone or Moment as owned by the registered member.
-- The two history tables contain stable identifiers; access and retention for
-- these tables and the legacy signup archive must be governed as sensitive data.

-- A detached record remains the owner of its content; it is not the member's profile.
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS claimed_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS connected_lives_placeholder_decisions (
  actor_user_id TEXT NOT NULL,
  connection_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('keep_both', 'replaced')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (actor_user_id, connection_id)
);

CREATE TABLE IF NOT EXISTS connected_lives_placeholder_replacements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id TEXT NOT NULL,
  connection_id TEXT NOT NULL,
  member_user_id TEXT NOT NULL,
  tree_id TEXT NOT NULL,
  placeholder_id TEXT NOT NULL UNIQUE,
  replaced_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  placeholder_before JSONB NOT NULL,
  tree_before JSONB NOT NULL,
  members_before JSONB NOT NULL,
  placeholders_before JSONB NOT NULL,
  futures_before JSONB NOT NULL,
  relationships_before JSONB NOT NULL,
  milestones_before JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS connected_lives_legacy_signup_claim_archive (
  pending_signup_id TEXT PRIMARY KEY,
  selected_kind TEXT,
  selected_id TEXT,
  selection_hash TEXT,
  invitation_binding JSONB,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON connected_lives_legacy_signup_claim_archive FROM PUBLIC;
REVOKE ALL ON connected_lives_placeholder_replacements FROM PUBLIC;
REVOKE ALL ON connected_lives_placeholder_decisions FROM PUBLIC;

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

CREATE OR REPLACE FUNCTION prevent_replaced_placeholder_reattachment()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.claimed_at IS NOT NULL AND NEW.legacy_tree_id IS NOT NULL THEN
    RAISE EXCEPTION 'A replaced placeholder cannot be reattached';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_replaced_placeholder_reattachment ON family_placeholders;
CREATE TRIGGER prevent_replaced_placeholder_reattachment
BEFORE INSERT OR UPDATE OF claimed_at, legacy_tree_id ON family_placeholders
FOR EACH ROW EXECUTE FUNCTION prevent_replaced_placeholder_reattachment();

-- The application must supply the authenticated session's server-side token hash.
-- A session hash is a credential, not an actor id supplied by a browser.
CREATE OR REPLACE FUNCTION decide_connected_lives_placeholder(
  p_actor TEXT, p_session_hash TEXT, p_connection TEXT, p_placeholder TEXT, p_decision TEXT
) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  target family_placeholders%ROWTYPE;
  connection connected_lives%ROWTYPE;
  member_id TEXT;
  prior TEXT;
  graph_before JSONB;
  graph_after JSONB;
  edge RECORD;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('keep_both', 'replaced') THEN RETURN 'unavailable'; END IF;

  -- Existing writers do not all take the graph advisory lock. Table locks also
  -- fence those writers, including concurrent additions of dependent records.
  LOCK TABLE users, sessions, account_deletion_requests, connected_lives,
    legacy_trees, legacy_tree_members, family_placeholders, future_moment_makers,
    legacy_tree_relationships, family_tree_milestones, honored_lives, moments,
    cannot_open_until_settings, cannot_open_until_claims, cannot_open_until_recipient_bindings,
    connected_lives_placeholder_decisions, connected_lives_placeholder_replacements IN SHARE ROW EXCLUSIVE MODE;
  IF NOT EXISTS (
    SELECT 1 FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = p_session_hash AND s.user_id = p_actor
      AND s.expires_at::timestamptz > clock_timestamp() AND u.account_status = 'active'
      AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id = u.id)
  ) THEN RETURN 'unavailable'; END IF;
  SELECT * INTO connection FROM connected_lives WHERE id = p_connection AND status = 'accepted'
    AND p_actor IN (owner_user_id, connected_user_id);
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  member_id := CASE WHEN connection.owner_user_id = p_actor THEN connection.connected_user_id ELSE connection.owner_user_id END;
  IF member_id IS NULL OR NOT EXISTS (SELECT 1 FROM users u WHERE u.id = member_id AND u.account_status = 'active')
      OR EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = member_id) THEN RETURN 'unavailable'; END IF;
  SELECT * INTO target FROM family_placeholders
    WHERE id = p_placeholder AND created_by_user_id = p_actor AND legacy_tree_id IS NOT NULL
      AND NOT anonymized_tree_member AND claimed_at IS NULL;
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = target.legacy_tree_id AND user_id = p_actor)
    THEN RETURN 'unavailable'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(target.legacy_tree_id));

  SELECT decision INTO prior FROM connected_lives_placeholder_decisions
    WHERE actor_user_id = p_actor AND connection_id = p_connection FOR UPDATE;
  IF prior IS NOT NULL THEN
    IF prior = 'keep_both' AND p_decision = 'keep_both' THEN RETURN 'kept_both'; END IF;
    RETURN 'unavailable';
  END IF;
  IF p_decision = 'keep_both' THEN
    INSERT INTO connected_lives_placeholder_decisions(actor_user_id, connection_id, decision)
    VALUES (p_actor, p_connection, 'keep_both');
    RETURN 'kept_both';
  END IF;

  -- Adding a member would grant tree-wide access; replacement must not do that.
  IF NOT EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = target.legacy_tree_id AND user_id = member_id)
    THEN RETURN 'member_not_in_tree'; END IF;
  -- The released Honored Life editor gives a detached placeholder's creator
  -- notes access without tree membership when they also contributed the life.
  IF EXISTS (SELECT 1 FROM honored_lives WHERE family_placeholder_id = target.id AND contributor_user_id = p_actor)
    THEN RETURN 'permission_conflict'; END IF;
  -- Released views join these records through legacy_tree_id. Detaching them
  -- before those views use the mapping would hide previously available data.
  IF target.birth_year IS NOT NULL OR target.death_year IS NOT NULL OR target.birth_date IS NOT NULL
      OR target.memorial_date IS NOT NULL OR target.notes IS NOT NULL
      OR regexp_replace(lower(btrim(target.relationship)), '[[:space:]-]+', '', 'g') <> 'familymember'
      OR target.line_partner_type IS NOT NULL OR target.line_reference_unavailable
      OR EXISTS (SELECT 1 FROM honored_lives WHERE family_placeholder_id = target.id)
      OR EXISTS (SELECT 1 FROM moments WHERE family_placeholder_id = target.id)
      OR EXISTS (SELECT 1 FROM family_tree_milestones WHERE placeholder_id = target.id)
    THEN RETURN 'content_visibility_conflict'; END IF;
  -- Capsule recipient bindings cannot safely be reinterpreted as member consent.
  IF EXISTS (SELECT 1 FROM cannot_open_until_settings WHERE placeholder_recipient_id = target.id)
    OR EXISTS (SELECT 1 FROM cannot_open_until_claims WHERE recipient_kind = 'placeholder' AND recipient_id = target.id)
    OR EXISTS (SELECT 1 FROM cannot_open_until_recipient_bindings WHERE recipient_kind = 'placeholder' AND recipient_id = target.id)
    THEN RETURN 'recipient_binding'; END IF;
  SELECT COALESCE(jsonb_agg(to_jsonb(g) ORDER BY g.kind, g.from_kind, g.from_id, g.to_kind, g.to_id), '[]'::jsonb)
  INTO graph_before FROM (
    SELECT DISTINCT kind,
      CASE WHEN from_kind = 'placeholder' AND from_id = target.id THEN 'member' ELSE from_kind END AS from_kind,
      CASE WHEN from_kind = 'placeholder' AND from_id = target.id THEN member_id ELSE from_id END AS from_id,
      CASE WHEN to_kind = 'placeholder' AND to_id = target.id THEN 'member' ELSE to_kind END AS to_kind,
      CASE WHEN to_kind = 'placeholder' AND to_id = target.id THEN member_id ELSE to_id END AS to_id
    FROM (
      SELECT kind, from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships WHERE tree_id = target.legacy_tree_id
      UNION
      SELECT kind, from_kind, from_id, to_kind, to_id FROM legacy_tree_implicit_relationships WHERE tree_id = target.legacy_tree_id
    ) x
  ) g;
  IF EXISTS (SELECT 1 FROM jsonb_to_recordset(graph_before)
      AS g(kind TEXT, from_kind TEXT, from_id TEXT, to_kind TEXT, to_id TEXT)
      WHERE (g.from_kind, g.from_id) = (g.to_kind, g.to_id)) THEN RETURN 'graph_conflict'; END IF;
  IF (SELECT count(*) FROM (
      SELECT DISTINCT kind,
        CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN to_kind ELSE from_kind END AS fk,
        CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN to_id ELSE from_id END AS fi,
        CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN from_kind ELSE to_kind END AS tk,
        CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN from_id ELSE to_id END AS ti
      FROM (
        SELECT kind, from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships WHERE tree_id = target.legacy_tree_id
        UNION ALL
        SELECT kind, from_kind, from_id, to_kind, to_id FROM legacy_tree_implicit_relationships WHERE tree_id = target.legacy_tree_id
      ) original
    ) original_edges) <>
    (SELECT count(*) FROM (
      SELECT DISTINCT kind,
        CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN to_kind ELSE from_kind END AS fk,
        CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN to_id ELSE from_id END AS fi,
        CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN from_kind ELSE to_kind END AS tk,
        CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN from_id ELSE to_id END AS ti
      FROM jsonb_to_recordset(graph_before) AS g(kind TEXT, from_kind TEXT, from_id TEXT, to_kind TEXT, to_id TEXT)
    ) mapped_edges) THEN RETURN 'graph_conflict'; END IF;

  INSERT INTO connected_lives_placeholder_replacements
    (actor_user_id, connection_id, member_user_id, tree_id, placeholder_id, placeholder_before, tree_before,
     members_before, placeholders_before, futures_before, relationships_before, milestones_before)
  SELECT p_actor, p_connection, member_id, target.legacy_tree_id, target.id,
    jsonb_build_object('id', target.id, 'legacy_tree_id', target.legacy_tree_id,
      'former_tree_id', target.former_tree_id, 'relationship', target.relationship,
      'line_partner_type', target.line_partner_type, 'line_partner_id', target.line_partner_id,
      'line_reference_unavailable', target.line_reference_unavailable, 'claimed_user_id', target.claimed_user_id,
      'claimed_at', target.claimed_at, 'updated_at', target.updated_at),
    jsonb_build_object('id', t.id, 'positioning_anchor_user_id', t.positioning_anchor_user_id,
      'positioning_anchor_placeholder_id', t.positioning_anchor_placeholder_id),
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('tree_id',m.tree_id,'user_id',m.user_id,
      'line_partner_type',m.line_partner_type,'line_partner_id',m.line_partner_id)), '[]'::jsonb)
      FROM legacy_tree_members m WHERE m.tree_id = target.legacy_tree_id AND m.line_partner_type = 'placeholder' AND m.line_partner_id = target.id),
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',p.id,
      'line_partner_type',p.line_partner_type,'line_partner_id',p.line_partner_id)), '[]'::jsonb)
      FROM family_placeholders p WHERE p.legacy_tree_id = target.legacy_tree_id AND p.line_partner_type = 'placeholder' AND p.line_partner_id = target.id),
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',f.id,
      'line_partner_type',f.line_partner_type,'line_partner_id',f.line_partner_id)), '[]'::jsonb)
      FROM future_moment_makers f WHERE f.legacy_tree_id = target.legacy_tree_id AND f.line_partner_type = 'placeholder' AND f.line_partner_id = target.id),
    (SELECT COALESCE(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM legacy_tree_relationships r WHERE r.tree_id = target.legacy_tree_id AND ((r.from_kind = 'placeholder' AND r.from_id = target.id) OR (r.to_kind = 'placeholder' AND r.to_id = target.id))),
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',m.id,'placeholder_id',m.placeholder_id)), '[]'::jsonb)
      FROM family_tree_milestones m WHERE m.tree_id = target.legacy_tree_id AND m.placeholder_id = target.id)
  FROM legacy_trees t WHERE t.id = target.legacy_tree_id;

  -- The snapshot includes all explicit edges and the original source metadata.
  DELETE FROM legacy_tree_relationships WHERE tree_id = target.legacy_tree_id AND
    ((from_kind = 'placeholder' AND from_id = target.id) OR (to_kind = 'placeholder' AND to_id = target.id));
  UPDATE legacy_trees SET positioning_anchor_placeholder_id = NULL, positioning_anchor_user_id = member_id
    WHERE id = target.legacy_tree_id AND positioning_anchor_placeholder_id = target.id;
  UPDATE family_placeholders SET legacy_tree_id = NULL, former_tree_id = target.legacy_tree_id,
    claimed_user_id = member_id, claimed_at = clock_timestamp(), updated_at = clock_timestamp()::text WHERE id = target.id;
  UPDATE legacy_tree_members SET line_partner_type = 'member', line_partner_id = member_id
    WHERE tree_id = target.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = target.id;
  UPDATE family_placeholders SET line_partner_type = 'member', line_partner_id = member_id
    WHERE legacy_tree_id = target.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = target.id;
  UPDATE future_moment_makers SET line_partner_type = 'member', line_partner_id = member_id
    WHERE legacy_tree_id = target.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = target.id;
  -- Keep milestone subjects unchanged: changing user_id would give the
  -- registered member edit/delete authority over someone else's records.

  -- Recreate exactly the pre-transition semantic graph; existing equivalent
  -- implicit relationships need no extra explicit row.
  FOR edge IN SELECT * FROM jsonb_to_recordset(graph_before)
      AS g(kind TEXT, from_kind TEXT, from_id TEXT, to_kind TEXT, to_id TEXT) LOOP
    IF NOT EXISTS (
      SELECT 1 FROM (
        SELECT kind, from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships WHERE tree_id = target.legacy_tree_id
        UNION ALL
        SELECT kind, from_kind, from_id, to_kind, to_id FROM legacy_tree_implicit_relationships WHERE tree_id = target.legacy_tree_id
      ) r WHERE r.kind = edge.kind AND (
        (r.from_kind, r.from_id, r.to_kind, r.to_id) = (edge.from_kind, edge.from_id, edge.to_kind, edge.to_id)
        OR (edge.kind IN ('partner', 'sibling') AND
          (r.from_kind, r.from_id, r.to_kind, r.to_id) = (edge.to_kind, edge.to_id, edge.from_kind, edge.from_id))
      )
    ) THEN
      INSERT INTO legacy_tree_relationships(id, tree_id, from_kind, from_id, kind, to_kind, to_id)
      VALUES (gen_random_uuid()::text, target.legacy_tree_id, edge.from_kind, edge.from_id, edge.kind, edge.to_kind, edge.to_id);
    END IF;
  END LOOP;
  -- Compare canonical symmetric edges so endpoint ordering is immaterial.
  SELECT COALESCE(jsonb_agg(to_jsonb(g) ORDER BY g.kind, g.from_kind, g.from_id, g.to_kind, g.to_id), '[]'::jsonb)
  INTO graph_after FROM (
    SELECT DISTINCT kind,
      CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN to_kind ELSE from_kind END AS from_kind,
      CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN to_id ELSE from_id END AS from_id,
      CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN from_kind ELSE to_kind END AS to_kind,
      CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN from_id ELSE to_id END AS to_id
    FROM (
      SELECT kind, from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships WHERE tree_id = target.legacy_tree_id
      UNION ALL
      SELECT kind, from_kind, from_id, to_kind, to_id FROM legacy_tree_implicit_relationships WHERE tree_id = target.legacy_tree_id
    ) x
  ) g;
  SELECT COALESCE(jsonb_agg(to_jsonb(g) ORDER BY g.kind, g.from_kind, g.from_id, g.to_kind, g.to_id), '[]'::jsonb)
  INTO graph_before FROM (
    SELECT DISTINCT kind,
      CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN to_kind ELSE from_kind END AS from_kind,
      CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN to_id ELSE from_id END AS from_id,
      CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN from_kind ELSE to_kind END AS to_kind,
      CASE WHEN kind IN ('partner','sibling') AND (from_kind, from_id) > (to_kind, to_id) THEN from_id ELSE to_id END AS to_id
    FROM jsonb_to_recordset(graph_before) AS x(kind TEXT, from_kind TEXT, from_id TEXT, to_kind TEXT, to_id TEXT)
  ) g;
  IF graph_before <> graph_after THEN RAISE EXCEPTION 'Replacement would change the relationship graph' USING ERRCODE = '23514'; END IF;
  INSERT INTO connected_lives_placeholder_decisions(actor_user_id, connection_id, decision)
    VALUES (p_actor, p_connection, 'replaced');
  RETURN 'replaced';
END;
$$;

-- This entry point requires a transaction-local authenticated session credential.
CREATE OR REPLACE FUNCTION replace_connected_lives_placeholder(
  p_actor TEXT, p_connection TEXT, p_placeholder TEXT
) RETURNS BOOLEAN LANGUAGE sql AS $$
  SELECT decide_connected_lives_placeholder(
    p_actor, current_setting('nsg.session_hash', true), p_connection, p_placeholder, 'replaced'
  ) = 'replaced'
$$;

-- Reads only data the tree member could see on the placeholder before replacement.
-- Moment IDs are restricted to the caller's own records; normal Moment ACLs still apply.
CREATE OR REPLACE FUNCTION connected_lives_replacement_content(
  p_actor TEXT, p_session_hash TEXT, p_tree TEXT, p_member TEXT
) RETURNS TABLE(placeholder_id TEXT, placeholder_data JSONB, honored_life_data JSONB,
  milestones_data JSONB, own_moment_ids JSONB)
LANGUAGE sql STABLE AS $$
  SELECT p.id,
    CASE WHEN h.id IS NULL OR h.show_on_tree OR h.contributor_user_id = p_actor OR p.created_by_user_id = p_actor
      THEN to_jsonb(p) END,
    CASE WHEN h.id IS NOT NULL AND (h.show_on_tree OR h.contributor_user_id = p_actor OR p.created_by_user_id = p_actor)
      THEN to_jsonb(h) END,
    (SELECT COALESCE(jsonb_agg(to_jsonb(m) ORDER BY m.id), '[]'::jsonb)
       FROM family_tree_milestones m WHERE m.tree_id = r.tree_id AND m.placeholder_id = p.id),
    (SELECT COALESCE(jsonb_agg(m.id ORDER BY m.id), '[]'::jsonb)
       FROM moments m WHERE m.family_placeholder_id = p.id AND m.user_id = p_actor)
  FROM connected_lives_placeholder_replacements r
  JOIN family_placeholders p ON p.id = r.placeholder_id AND p.claimed_at IS NOT NULL
  LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
  JOIN legacy_tree_members member ON member.tree_id = r.tree_id AND member.user_id = p_actor
  JOIN users u ON u.id = member.user_id AND u.account_status = 'active'
  JOIN sessions s ON s.user_id = u.id AND s.token_hash = p_session_hash
  WHERE r.tree_id = p_tree AND r.member_user_id = p_member
    AND s.expires_at::timestamptz > clock_timestamp()
    AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id = p_actor)
    AND (h.id IS NULL OR h.show_on_tree OR h.contributor_user_id = p_actor OR p.created_by_user_id = p_actor
      OR EXISTS (SELECT 1 FROM family_tree_milestones m WHERE m.tree_id = r.tree_id AND m.placeholder_id = p.id)
      OR EXISTS (SELECT 1 FROM moments m WHERE m.family_placeholder_id = p.id AND m.user_id = p_actor))
$$;

-- A hidden life was not listed on the tree, but its detail page allowed any
-- tree member who knew its id. Preserve that direct lookup without listing it.
CREATE OR REPLACE FUNCTION connected_lives_replacement_honored_life(
  p_actor TEXT, p_session_hash TEXT, p_life TEXT
) RETURNS TABLE(honored_life_data JSONB, placeholder_notes TEXT, tree_id TEXT)
LANGUAGE sql STABLE AS $$
  SELECT to_jsonb(h),
    CASE WHEN member.user_id IS NOT NULL THEN p.notes END,
    CASE WHEN member.user_id IS NOT NULL THEN r.tree_id END
  FROM honored_lives h
  JOIN family_placeholders p ON p.id = h.family_placeholder_id
  JOIN connected_lives_placeholder_replacements r ON r.placeholder_id = p.id
  JOIN users u ON u.id = p_actor AND u.account_status = 'active'
  JOIN sessions s ON s.user_id = u.id AND s.token_hash = p_session_hash
  LEFT JOIN legacy_tree_members member ON member.tree_id = r.tree_id AND member.user_id = p_actor
  WHERE h.id = p_life AND p.claimed_at IS NOT NULL
    AND s.expires_at::timestamptz > clock_timestamp()
    AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id = p_actor)
    AND (member.user_id IS NOT NULL OR h.contributor_user_id = p_actor)
$$;

-- Old Preview entry points cannot bypass the revised explicit selection.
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
