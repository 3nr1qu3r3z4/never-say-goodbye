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
  const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8");
  const replacementStart = schema.lastIndexOf(migration);
  await db.exec(replacementStart < 0 ? schema : schema.slice(0, replacementStart));
  await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "091_signup_email_verification.sql"), "utf8"));
  if (usePreview) {
    const prefixes = usePreview === "partial" ? ["092_", "093_"] : ["092_", "093_", "094_", "095_", "096_"];
    for (const prefix of prefixes) {
      const file = fs.readdirSync(preview).find((name) => name.startsWith(prefix));
      await db.exec(fs.readFileSync(path.join(preview, file), "utf8"));
    }
  }
  await db.exec(migration);
  await db.exec(migration);
  await db.exec(`
    INSERT INTO users (id,email,password_hash,first_name,last_name,display_name,display_style,membership,discoverability,created_at,updated_at)
    VALUES ('actor','a@example.test','hash','A','A','Actor','full-name','free','searchable','2026','2026'),
      ('member','m@example.test','hash','M','M','Member','full-name','legacy-forever','private','2026','2026'),
      ('other','o@example.test','hash','O','O','Other','full-name','free','searchable','2026','2026'),
      ('member2','m2@example.test','hash','N','N','Member 2','full-name','free','private','2026','2026');
    INSERT INTO sessions VALUES ('actor-session','actor','2099-01-01','2026'),
      ('member-session','member','2099-01-01','2026'), ('other-session','other','2099-01-01','2026');
    INSERT INTO legacy_trees(id,owner_user_id,name,created_at,updated_at) VALUES ('tree','actor','Family','2026','2026');
    INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at)
      VALUES ('tree','actor','owner','2026'), ('tree','other','member','2026');
    INSERT INTO connected_lives(id,owner_user_id,connected_user_id,display_name,relationship,status,created_at,updated_at)
      VALUES ('conn','actor','member','Member','Family','accepted','2026','2026');
    INSERT INTO family_placeholders(id,legacy_tree_id,created_by_user_id,name,relationship,notes,created_at,updated_at)
      VALUES ('target','tree','actor','Person','Family Member','Creator notes','2026','2026'),
      ('another','tree','actor','Another','Family Member',NULL,'2026','2026'),
      ('not-owned','tree','other','Theirs','Family Member',NULL,'2026','2026');
  `);
  return db;
}

async function decide(db, placeholder = "target", decision = "replaced", actor = "actor", session = "actor-session", connection = "conn") {
  return (await db.query("SELECT decide_connected_lives_placeholder($1,$2,$3,$4,$5) AS result",
    [actor, session, connection, placeholder, decision])).rows[0].result;
}

async function snapshot(db) {
  return (await db.query(`SELECT
    (SELECT to_jsonb(p) FROM family_placeholders p WHERE p.id='target') AS placeholder,
    (SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM legacy_tree_relationships r) AS edges,
    (SELECT jsonb_agg(to_jsonb(r) ORDER BY r.tree_id,r.source_kind,r.source_id)
      FROM legacy_tree_implicit_relationships r) AS implicit_edges,
    (SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id) FROM family_tree_milestones m) AS milestones,
    (SELECT to_jsonb(h) FROM honored_lives h WHERE h.id='life') AS life,
    (SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id) FROM moments m) AS moments,
    (SELECT to_jsonb(s) FROM cannot_open_until_settings s WHERE s.moment_id='capsule') AS capsule,
    (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM cannot_open_until_claims c) AS claims,
    (SELECT jsonb_agg(to_jsonb(b) ORDER BY b.recipient_id) FROM cannot_open_until_recipient_bindings b) AS bindings,
    (SELECT jsonb_agg(to_jsonb(u) ORDER BY u.id) FROM users u WHERE u.id IN ('actor','member')) AS accounts
  `)).rows[0];
}

