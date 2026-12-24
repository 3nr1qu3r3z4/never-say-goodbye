import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildPreviewReconciliationBundle, buildPreviewSchemaRepair } from "../scripts/build-preview-schema-repair.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const options = {
  skip: process.env.ADMIN_TEST_PGLITE ? false : "Set ADMIN_TEST_PGLITE to an installed PGlite package path.",
};
const observedHashes = [
  "d853bff216a774da45f7b658e8cf64ff",
  "e5ab919decf17dc1bf55373f12a86b05",
  "ef2f01500d47893d64c8c658dbe87611",
  "b691a727456576d400ca1a770355e497",
];
const signatures = [
  "public.confirm_account_email_change(text,text)",
  "public.deliver_personal_moment(text,text,text,text)",
  "public.personal_moment_recipient_has_access(text,text)",
  "public.invalidate_cannot_open_until_assignments()",
];

test("Preview repair CLI selects the complete bundle explicitly", () => {
  const script = path.join(root, "scripts", "build-preview-schema-repair.mjs");
  const complete = spawnSync(process.execPath, [script, "--complete"], { encoding: "utf8" });
  assert.equal(complete.status, 0, complete.stderr);
  assert.equal(complete.stdout, buildPreviewReconciliationBundle());
  const invalid = spawnSync(process.execPath, [script, "--unexpected"], { encoding: "utf8" });
  assert.notEqual(invalid.status, 0);
  assert.equal(invalid.stdout, "");
});

async function createPreviewFixture() {
  const { PGlite } = createRequire(import.meta.url)(process.env.ADMIN_TEST_PGLITE);
  const db = new PGlite();
  const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8").replace(/\r\n/g, "\n");
  const marker = "\nBEGIN;\n\nCREATE TABLE IF NOT EXISTS cannot_open_until_inactivity";
  const split = schema.indexOf(marker);
  assert.notEqual(split, -1);
  await db.exec(schema.slice(0, split));
  await db.exec(`
    DROP TABLE admin_account_restrictions, admin_account_actions, admin_account_warnings,
      membership_allowances, membership_history;
    DROP FUNCTION remove_connected_life(TEXT, TEXT);
    ALTER TABLE personal_moment_recipients DROP COLUMN relationship_id,
      DROP COLUMN preserved_after_connection_removal;
    ALTER TABLE family_relationship_milestones
      DROP CONSTRAINT family_relationship_milestones_connection_id_fkey,
      ALTER COLUMN connection_id SET NOT NULL,
      ADD CONSTRAINT family_relationship_milestones_connection_id_fkey
        FOREIGN KEY (connection_id) REFERENCES connected_lives(id) ON DELETE CASCADE;
    ALTER TABLE notifications DROP CONSTRAINT notifications_type_check;
    ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (
      type IN ('connected_lives_request', 'connected_lives_accepted', 'connected_lives_declined',
        'legacy_tree_request', 'private_moment_access_request', 'future_moment_maker_invitation',
        'family_placeholder_request', 'cannot_open_until_received', 'family_shout_out',
        'family_update', 'shared_moment', 'personal_moment_received')
    );
    DELETE FROM schema_migrations WHERE version IN ('055_remove_connected_life', '056_family_calendar_feed_activity');
    CREATE TABLE account_email_change_requests (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      old_email TEXT NOT NULL, password_hash TEXT NOT NULL, new_email TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE, expires_at TIMESTAMPTZ NOT NULL
    );
  `);
  await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "078_signup_email_verification.sql"), "utf8"));
  await db.exec(`
    INSERT INTO users (id, email, password_hash, first_name, last_name, display_name,
      display_style, membership, created_at, updated_at)
    VALUES ('sender', 'sender@example.test', 'hash', 'Sender', 'Test', 'Sender', 'full-name',
      'legacy-forever', '2026', '2026'),
      ('recipient', 'recipient@example.test', 'hash', 'Recipient', 'Test', 'Recipient', 'full-name',
      'free', '2026', '2026');
    INSERT INTO lifetime_memberships (current_owner_user_id) VALUES ('sender');
    INSERT INTO beta_access_reviews (user_id, status) VALUES ('sender', 'grandfathered');
    INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name,
      relationship, status, created_at, updated_at)
    VALUES ('connection', 'sender', 'recipient', 'Recipient', 'Family', 'accepted', '2026', '2026');
    INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
    VALUES ('personal', 'sender', 'personal', 'Personal', 'private', '2026', '2026');
    INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind)
    VALUES ('personal', 'recipient', 'connection');
    INSERT INTO pending_signups
      (id, email, username, password_hash, details, token_hash, token_expires_at, expires_at)
    VALUES ('pending', 'pending@example.test', 'pending', 'hash',
      '{"firstName":"Pending","lastName":"Test","displayName":"Pending","displayStyle":"full-name","discoverability":"private","featured":false,"preferredLanguage":"en","treeName":"Family"}',
      'token', '2099-01-01', '2099-01-01');
    INSERT INTO signup_verification_limits (key_hash, attempt_count) VALUES ('email-hash', 2);
    SET nsg.preview_schema_repair = 'on';
    SET neon.project_id = 'shy-brook-35803031';
    SET neon.branch_id = 'br-dry-term-be0pijp7';
  `);
  return db;
}

