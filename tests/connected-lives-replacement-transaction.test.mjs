import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pglite = process.env.LEGACY_TREE_TEST_PGLITE;
const preview = process.env.CONNECTED_LIVES_PREVIEW_MIGRATIONS;
const migration = fs.readFileSync(path.join(root, "db", "migrations", "097_connected_lives_placeholder_replacement.sql"), "utf8");

async function setup(usePreview = false) {
  const { PGlite } = createRequire(import.meta.url)(pglite);
  const db = new PGlite();
  await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "091_signup_email_verification.sql"), "utf8"));
  if (usePreview) {
    for (const prefix of ["092_", "093_", "094_", "095_", "096_"]) {
      const file = fs.readdirSync(preview).find((name) => name.startsWith(prefix));
      await db.exec(fs.readFileSync(path.join(preview, file), "utf8"));
    }
  }
  await db.exec(migration);
  await db.exec(migration);
  await db.exec(`
    INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
    VALUES ('actor','a@example.test','hash','A','A','Actor','full-name','free','2026','2026'),
           ('member','m@example.test','hash','M','M','Member','full-name','legacy-forever','2026','2026'),
           ('other','o@example.test','hash','O','O','Other','full-name','free','2026','2026');
    INSERT INTO sessions VALUES ('actor-session','actor','2099-01-01','2026'),
      ('member-session','member','2099-01-01','2026'), ('other-session','other','2099-01-01','2026');
    INSERT INTO legacy_trees(id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree','actor','Family','2026','2026');
    INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at)
      VALUES ('tree','actor','owner','2026'), ('tree','member','member','2026');
    INSERT INTO connected_lives(id,owner_user_id,connected_user_id,display_name,relationship,status,created_at,updated_at)
      VALUES ('conn','actor','member','Member','Family','accepted','2026','2026');
    INSERT INTO family_placeholders(id,legacy_tree_id,created_by_user_id,name,relationship,notes,created_at,updated_at)
      VALUES ('target','tree','actor','Person','Family Member',NULL,'2026','2026'),
      ('another','tree','actor','Another','Family Member',NULL,'2026','2026'),
      ('not-owned','tree','member','Theirs','Family Member',NULL,'2026','2026');
  `);
  return db;
}

async function decide(db, actor, session, placeholder, decision = "replaced") {
  return (await db.query("SELECT decide_connected_lives_placeholder($1,$2,'conn',$3,$4) AS result",
    [actor, session, placeholder, decision])).rows[0].result;
}

async function memberships(db) {
  return (await db.query("SELECT id, membership FROM users WHERE id IN ('actor', 'member') ORDER BY id")).rows;
}

test("replacement is authenticated, atomic, and preserves graph and account data", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    const originalMemberships = [{ id: "actor", membership: "free" }, { id: "member", membership: "legacy-forever" }];
    assert.deepEqual(await memberships(db), originalMemberships);
    await db.exec(`
      INSERT INTO legacy_tree_relationships(id,tree_id,from_kind,from_id,kind,to_kind,to_id)
        VALUES ('edge','tree','placeholder','target','parent','placeholder','another');
    `);
    assert.equal(await decide(db, "actor", "other-session", "target"), "unavailable");
    assert.equal(await decide(db, "actor", "actor-session", "not-owned"), "unavailable");
    assert.equal(await decide(db, "actor", "actor-session", "target"), "replaced");
    assert.deepEqual(await memberships(db), originalMemberships);
    assert.equal(await decide(db, "actor", "actor-session", "another"), "unavailable");
    const result = await db.query(`SELECT p.legacy_tree_id, p.former_tree_id, p.claimed_user_id, p.notes,
      u.display_name FROM family_placeholders p JOIN users u ON u.id=p.claimed_user_id WHERE p.id='target'`);
    assert.deepEqual(result.rows[0], { legacy_tree_id: null, former_tree_id: "tree", claimed_user_id: "member",
      notes: null, display_name: "Member" });
    const content = await db.query("SELECT * FROM connected_lives_replacement_content('actor','actor-session','tree','member')");
    assert.deepEqual(content.rows[0].own_moment_ids, []);
    assert.deepEqual(content.rows[0].milestones_data, []);
    assert.equal((await db.query("SELECT * FROM connected_lives_replacement_content('other','other-session','tree','member')")).rows.length, 0);
    assert.equal((await db.query("SELECT * FROM legacy_tree_relationships WHERE from_kind='member' AND from_id='member' AND to_id='another'")).rows.length, 1);
    await assert.rejects(db.exec("UPDATE family_placeholders SET legacy_tree_id='tree' WHERE id='target'"), /cannot be reattached/);
    assert.equal((await db.query("SELECT decision FROM connected_lives_placeholder_decisions")).rows[0].decision, "replaced");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements")).rows[0].n, 1);
  } finally { await db.close(); }
});