test("association preserves the complete source and does not grant membership or private identity", { skip: !pglite }, async () => {
  for (const usePreview of preview ? [false, "partial", true] : [false]) {
    const db = await setup(usePreview);
    try {
      await db.exec(`
        UPDATE family_placeholders SET relationship='Mother', birth_date='1950-01-02', birth_year=1950 WHERE id='target';
        INSERT INTO legacy_tree_relationships(id,tree_id,from_kind,from_id,kind,to_kind,to_id)
          VALUES ('edge','tree','placeholder','target','sibling','placeholder','another');
        INSERT INTO moments(id,user_id,kind,title,family_placeholder_id,audience,created_at,updated_at)
          VALUES ('moment','actor','personal','Private','target','private','2026','2026'),
                 ('capsule','actor','cannot-open-until','Capsule',NULL,'private','2026','2026');
        SELECT activate_recipient_time_capsule('actor','capsule','placeholder','target',
          CURRENT_DATE + 60,'UTC','12:00'::time,NULL);
        INSERT INTO cannot_open_until_claims(id,moment_id,recipient_kind,recipient_id,token_hash,expires_at)
          VALUES ('claim','capsule','placeholder','target','claim-token','2099-01-01');
        INSERT INTO cannot_open_until_recipient_bindings(recipient_kind,recipient_id,user_id)
          VALUES ('placeholder','target','other');
        INSERT INTO family_tree_milestones(id,tree_id,placeholder_id,kind,title)
          VALUES ('date','tree','target','birthday','Date');
        INSERT INTO honored_lives(id,family_placeholder_id,contributor_user_id,name,relationship,short_story,profile_photo_data)
          VALUES ('life','target','actor','Person','Mother','Biography','picture');
      `);
      if (usePreview) await db.exec(`INSERT INTO family_claim_contacts(id,creator_user_id,placeholder_id,email_normalized)
        VALUES ('00000000-0000-0000-0000-000000000001','actor','target','m@example.test');
        INSERT INTO family_claim_requests(id,contact_id,source_kind,source_id,creator_user_id,claimant_user_id)
        VALUES ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001',
          'placeholder','target','actor','member')`);
      const before = await snapshot(db);
      assert.equal(await decide(db, "target", "replaced", "actor", "other-session"), "unavailable");
      assert.equal(await decide(db), "replaced");
      assert.deepEqual(await snapshot(db), before);
      assert.equal((await db.query("SELECT count(*)::int AS n FROM legacy_tree_members WHERE tree_id='tree' AND user_id='member'")).rows[0].n, 0);
      assert.deepEqual((await db.query("SELECT actor_user_id,member_user_id,tree_id,placeholder_id,active FROM connected_lives_placeholder_replacements")).rows[0],
        { actor_user_id: "actor", member_user_id: "member", tree_id: "tree", placeholder_id: "target", active: true });
      assert.deepEqual((await db.query("SELECT * FROM connected_lives_placeholder_associations('actor','actor-session','tree')")).rows,
        [{ placeholder_id: "target", member_user_id: "member", connection_id: "conn", attached: true }]);
      assert.equal((await db.query("SELECT * FROM connected_lives_placeholder_associations('other','other-session','tree')")).rows.length, 0);
      assert.equal((await db.query("SELECT * FROM connected_lives_placeholder_associations('actor','other-session','tree')")).rows.length, 0);
      assert.deepEqual((await db.query("SELECT * FROM connected_lives_represented_placeholders('other','other-session','tree')")).rows,
        [{ placeholder_id: "target" }]);
      assert.equal((await db.query("SELECT * FROM connected_lives_represented_placeholders('member','member-session','tree')")).rows.length, 0);
      if (usePreview) {
        assert.equal((await db.query("SELECT count(*)::int AS n FROM family_claim_contacts")).rows[0].n, 1);
        assert.equal((await db.query("SELECT status FROM family_claim_requests")).rows[0].status, "pending");
      }
    } finally { await db.close(); }
  }
});

test("tree owners may manage visible records, but not another creator's hidden Honored Life", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec(`INSERT INTO honored_lives(id,family_placeholder_id,contributor_user_id,name,relationship,show_on_tree)
      VALUES ('hidden','not-owned','other','Theirs','Family Member',false)`);
    assert.equal(await decide(db, "not-owned", "keep_both"), "unavailable");
    assert.equal(await decide(db, "not-owned"), "unavailable");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_decisions")).rows[0].n, 0);
    await db.exec("UPDATE honored_lives SET show_on_tree=TRUE WHERE id='hidden'");
    assert.equal(await decide(db, "not-owned"), "replaced");
    assert.equal((await db.query("SELECT created_by_user_id FROM family_placeholders WHERE id='not-owned'")).rows[0].created_by_user_id, "other");
    await db.exec("UPDATE legacy_trees SET owner_user_id='other' WHERE id='tree'");
    assert.deepEqual((await db.query("SELECT active,end_reason FROM connected_lives_placeholder_replacements")).rows[0],
      { active: false, end_reason: "management_authority_lost" });
  } finally { await db.close(); }
});