async function repairForFixture(db, migration = buildPreviewSchemaRepair()) {
  assert.equal(createHash("sha256").update(buildPreviewSchemaRepair()).digest("hex"),
    "99b0283d02e618a73d5fd9099d3900adb26fa925fbd38acd4e32e0478c240df9",
    "Generated repair must match the previously reviewed 081");
  let sql = migration.replaceAll("current_database() <> 'neondb'", "current_database() <> 'postgres'");
  for (let i = 0; i < signatures.length; i++) {
    const result = await db.query("SELECT md5(prosrc) AS hash FROM pg_proc WHERE oid = to_regprocedure($1)", [signatures[i]]);
    assert.equal(result.rows.length, 1);
    sql = sql.replace(observedHashes[i], result.rows[0].hash);
  }
  return sql;
}

async function assertMainSchemaCompatibility(db) {
  const { PGlite } = createRequire(import.meta.url)(process.env.ADMIN_TEST_PGLITE);
  const reference = new PGlite();
  try {
    const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8").replace(/\r\n/g, "\n");
    await reference.exec(schema);
    const columns = `SELECT table_name, column_name, data_type, udt_name, is_nullable, column_default, is_identity
      FROM information_schema.columns WHERE table_schema = 'public' ORDER BY table_name, column_name`;
    const expectedColumns = (await reference.query(columns)).rows;
    const actualColumns = (await db.query(columns)).rows;
    const actualByName = new Map(actualColumns.map((column) => [`${column.table_name}.${column.column_name}`, column]));
    for (const column of expectedColumns) {
      assert.deepEqual(actualByName.get(`${column.table_name}.${column.column_name}`), column);
    }

    const functions = `SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS arguments,
      pg_get_functiondef(p.oid) AS definition FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
      AND p.proname <> 'confirm_account_email_change' ORDER BY p.proname, arguments`;
    const expectedFunctions = (await reference.query(functions)).rows;
    const actualFunctions = (await db.query(functions)).rows;
    const actualBySignature = new Map(actualFunctions.map((fn) => [`${fn.proname}(${fn.arguments})`, fn.definition]));
    for (const fn of expectedFunctions) {
      assert.equal(actualBySignature.get(`${fn.proname}(${fn.arguments})`), fn.definition, fn.proname);
    }

    const objects = [
      `SELECT c.relname AS table_name, x.conname AS name, pg_get_constraintdef(x.oid) AS definition
        FROM pg_constraint x JOIN pg_class c ON c.oid = x.conrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r' AND x.contype <> 'n'`,
      `SELECT t.relname AS table_name, i.relname AS name, pg_get_indexdef(i.oid) AS definition
        FROM pg_index x JOIN pg_class t ON t.oid = x.indrelid
        JOIN pg_class i ON i.oid = x.indexrelid JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = 'public'`,
      `SELECT c.relname AS table_name, t.tgname AS name, pg_get_triggerdef(t.oid) AS definition
        FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND NOT t.tgisinternal`,
    ];
    for (const query of objects) {
      const expected = (await reference.query(query)).rows;
      const actual = (await db.query(query)).rows;
      const actualByName = new Map(actual.map((item) => [`${item.table_name}.${item.name}`, item.definition]));
      for (const item of expected) {
        assert.equal(actualByName.get(`${item.table_name}.${item.name}`), item.definition, `${item.table_name}.${item.name}`);
      }
    }
  } finally {
    await reference.close();
  }
}