test("committed decisions cannot be changed by a stale opposite choice", { skip: !pglite }, async () => {
  for (const usePreview of preview ? [false, true] : [false]) {
    const db = await setup(usePreview);
    try {
      if (usePreview) {
        await db.exec(`INSERT INTO connected_lives_placeholder_decisions(actor_user_id, connection_id, decision)
          VALUES ('actor', 'conn', 'keep_both')`);
      } else {
        assert.equal(await decide(db, "actor", "actor-session", "target", "keep_both"), "kept_both");
      }
      const before = (await db.query(`SELECT decision, created_at::text FROM connected_lives_placeholder_decisions
        WHERE actor_user_id='actor' AND connection_id='conn'`)).rows[0];
      assert.equal(await decide(db, "actor", "actor-session", "target", "keep_both"), "kept_both");
      assert.equal(await decide(db, "actor", "actor-session", "target"), "unavailable");
      const stale = await db.transaction(async (tx) => {
        await tx.query("SELECT set_config('nsg.session_hash','actor-session',true)");
        return (await tx.query("SELECT replace_connected_lives_placeholder('actor','conn','target') AS ok")).rows[0].ok;
      });
      assert.equal(stale, false);
      assert.deepEqual((await db.query(`SELECT decision, created_at::text FROM connected_lives_placeholder_decisions
        WHERE actor_user_id='actor' AND connection_id='conn'`)).rows[0], before);
      assert.equal((await db.query("SELECT legacy_tree_id FROM family_placeholders WHERE id='target'")).rows[0].legacy_tree_id, "tree");
      assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements")).rows[0].n, 0);

      await db.exec(`INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','other','member','2026');
        INSERT INTO connected_lives(id,owner_user_id,connected_user_id,display_name,relationship,status,created_at,updated_at)
        VALUES ('conn2','actor','other','Other','Family','accepted','2026','2026')`);
      assert.equal((await db.query("SELECT decide_connected_lives_placeholder('actor','actor-session','conn2','another','replaced') AS result")).rows[0].result, "replaced");
      assert.equal((await db.query("SELECT decide_connected_lives_placeholder('actor','actor-session','conn2','target','keep_both') AS result")).rows[0].result, "unavailable");
      assert.equal((await db.query("SELECT decision FROM connected_lives_placeholder_decisions WHERE connection_id='conn2'")).rows[0].decision, "replaced");
    } finally { await db.close(); }
  }
});

test("conflicting graph and milestone transitions leave all data unchanged", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec(`INSERT INTO legacy_tree_relationships(id,tree_id,from_kind,from_id,kind,to_kind,to_id)
      VALUES ('a','tree','placeholder','target','parent','placeholder','another'),
             ('b','tree','member','member','parent','placeholder','another')`);
    assert.equal(await decide(db, "actor", "actor-session", "target"), "graph_conflict");
    assert.equal((await db.query("SELECT legacy_tree_id FROM family_placeholders WHERE id='target'")).rows[0].legacy_tree_id, "tree");
    await db.exec(`DELETE FROM legacy_tree_relationships;
      INSERT INTO family_tree_milestones(id,tree_id,placeholder_id,kind,title) VALUES ('p','tree','target','birthday','P');
      INSERT INTO family_tree_milestones(id,tree_id,user_id,kind,title) VALUES ('u','tree','member','birthday','U');`);
    assert.equal(await decide(db, "actor", "actor-session", "target"), "content_visibility_conflict");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements")).rows[0].n, 0);
  } finally { await db.close(); }
});