test("owner-managed decisions require both ownership and owner role, and role loss closes them", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    for (const role of ["member", "admin"]) {
      await db.query("UPDATE legacy_tree_members SET role=$1 WHERE tree_id='tree' AND user_id='actor'", [role]);
      assert.equal(await decide(db, "not-owned", "keep_both"), "unavailable");
      assert.equal(await decide(db, "not-owned"), "unavailable");
    }
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_decisions")).rows[0].n, 0);
    await db.exec("UPDATE legacy_tree_members SET role='owner' WHERE tree_id='tree' AND user_id='actor'");
    assert.equal(await decide(db, "not-owned"), "replaced");
    await db.exec("UPDATE legacy_tree_members SET role='admin' WHERE tree_id='tree' AND user_id='other'");
    assert.equal((await db.query("SELECT active FROM connected_lives_placeholder_replacements")).rows[0].active, true);
    await db.exec("UPDATE legacy_tree_members SET role='member' WHERE tree_id='tree' AND user_id='actor'");
    assert.deepEqual((await db.query("SELECT active,attached,end_reason FROM connected_lives_placeholder_replacements")).rows[0],
      { active: false, attached: false, end_reason: "management_authority_lost" });
    await db.exec("INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','member','member','2026')");
    assert.equal((await db.query("SELECT created_by_user_id FROM family_placeholders WHERE id='not-owned'")).rows[0].created_by_user_id, "other");
  } finally { await db.close(); }
});

test("creator-managed associations survive ordinary role edits", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    assert.equal(await decide(db), "replaced");
    await db.exec(`UPDATE legacy_tree_members SET role='admin' WHERE tree_id='tree' AND user_id='other';
      UPDATE legacy_tree_members SET role='member' WHERE tree_id='tree' AND user_id='actor'`);
    assert.deepEqual((await db.query("SELECT active,attached FROM connected_lives_placeholder_replacements")).rows[0],
      { active: true, attached: true });
    assert.equal((await db.query("SELECT * FROM connected_lives_placeholder_associations('actor','actor-session','tree')")).rows.length, 1);
  } finally { await db.close(); }
});

test("creator may associate their own hidden life; unrelated tree members cannot", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec(`INSERT INTO honored_lives(id,family_placeholder_id,contributor_user_id,name,relationship,show_on_tree)
      VALUES ('hidden','not-owned','other','Theirs','Family Member',false);
      INSERT INTO connected_lives(id,owner_user_id,connected_user_id,display_name,relationship,status,created_at,updated_at)
      VALUES ('other-conn','other','member2','Member 2','Family','accepted','2026','2026')`);
    assert.equal(await decide(db, "target", "replaced", "other", "other-session", "other-conn"), "unavailable");
    assert.equal(await decide(db, "not-owned", "replaced", "other", "other-session", "other-conn"), "replaced");
    assert.equal((await db.query("SELECT show_on_tree FROM honored_lives WHERE id='hidden'")).rows[0].show_on_tree, false);
    assert.equal((await db.query("SELECT * FROM connected_lives_represented_placeholders('actor','actor-session','tree')")).rows.length, 0);
    assert.deepEqual((await db.query("SELECT * FROM connected_lives_represented_placeholders('other','other-session','tree')")).rows,
      [{ placeholder_id: "not-owned" }]);
  } finally { await db.close(); }
});