test("complete Preview bundle rolls back every migration on failure and commits the full chain together", options, async () => {
  const db = await createPreviewFixture();
  try {
    const sql = await repairForFixture(db, buildPreviewReconciliationBundle());
    const failingSql = sql.replace(
      "INSERT INTO public.schema_migrations (version) VALUES ('088_time_capsule_validator_reconciliation')",
      "SELECT 1 / 0;\nINSERT INTO public.schema_migrations (version) VALUES ('088_time_capsule_validator_reconciliation')",
    );
    assert.notEqual(failingSql, sql);
    await assert.rejects(db.exec(failingSql), /division by zero/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query("SELECT to_regclass('public.admin_account_restrictions') AS name")).rows[0].name, null);
    assert.equal((await db.query("SELECT membership FROM users WHERE id = 'recipient'")).rows[0].membership, "free");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version LIKE '08%'")).rows[0].n, 0);

    await db.exec("INSERT INTO schema_migrations (version) VALUES ('086_unexpected')");
    await assert.rejects(db.exec(sql), /Unexpected reconciliation migration marker/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query("SELECT to_regclass('public.admin_account_restrictions') AS name")).rows[0].name, null);
    await db.exec("DELETE FROM schema_migrations WHERE version = '086_unexpected'");

    await db.exec(sql);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version LIKE '08%'")).rows[0].n, 9);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM users WHERE membership <> 'legacy-forever' OR NOT theme_access_grandfathered")).rows[0].n, 0);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM lifetime_memberships")).rows[0].n, 2);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version LIKE '079\\_%' ESCAPE '\\'")).rows[0].n, 0);
  } finally {
    await db.close();
  }
});

test("atomic Preview repair preserves signup data and recipient delivery safeguards", options, async () => {
  const db = await createPreviewFixture();
  try {
    const sql = await repairForFixture(db);
    const users = (await db.query("SELECT * FROM users ORDER BY id")).rows;
    const lifetime = (await db.query("SELECT * FROM lifetime_memberships")).rows;
    const signupFunction = (await db.query("SELECT pg_get_functiondef('confirm_account_email_change(text,text)'::regprocedure) AS definition")).rows[0].definition;
    await db.exec(sql);
    assert.deepEqual((await db.query("SELECT * FROM users ORDER BY id")).rows, users);
    assert.deepEqual((await db.query("SELECT * FROM lifetime_memberships")).rows, lifetime);
    assert.deepEqual((await db.query("SELECT id, token_hash FROM pending_signups")).rows, [{ id: "pending", token_hash: "token" }]);
    assert.deepEqual((await db.query("SELECT key_hash, attempt_count FROM signup_verification_limits")).rows, [{ key_hash: "email-hash", attempt_count: 2 }]);
    assert.equal((await db.query("SELECT pg_get_functiondef('confirm_account_email_change(text,text)'::regprocedure) AS definition")).rows[0].definition, signupFunction);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM schema_migrations WHERE version = '081_preview_schema_reconciliation'")).rows[0].n, 1);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM schema_migrations WHERE version LIKE '079\\_%' ESCAPE '\\'")).rows[0].n, 0);
    for (const name of [
      "082_verified_signup_forever.sql",
      "083_account_deletion_honored_guard.sql",
      "084_legacy_personal_deliveries.sql",
      "085_honored_life_explicit_grants.sql",
      "086_family_tree_ownership_transfers.sql",
      "087_personal_moment_access_reconciliation.sql",
      "088_time_capsule_validator_reconciliation.sql",
    ]) {
      await db.exec(fs.readFileSync(path.join(root, "db", "migrations", name), "utf8").replace(/\r\n/g, "\n"));
    }
    await assertMainSchemaCompatibility(db);
    assert.deepEqual((await db.query("SELECT membership, theme_access_grandfathered FROM users ORDER BY id")).rows,
      [{ membership: "legacy-forever", theme_access_grandfathered: true },
        { membership: "legacy-forever", theme_access_grandfathered: true }]);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM lifetime_memberships")).rows[0].n, 2);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM beta_access_reviews WHERE status = 'grandfathered'")).rows[0].n, 2);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM activate_pending_signup('token', 'hash', 'pending-tree')")).rows[0].n, 1);
    assert.deepEqual((await db.query("SELECT membership, email_verified_at IS NOT NULL AS verified FROM users WHERE id = 'pending'")).rows[0],
      { membership: "legacy-forever", verified: true });
    assert.equal((await db.query("SELECT count(*)::int AS n FROM lifetime_memberships WHERE current_owner_user_id = 'pending'")).rows[0].n, 1);

    await db.exec(`
      INSERT INTO notifications (id, recipient_user_id, type, related_entity_type, related_entity_id, message, created_at, updated_at)
      VALUES ('calendar', 'recipient', 'family_calendar_event', 'event', 'event', '', '2026', '2026');
      INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
      VALUES ('capsule', 'recipient', 'cannot-open-until', 'Capsule', 'private', '2026', '2026');
      INSERT INTO cannot_open_until_inactivity
        (moment_id, owner_user_id, duration_days, activated_at, last_login_evaluated_at, deadline_at)
      VALUES ('capsule', 'recipient', 30, clock_timestamp(), clock_timestamp(), clock_timestamp() + interval '30 days');
      UPDATE moments SET archived_at = clock_timestamp() WHERE id = 'capsule';
    `);
    assert.equal((await db.query("SELECT paused_at IS NOT NULL AS paused FROM cannot_open_until_inactivity WHERE moment_id = 'capsule'")).rows[0].paused, true);
    await db.exec("UPDATE moments SET archived_at = NULL WHERE id = 'capsule'");
    assert.equal((await db.query("SELECT paused_at IS NULL AS resumed FROM cannot_open_until_inactivity WHERE moment_id = 'capsule'")).rows[0].resumed, true);

    await db.exec(`
      INSERT INTO account_email_change_requests VALUES
        ('recipient', 'recipient@example.test', 'hash', 'changed@example.test', 'email-token', '2099-01-01');
      INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
      VALUES ('sender-session', 'sender', '2099-01-01', '2026');
    `);
    assert.equal((await db.query("SELECT confirm_account_email_change('recipient', 'email-token') AS changed")).rows[0].changed, true);
    assert.equal((await db.query("SELECT email_verified_at IS NOT NULL AS verified FROM users WHERE id = 'recipient'")).rows[0].verified, true);
    const checkout = (await db.query("SELECT begin_account_checkout('sender') AS id")).rows[0].id;
    await db.query("SELECT request_account_deletion('sender', 'sender-session', 'hash')");
    await assert.rejects(db.query("SELECT assert_account_checkout('sender', $1)", [checkout]), /checkout is unavailable/);
    await assert.rejects(db.exec("UPDATE users SET display_name = 'Changed' WHERE id = 'sender'"), /deletion blocks account changes/);
    await assert.rejects(db.exec("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('new', 'sender', '2099-01-01', '2026')"), /Account is unavailable/);
    assert.deepEqual((await db.query("SELECT moment_id, recipient_user_id, sender_display_name FROM retained_moment_deliveries")).rows,
      [{ moment_id: "personal", recipient_user_id: "recipient", sender_display_name: "Sender" }]);
    assert.equal((await db.query("SELECT user_id FROM moments WHERE id = 'personal'")).rows[0].user_id, null);
    await assert.rejects(db.exec(sql), /do not replay this repair/);
    await db.exec("ROLLBACK");
  } finally {
    await db.close();
  }
});