test("existing membership is required and dependent implicit relationships survive", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id='tree' AND user_id='member'");
    assert.equal(await decide(db, "actor", "actor-session", "target"), "member_not_in_tree");
    await db.exec(`INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at)
      VALUES ('tree','member','member','2026');
      UPDATE family_placeholders SET relationship='Mother', line_partner_type='placeholder', line_partner_id='target'
        WHERE id='another';`);
    assert.equal(await decide(db, "actor", "actor-session", "target"), "replaced");
    const graph = (await db.query(`SELECT kind,from_kind,from_id,to_kind,to_id FROM legacy_tree_implicit_relationships
      WHERE tree_id='tree' AND source_kind='placeholder' AND source_id='another'`)).rows;
    assert.deepEqual(graph, [{ kind: "parent", from_kind: "placeholder", from_id: "another", to_kind: "member", to_id: "member" }]);
  } finally { await db.close(); }
});

test("the three-argument API requires a transaction-local session and failures roll back", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    assert.equal((await db.query("SELECT replace_connected_lives_placeholder('actor','conn','target') AS ok")).rows[0].ok, false);
    await db.exec(`CREATE FUNCTION fail_retirement() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.id = 'target' AND NEW.legacy_tree_id IS NULL THEN RAISE EXCEPTION 'injected'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER fail_retirement BEFORE UPDATE ON family_placeholders FOR EACH ROW EXECUTE FUNCTION fail_retirement();`);
    await assert.rejects(db.transaction(async (tx) => {
      await tx.query("SELECT set_config('nsg.session_hash','actor-session',true)");
      await tx.query("SELECT replace_connected_lives_placeholder('actor','conn','target')");
    }), /injected/);
    assert.equal((await db.query("SELECT legacy_tree_id FROM family_placeholders WHERE id='target'")).rows[0].legacy_tree_id, "tree");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements")).rows[0].n, 0);
    await db.exec("DROP TRIGGER fail_retirement ON family_placeholders");
    const success = await db.transaction(async (tx) => {
      await tx.query("SELECT set_config('nsg.session_hash','actor-session',true)");
      return (await tx.query("SELECT replace_connected_lives_placeholder('actor','conn','target') AS ok")).rows[0].ok;
    });
    assert.equal(success, true);
  } finally { await db.close(); }
});

test("directed deliveries, claims and recipient bindings block replacement without modifying them", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec(`
      INSERT INTO family_placeholders(id,legacy_tree_id,created_by_user_id,name,relationship,created_at,updated_at)
        VALUES ('third','tree','actor','Third','Family Member','2026','2026');
      INSERT INTO moments(id,user_id,kind,title,created_at,updated_at)
        VALUES ('capsule','actor','cannot-open-until','Capsule','2026','2026'),
               ('claim-moment','actor','cannot-open-until','Claim','2026','2026');
      SELECT activate_recipient_time_capsule('actor','capsule','placeholder','target',
        CURRENT_DATE + 60,'UTC','12:00'::time,NULL);
      INSERT INTO cannot_open_until_claims(id,moment_id,recipient_kind,recipient_id,token_hash,expires_at)
        VALUES ('claim','claim-moment','placeholder','another','claim-token','2099-01-01');
      INSERT INTO cannot_open_until_recipient_bindings(recipient_kind,recipient_id,user_id)
        VALUES ('placeholder','third','member');
    `);
    const before = (await db.query("SELECT to_jsonb(s) AS value FROM cannot_open_until_settings s WHERE moment_id='capsule'")).rows[0].value;
    for (const id of ["target", "another", "third"]) {
      assert.equal(await decide(db, "actor", "actor-session", id), "recipient_binding");
    }
    assert.deepEqual((await db.query("SELECT to_jsonb(s) AS value FROM cannot_open_until_settings s WHERE moment_id='capsule'")).rows[0].value, before);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM cannot_open_until_claims WHERE id='claim' AND recipient_id='another'")).rows[0].n, 1);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM cannot_open_until_recipient_bindings WHERE recipient_id='third' AND user_id='member'")).rows[0].n, 1);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements")).rows[0].n, 0);
  } finally { await db.close(); }
});