test("hiding a life revokes a noncreator owner's association without changing the life", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec(`INSERT INTO honored_lives(id,family_placeholder_id,contributor_user_id,name,relationship,show_on_tree)
      VALUES ('life','not-owned','other','Theirs','Family Member',true)`);
    assert.equal(await decide(db, "not-owned"), "replaced");
    await db.exec("UPDATE honored_lives SET show_on_tree=false WHERE id='life'");
    assert.deepEqual((await db.query("SELECT active,end_reason FROM connected_lives_placeholder_replacements")).rows[0],
      { active: false, end_reason: "placeholder_hidden" });
    assert.equal((await db.query("SELECT show_on_tree FROM honored_lives WHERE id='life'")).rows[0].show_on_tree, false);
    assert.equal((await db.query("SELECT * FROM connected_lives_represented_placeholders('actor','actor-session','tree')")).rows.length, 0);
  } finally { await db.close(); }
});

test("detach retains the association, while restore rejects an added member or second attached association", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    assert.equal(await decide(db), "replaced");
    await db.exec("UPDATE family_placeholders SET legacy_tree_id=NULL, former_tree_id='tree' WHERE id='target'");
    assert.deepEqual((await db.query("SELECT active,attached FROM connected_lives_placeholder_replacements")).rows[0],
      { active: true, attached: false });
    assert.equal((await db.query("SELECT * FROM connected_lives_represented_placeholders('other','other-session','tree')")).rows.length, 0);
    await db.exec("INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','member','member','2026')");
    await assert.rejects(db.exec("UPDATE family_placeholders SET legacy_tree_id='tree', former_tree_id=NULL WHERE id='target'"), /already represented/);
    assert.deepEqual((await db.query("SELECT legacy_tree_id,former_tree_id FROM family_placeholders WHERE id='target'")).rows[0],
      { legacy_tree_id: null, former_tree_id: "tree" });
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id='tree' AND user_id='member'");
    await db.exec("UPDATE family_placeholders SET legacy_tree_id='tree', former_tree_id=NULL WHERE id='target'");
    assert.equal((await db.query("SELECT attached FROM connected_lives_placeholder_replacements")).rows[0].attached, true);
    await assert.rejects(db.exec("INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','member','member','2026')"), /already represented/);

    await db.exec(`UPDATE family_placeholders SET legacy_tree_id=NULL, former_tree_id='tree' WHERE id='target';
      INSERT INTO connected_lives(id,owner_user_id,connected_user_id,display_name,relationship,status,created_at,updated_at)
        VALUES ('conn2','actor','member','Member','Family','accepted','2026','2026')`);
    assert.equal(await decide(db, "another", "replaced", "actor", "actor-session", "conn2"), "replaced");
    await assert.rejects(db.exec("UPDATE family_placeholders SET legacy_tree_id='tree', former_tree_id=NULL WHERE id='target'"), /already represented/);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements WHERE active AND attached")).rows[0].n, 1);
  } finally { await db.close(); }
});

test("decisions are final and creator confirmation requires a valid session", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    assert.equal((await db.query("SELECT replace_connected_lives_placeholder('actor','conn','target') AS ok")).rows[0].ok, false);
    assert.equal(await decide(db, "target", "keep_both", "actor", "other-session"), "unavailable");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_decisions")).rows[0].n, 0);
    assert.equal(await decide(db, "target", "keep_both"), "kept_both");
    const before = (await db.query("SELECT decision,created_at::text FROM connected_lives_placeholder_decisions")).rows[0];
    assert.equal(await decide(db, "target", "keep_both"), "kept_both");
    assert.equal(await decide(db), "unavailable");
    assert.deepEqual((await db.query("SELECT decision,created_at::text FROM connected_lives_placeholder_decisions")).rows[0], before);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements")).rows[0].n, 0);
    const stale = await db.transaction(async (tx) => {
      await tx.query("SELECT set_config('nsg.session_hash','actor-session',true)");
      return (await tx.query("SELECT replace_connected_lives_placeholder('actor','conn','target') AS ok")).rows[0].ok;
    });
    assert.equal(stale, false);
    await db.exec(`INSERT INTO connected_lives(id,owner_user_id,connected_user_id,display_name,relationship,status,created_at,updated_at)
      VALUES ('conn2','actor','member2','Member 2','Family','accepted','2026','2026'),
             ('conn3','actor','member2','Member 2','Family','accepted','2026','2026');
      INSERT INTO connected_lives_placeholder_decisions(actor_user_id,connection_id,decision)
      VALUES ('actor','conn2','keep_both')`);
    assert.equal(await decide(db, "another", "replaced", "actor", "actor-session", "conn2"), "unavailable");
    assert.equal(await decide(db, "another", "replaced", "actor", "actor-session", "conn3"), "replaced");
    assert.equal(await decide(db, "target", "keep_both", "actor", "actor-session", "conn3"), "unavailable");
    assert.equal((await db.query("SELECT decision FROM connected_lives_placeholder_decisions WHERE connection_id='conn2'")).rows[0].decision, "keep_both");
    assert.equal((await db.query("SELECT decision FROM connected_lives_placeholder_decisions WHERE connection_id='conn3'")).rows[0].decision, "replaced");
  } finally { await db.close(); }
});