test("Preview repair fails closed on identity and unexpected partial migration state", options, async () => {
  const db = await createPreviewFixture();
  try {
    await assert.rejects(db.exec(buildPreviewSchemaRepair()), /approved Neon database/);
    await db.exec("ROLLBACK");
    const sql = await repairForFixture(db);
    await db.exec("SET neon.branch_id = 'wrong-branch'");
    await assert.rejects(db.exec(sql), /approved Neon database/);
    await db.exec("ROLLBACK");
    await db.exec("SET neon.branch_id = 'br-dry-term-be0pijp7'");
    const failingSql = sql.replace(
      "INSERT INTO schema_migrations (version) VALUES ('081_preview_schema_reconciliation');",
      "SELECT 1 / 0;\nINSERT INTO schema_migrations (version) VALUES ('081_preview_schema_reconciliation');",
    );
    assert.notEqual(failingSql, sql);
    await assert.rejects(db.exec(failingSql), /division by zero/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query("SELECT to_regclass('public.admin_account_restrictions') AS name")).rows[0].name, null);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM pending_signups")).rows[0].n, 1);

    await db.exec("CREATE FUNCTION account_deletion_owns_moment(TEXT, TEXT) RETURNS BOOLEAN LANGUAGE sql AS 'SELECT TRUE'");
    await assert.rejects(db.exec(sql), /Unexpected existing function/);
    await db.exec("ROLLBACK");
    await db.exec("DROP FUNCTION account_deletion_owns_moment(TEXT, TEXT)");
    await db.exec("INSERT INTO schema_migrations (version) VALUES ('079_admin_users_and_forever_reconciliation')");
    await assert.rejects(db.exec(sql), /migration state changed/);
    await db.exec("ROLLBACK");
    await db.exec("DELETE FROM schema_migrations WHERE version = '079_admin_users_and_forever_reconciliation'");
    await db.exec("CREATE TABLE account_deletion_requests (id TEXT PRIMARY KEY)");
    await assert.rejects(db.exec(sql), /Unexpected existing table/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query("SELECT to_regclass('public.admin_account_restrictions') AS name")).rows[0].name, null);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM users")).rows[0].n, 2);
  } finally {
    await db.close();
  }
});