test("hidden Honored Life details do not leak through the retained milestone mapping", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec(`
      INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','other','member','2026');
    `);
    assert.equal(await decide(db, "actor", "actor-session", "target"), "replaced");
    await db.exec(`
      UPDATE family_placeholders SET notes='private notes' WHERE id='target';
      INSERT INTO honored_lives(id,family_placeholder_id,contributor_user_id,name,relationship,show_on_tree,short_story)
        VALUES ('life','target','member','Person','Family Member',false,'hidden biography');
      INSERT INTO family_tree_milestones(id,tree_id,placeholder_id,kind,title)
        VALUES ('date','tree','target','custom','Date');
    `);
    const row = (await db.query("SELECT * FROM connected_lives_replacement_content('other','other-session','tree','member')")).rows[0];
    assert.equal(row.placeholder_data, null);
    assert.equal(row.honored_life_data, null);
    assert.equal(row.milestones_data[0].id, "date");
    const direct = (await db.query("SELECT * FROM connected_lives_replacement_honored_life('other','other-session','life')")).rows[0];
    assert.equal(direct.honored_life_data.short_story, "hidden biography");
    assert.equal(direct.placeholder_notes, "private notes");
    assert.equal((await db.query("SELECT * FROM connected_lives_replacement_honored_life('other','actor-session','life')")).rows.length, 0);
  } finally { await db.close(); }
});

test("creator-contributed Honored Life fails closed against detached notes permission expansion", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec(`INSERT INTO honored_lives(id,family_placeholder_id,contributor_user_id,name,relationship)
      VALUES ('life','target','actor','Person','Family Member');`);
    assert.equal(await decide(db, "actor", "actor-session", "target"), "permission_conflict");
    assert.equal((await db.query("SELECT legacy_tree_id FROM family_placeholders WHERE id='target'")).rows[0].legacy_tree_id, "tree");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements")).rows[0].n, 0);
  } finally { await db.close(); }
});

test("released routes cannot lose dates, notes, Honored Lives, Moments, or milestones", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec(`
      INSERT INTO family_placeholders(id,legacy_tree_id,created_by_user_id,name,relationship,created_at,updated_at)
      SELECT id,'tree','actor',id,'Family Member','2026','2026'
      FROM unnest(ARRAY['note','birth-year','birth-date','death-year','memorial','life','moment','milestone','relation','line']) id;
      UPDATE family_placeholders SET notes='keep' WHERE id='note';
      UPDATE family_placeholders SET birth_year=1950 WHERE id='birth-year';
      UPDATE family_placeholders SET birth_date='1950-01-02' WHERE id='birth-date';
      UPDATE family_placeholders SET death_year=2020 WHERE id='death-year';
      UPDATE family_placeholders SET memorial_date='2020-01-02' WHERE id='memorial';
      UPDATE family_placeholders SET relationship='Mother' WHERE id='relation';
      UPDATE family_placeholders SET line_partner_type='member', line_partner_id='actor' WHERE id='line';
      INSERT INTO honored_lives(id,family_placeholder_id,contributor_user_id,name,relationship,short_story,profile_photo_data)
        VALUES ('life-row','life','member','Life','Family Member','story','photo');
      INSERT INTO moments(id,user_id,kind,title,family_placeholder_id,created_at,updated_at)
        VALUES ('moment-row','member','personal','Moment','moment','2026','2026');
      INSERT INTO family_tree_milestones(id,tree_id,placeholder_id,kind,title)
        VALUES ('milestone-row','tree','milestone','custom','Date');
    `);
    for (const id of ["note", "birth-year", "birth-date", "death-year", "memorial", "life", "moment", "milestone", "relation", "line"]) {
      assert.equal(await decide(db, "actor", "actor-session", id), "content_visibility_conflict", id);
    }
    assert.equal((await db.query("SELECT count(*)::int AS n FROM family_placeholders WHERE legacy_tree_id='tree'")).rows[0].n, 13);
    assert.equal((await db.query("SELECT short_story FROM honored_lives WHERE id='life-row'")).rows[0].short_story, "story");
    assert.equal((await db.query("SELECT family_placeholder_id FROM moments WHERE id='moment-row'")).rows[0].family_placeholder_id, "moment");
    assert.equal((await db.query("SELECT placeholder_id FROM family_tree_milestones WHERE id='milestone-row'")).rows[0].placeholder_id, "milestone");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements")).rows[0].n, 0);
  } finally { await db.close(); }
});