test("identity-slot check conflicts return a status and roll back the decision", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec(`INSERT INTO connected_lives_tree_identity_slots(tree_id,user_id,member_present)
      VALUES ('tree','member',TRUE)`);
    assert.equal(await decide(db), "association_conflict");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_decisions")).rows[0].n, 0);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements")).rows[0].n, 0);
    assert.equal((await db.query("SELECT legacy_tree_id FROM family_placeholders WHERE id='target'")).rows[0].legacy_tree_id, "tree");
    await db.exec("DELETE FROM connected_lives_tree_identity_slots WHERE tree_id='tree' AND user_id='member'");
    assert.equal(await decide(db), "replaced");
  } finally { await db.close(); }
});

test("duplicates and existing account tree nodes are refused atomically", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec("INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','member','member','2026')");
    assert.equal(await decide(db), "member_already_in_tree");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_decisions")).rows[0].n, 0);
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id='tree' AND user_id='member'");
    assert.equal(await decide(db), "replaced");
    await assert.rejects(db.exec("INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','member','member','2026')"), /already represented/);
    await assert.rejects(db.exec("UPDATE legacy_tree_members SET user_id='member' WHERE tree_id='tree' AND user_id='other'"), /already represented/);
    await assert.rejects(db.exec("UPDATE legacy_trees SET owner_user_id='member' WHERE id='tree'"), /already represented/);
    await db.exec(`INSERT INTO connected_lives(id,owner_user_id,connected_user_id,display_name,relationship,status,created_at,updated_at)
      VALUES ('conn2','actor','member2','Member 2','Family','accepted','2026','2026'),
             ('conn3','actor','member','Member','Family','accepted','2026','2026')`);
    assert.equal(await decide(db, "target", "replaced", "actor", "actor-session", "conn2"), "association_conflict");
    assert.equal(await decide(db, "another", "replaced", "actor", "actor-session", "conn3"), "association_conflict");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_decisions")).rows[0].n, 1);
  } finally { await db.close(); }
});

test("identity slots enforce membership and restore conflicts independently of advisory prechecks", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    assert.equal(await decide(db), "replaced");
    await db.exec("ALTER TABLE legacy_tree_members DISABLE TRIGGER prevent_associated_tree_member_duplicate");
    await assert.rejects(db.exec("INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','member','member','2026')"), /violates check constraint/);
    await db.exec(`ALTER TABLE legacy_tree_members ENABLE TRIGGER prevent_associated_tree_member_duplicate;
      UPDATE family_placeholders SET legacy_tree_id=NULL, former_tree_id='tree' WHERE id='target';
      INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','member','member','2026');
      ALTER TABLE family_placeholders DISABLE TRIGGER guard_associated_placeholder_tree_move`);
    await assert.rejects(db.exec("UPDATE family_placeholders SET legacy_tree_id='tree',former_tree_id=NULL WHERE id='target'"), /violates check constraint/);
    assert.deepEqual((await db.query("SELECT active,attached FROM connected_lives_placeholder_replacements")).rows[0],
      { active: true, attached: false });
  } finally { await db.close(); }
});

test("migration backfills identity slots for existing tree members", { skip: !pglite }, async () => {
  const { PGlite } = createRequire(import.meta.url)(pglite);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "091_signup_email_verification.sql"), "utf8"));
    await db.exec(`
      INSERT INTO users(id,email,password_hash,first_name,last_name,display_name,display_style,membership,created_at,updated_at)
      VALUES ('actor','a@example.test','hash','A','A','Actor','full-name','free','2026','2026'),
        ('member','m@example.test','hash','M','M','Member','full-name','legacy-forever','2026','2026');
      INSERT INTO sessions VALUES ('actor-session','actor','2099-01-01','2026');
      INSERT INTO legacy_trees(id,owner_user_id,name,created_at,updated_at) VALUES ('tree','actor','Family','2026','2026');
      INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at)
        VALUES ('tree','actor','owner','2026'), ('tree','member','member','2026');
      INSERT INTO family_placeholders(id,legacy_tree_id,created_by_user_id,name,relationship,created_at,updated_at)
        VALUES ('target','tree','actor','Person','Family Member','2026','2026');
      INSERT INTO connected_lives(id,owner_user_id,connected_user_id,display_name,relationship,status,created_at,updated_at)
        VALUES ('conn','actor','member','Member','Family','accepted','2026','2026');
    `);
    await db.exec(migration);
    assert.equal(await decide(db), "member_already_in_tree");
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id='tree' AND user_id='member'");
    assert.equal(await decide(db), "replaced");
    await db.exec(migration);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements WHERE active")).rows[0].n, 1);
  } finally { await db.close(); }
});

test("injected association failure rolls back the decision", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec(`CREATE FUNCTION fail_association() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'injected'; END $$;
      CREATE TRIGGER fail_association BEFORE INSERT ON connected_lives_placeholder_replacements
      FOR EACH ROW EXECUTE FUNCTION fail_association();`);
    await assert.rejects(decide(db), /injected/);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_decisions")).rows[0].n, 0);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives_placeholder_replacements")).rows[0].n, 0);
    assert.equal((await db.query("SELECT legacy_tree_id FROM family_placeholders WHERE id='target'")).rows[0].legacy_tree_id, "tree");
  } finally { await db.close(); }
});

test("revocation, member departure, and ordinary placeholder deletion close associations", { skip: !pglite }, async () => {
  for (const operation of [
    "UPDATE connected_lives SET connected_user_id=NULL WHERE id='conn'",
    "DELETE FROM connected_lives WHERE id='conn'",
    "DELETE FROM legacy_tree_members WHERE tree_id='tree' AND user_id='actor'",
    "DELETE FROM family_placeholders WHERE id='target'",
  ]) {
    const db = await setup();
    try {
      assert.equal(await decide(db), "replaced");
      await db.exec(operation);
      const history = (await db.query("SELECT active,ended_at,end_reason FROM connected_lives_placeholder_replacements")).rows[0];
      assert.equal(history.active, false);
      assert.ok(history.ended_at && history.end_reason);
      assert.equal((await db.query("SELECT * FROM connected_lives_placeholder_associations('actor','actor-session','tree')")).rows.length, 0);
      await db.exec("INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','member','member','2026')");
    } finally { await db.close(); }
  }
});

test("temporary declined connection and inactive accounts suspend access without losing the association", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    assert.equal(await decide(db), "replaced");
    const identity = "SELECT * FROM connected_lives_placeholder_associations('actor','actor-session','tree')";
    const visible = "SELECT * FROM connected_lives_represented_placeholders('other','other-session','tree')";
    const assertAvailable = async (available) => {
      assert.equal((await db.query(identity)).rows.length, available ? 1 : 0);
      assert.equal((await db.query(visible)).rows.length, available ? 1 : 0);
      assert.deepEqual((await db.query("SELECT active,attached FROM connected_lives_placeholder_replacements")).rows[0],
        { active: true, attached: true });
    };
    await db.exec("UPDATE connected_lives SET status='declined' WHERE id='conn'");
    await assertAvailable(false);
    await assert.rejects(db.exec("INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','member','member','2026')"), /already represented/);
    await db.exec("UPDATE connected_lives SET status='pending', owner_user_id='member', connected_user_id='actor' WHERE id='conn'");
    await assertAvailable(false);
    await db.exec("UPDATE connected_lives SET status='accepted' WHERE id='conn'");
    await assertAvailable(true);
    await db.exec("UPDATE users SET account_status='inactive' WHERE id='member'");
    await assertAvailable(false);
    await db.exec("UPDATE users SET account_status='active' WHERE id='member'");
    await assertAvailable(true);
    await db.exec("UPDATE users SET account_status='inactive' WHERE id='actor'");
    await assertAvailable(false);
    await db.exec("UPDATE users SET account_status='active' WHERE id='actor'");
    await assertAvailable(true);
    assert.equal((await db.query("SELECT decision FROM connected_lives_placeholder_decisions")).rows[0].decision, "replaced");
  } finally { await db.close(); }
});