test("old Preview migration is compatible and retires destructive claim triggers", { skip: !pglite || !preview }, async () => {
  const db = await setup(true);
  try {
    const originalMemberships = [{ id: "actor", membership: "free" }, { id: "member", membership: "legacy-forever" }];
    assert.deepEqual(await memberships(db), originalMemberships);
    await db.exec(`INSERT INTO family_claim_contacts(id,creator_user_id,placeholder_id,email_normalized)
      VALUES ('00000000-0000-0000-0000-000000000001','actor','target','m@example.test');
      INSERT INTO family_claim_requests(id,contact_id,source_kind,source_id,creator_user_id,claimant_user_id)
      VALUES ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001',
        'placeholder','target','actor','member');`);
    assert.equal(await decide(db, "actor", "actor-session", "target"), "replaced");
    assert.deepEqual(await memberships(db), originalMemberships);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM family_claim_contacts")).rows[0].n, 1);
    assert.equal((await db.query("SELECT status FROM family_claim_requests")).rows[0].status, "pending");
    await assert.rejects(db.exec("UPDATE family_placeholders SET legacy_tree_id='tree' WHERE id='target'"), /cannot be attached|cannot be reattached/);
    assert.equal((await db.query("SELECT transfer_family_claim('00000000-0000-0000-0000-000000000001') AS ok")).rows[0].ok, false);
    await db.exec(`
      INSERT INTO pending_signups(id,email,username,password_hash,details,token_hash,token_expires_at,selected_kind,selected_id)
        VALUES ('signup','new@example.test','new','hash','{}','signup-token','2099-01-01','placeholder','target');
      INSERT INTO connected_lives_invitations(id,inviter_user_id,invitee_email,invitee_email_normalized,token_hash,expires_at)
        VALUES ('invite','actor','new@example.test','new@example.test','invite-token','2099-01-01');
      INSERT INTO pending_signup_invitations(pending_signup_id,invitation_id,token_hash)
        VALUES ('signup','invite','invite-token');
      DELETE FROM pending_signups WHERE id='signup';
    `);
    const archived = (await db.query("SELECT * FROM connected_lives_legacy_signup_claim_archive WHERE pending_signup_id='signup'")).rows[0];
    assert.equal(archived.selected_id, "target");
    assert.equal(archived.invitation_binding.invitation_id, "invite");
    assert.equal((await db.query("SELECT status FROM connected_lives_invitations WHERE id='invite'")).rows[0].status, "pending");
    await db.exec(`INSERT INTO pending_signups(id,email,username,password_hash,details,token_hash,token_expires_at,selected_kind,selected_id)
      VALUES ('signup2','new2@example.test','new2','hash',
        '{"firstName":"New","lastName":"User","displayName":"New User","displayStyle":"full-name","discoverability":"searchable","featured":false,"preferredLanguage":"en","treeName":"Family"}',
        'signup-token-2','2099-01-01','placeholder','target');`);
    const activated = (await db.query("SELECT * FROM activate_pending_signup_claim('signup-token-2','hash','new-tree')")).rows[0];
    assert.equal(activated.user_id, "signup2");
    assert.equal(activated.claim_unavailable, true);
    assert.equal(activated.claim_id, null);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM family_claim_requests")).rows[0].n, 1);
    assert.equal((await db.query("SELECT selected_id FROM connected_lives_legacy_signup_claim_archive WHERE pending_signup_id='signup2'")).rows[0].selected_id, "target");
  } finally { await db.close(); }
});