test("normal creator account deletion is not blocked by the association", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id='tree' AND user_id='other'");
    assert.equal(await decide(db), "replaced");
    await db.query("SELECT request_account_deletion('actor','actor-session','hash')");
    assert.equal((await db.query("SELECT account_status FROM users WHERE id='actor'")).rows[0].account_status, "inactive");
    assert.equal((await db.query("SELECT active FROM connected_lives_placeholder_replacements")).rows[0].active, false);
  } finally { await db.close(); }
});

test("normal target account deletion closes the association without deleting the placeholder", { skip: !pglite }, async () => {
  const db = await setup();
  try {
    assert.equal(await decide(db), "replaced");
    await db.query("SELECT request_account_deletion('member','member-session','hash')");
    assert.equal((await db.query("SELECT account_status FROM users WHERE id='member'")).rows[0].account_status, "inactive");
    assert.equal((await db.query("SELECT active FROM connected_lives_placeholder_replacements")).rows[0].active, false);
    assert.equal((await db.query("SELECT legacy_tree_id FROM family_placeholders WHERE id='target'")).rows[0].legacy_tree_id, "tree");
  } finally { await db.close(); }
});

test("old Preview signup claims are archived and no longer applied", { skip: !pglite || !preview }, async () => {
  const db = await setup(true);
  try {
    assert.equal((await db.query("SELECT transfer_family_claim('00000000-0000-0000-0000-000000000001') AS ok")).rows[0].ok, false);
    await db.exec(`
      INSERT INTO pending_signups(id,email,username,password_hash,details,token_hash,token_expires_at,selected_kind,selected_id)
        VALUES ('signup','new@example.test','new','hash','{}','signup-token','2099-01-01','placeholder','target');
      INSERT INTO connected_lives_invitations(id,inviter_user_id,invitee_email,invitee_email_normalized,token_hash,expires_at)
        VALUES ('invite','actor','new@example.test','new@example.test','invite-token','2099-01-01');
      INSERT INTO pending_signup_invitations(pending_signup_id,invitation_id,token_hash) VALUES ('signup','invite','invite-token');
      DELETE FROM pending_signups WHERE id='signup';
    `);
    const archived = (await db.query("SELECT * FROM connected_lives_legacy_signup_claim_archive WHERE pending_signup_id='signup'")).rows[0];
    assert.equal(archived.selected_id, "target");
    assert.equal(archived.invitation_binding.invitation_id, "invite");
    assert.equal((await db.query("SELECT status FROM connected_lives_invitations WHERE id='invite'")).rows[0].status, "pending");
    await db.exec(`INSERT INTO pending_signups(id,email,username,password_hash,details,token_hash,token_expires_at,selected_kind,selected_id)
      VALUES ('signup2','new2@example.test','new2','hash',
        '{"firstName":"New","lastName":"User","displayName":"New User","displayStyle":"full-name","discoverability":"searchable","featured":false,"preferredLanguage":"en","treeName":"Family"}',
        'signup-token-2','2099-01-01','placeholder','target')`);
    const activated = (await db.query("SELECT * FROM activate_pending_signup_claim('signup-token-2','hash','new-tree')")).rows[0];
    assert.equal(activated.user_id, "signup2");
    assert.equal(activated.claim_unavailable, true);
    assert.equal(activated.claim_id, null);
    assert.equal((await db.query("SELECT membership FROM users WHERE id='signup2'")).rows[0].membership, "free");
    assert.equal((await db.query("SELECT selected_id FROM connected_lives_legacy_signup_claim_archive WHERE pending_signup_id='signup2'")).rows[0].selected_id, "target");
  } finally { await db.close(); }
});
