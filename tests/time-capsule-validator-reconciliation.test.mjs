import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const packagePath = process.env.CANNOT_OPEN_TEST_PGLITE;
if (!packagePath) throw new Error("CANNOT_OPEN_TEST_PGLITE must point to an existing PGlite installation.");
const { PGlite } = createRequire(import.meta.url)(packagePath);
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");
const migration = read("db", "migrations", "088_time_capsule_validator_reconciliation.sql");
const canonical = read("db", "migrations", "033_time_capsule_recipients.sql").match(
  /CREATE OR REPLACE FUNCTION validate_cannot_open_until_assignment\(\)[\s\S]*?\n\$\$;/,
)[0];
const old = canonical.replace("  IF NEW.recipient_kind IS NOT NULL", `  IF TG_OP = 'UPDATE' AND OLD.connection_id IS NOT NULL AND NEW.connection_id IS NULL
      AND OLD.sender_display_name IS NOT NULL
      AND NEW.sender_display_name IS NOT DISTINCT FROM OLD.sender_display_name
      AND NEW.recipient_user_id = owner_id AND NEW.intended_user_id = owner_id
      AND NEW.recipient_kind = 'current'
      AND ROW(NEW.recipient_user_id, NEW.recipient_kind, NEW.intended_user_id,
              NEW.future_recipient_id, NEW.placeholder_recipient_id)
        IS NOT DISTINCT FROM ROW(OLD.recipient_user_id, OLD.recipient_kind, OLD.intended_user_id,
              OLD.future_recipient_id, OLD.placeholder_recipient_id) THEN
    RETURN NEW;
  END IF;
  IF NEW.recipient_kind IS NOT NULL`);
const marker = "088_time_capsule_validator_reconciliation";
const catalog = `SELECT md5(replace(prosrc, chr(13) || chr(10), chr(10))) AS hash, proacl::text AS acl
  FROM pg_proc WHERE oid = 'public.validate_cannot_open_until_assignment()'::regprocedure`;
const users = `
  INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
  SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
  FROM unnest(ARRAY['owner', 'recipient', 'other']) id;
  INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
  VALUES ('connection', 'owner', 'recipient', 'Recipient', 'Family', 'accepted', '2026', '2026');
`;

function capsuleModule(db, enabled) {
  const sql = (strings, ...values) => {
    const params = [];
    const query = strings.reduce((result, part, index) => {
      if (!index) return part;
      const value = values[index - 1];
      if (value && typeof value === "object" && "raw" in value) return result + value.raw + part;
      params.push(value);
      return result + `$${params.length}` + part;
    }, "");
    return db.query(query, params).then((result) => result.rows);
  };
  sql.unsafe = (raw) => ({ raw });
  sql.transaction = (queries) => Promise.all(queries);
  const exports = {};
  const code = ts.transpileModule(read("lib", "cannot-open-until.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, {
    exports, process: { env: { ACCOUNT_REMOVAL_RETENTION_ENABLED: enabled ? "true" : "false", CANNOT_OPEN_UNTIL_ENABLED: "true" } },
    require(name) {
      if (name === "server-only") return {};
      if (name === "@/lib/db") return { getSql: () => sql };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return exports;
}

for (const baseline of ["old", "canonical"]) test(`${baseline} validator: legacy mapping, approval and retained deliveries`, async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db", "schema.sql"));
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version = $1", [marker])).rows[0].n, 1);
    await db.exec(`DELETE FROM schema_migrations WHERE version = '${marker}';
      ALTER TABLE cannot_open_until_settings ADD COLUMN sender_display_name TEXT; ${users}`);
    if (baseline === "old") await db.exec(old);
    assert.equal((await db.query(catalog)).rows[0].hash,
      baseline === "old" ? "bc038654ae6ee96545a99d746940c773" : "286495df303cc7cc9bdd541a507f3430");
    await db.exec(`
      INSERT INTO future_moment_makers (id, owner_user_id, name, relationship, status, created_at, updated_at)
      VALUES ('future', 'owner', 'Future', 'Family', 'claimed', '2026', '2026');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('placeholder', 'tree', 'owner', 'Placeholder', 'Family', '2026', '2026');
      INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
      VALUES ('legacy', 'owner', 'cannot-open-until', 'Legacy', 'private', '2026', '2026'),
        ('current', 'owner', 'cannot-open-until', 'Current', 'private', '2026', '2026'),
        ('future-moment', 'owner', 'cannot-open-until', 'Future', 'private', '2026', '2026'),
        ('placeholder-moment', 'owner', 'cannot-open-until', 'Placeholder', 'private', '2026', '2026');
      ALTER TABLE cannot_open_until_settings DISABLE TRIGGER cannot_open_until_validate_assignment;
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('legacy', 'active', 'recipient', 'connection', '2099-01-01', 'UTC', '2099-01-01', clock_timestamp());
      ALTER TABLE cannot_open_until_settings ENABLE TRIGGER cannot_open_until_validate_assignment;
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, recipient_user_id, intended_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('current', 'active', 'current', 'recipient', 'recipient', 'connection',
        '2000-01-01', 'UTC', '2000-01-01', clock_timestamp());
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, future_recipient_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('future-moment', 'active', 'future', 'future', '2000-01-01', 'UTC', '2000-01-01', clock_timestamp());
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, placeholder_recipient_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('placeholder-moment', 'active', 'placeholder', 'placeholder', '2000-01-01', 'UTC', '2000-01-01', clock_timestamp());
    `);
    await assert.rejects(db.exec("UPDATE cannot_open_until_settings SET recipient_user_id = 'recipient' WHERE moment_id = 'future-moment'"),
      /approved intended recipient/);
    await db.exec(`
      INSERT INTO cannot_open_until_claims (id, moment_id, recipient_kind, recipient_id, token_hash, claimant_user_id, status, expires_at)
      VALUES ('claim', 'future-moment', 'future', 'future', 'hash', 'recipient', 'approved', '2099-01-01'),
        ('claim-placeholder', 'placeholder-moment', 'placeholder', 'placeholder', 'hash-placeholder', 'recipient', 'approved', '2099-01-01');
      UPDATE cannot_open_until_settings SET recipient_user_id = 'recipient'
        WHERE moment_id IN ('future-moment', 'placeholder-moment');
    `);
    await db.exec(migration);
    await db.exec(migration);
    assert.deepEqual((await db.query(catalog)).rows[0], { hash: "286495df303cc7cc9bdd541a507f3430", acl: null });
    assert.deepEqual((await db.query("SELECT recipient_kind, intended_user_id, recipient_user_id FROM cannot_open_until_settings WHERE moment_id = 'legacy'")).rows[0],
      { recipient_kind: "current", intended_user_id: "recipient", recipient_user_id: "recipient" });
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version = $1", [marker])).rows[0].n, 1);
    await assert.rejects(db.exec("UPDATE cannot_open_until_settings SET recipient_user_id = 'other' WHERE moment_id = 'current'"),
      /approved intended recipient/);
    await assert.rejects(db.exec("UPDATE cannot_open_until_settings SET intended_user_id = 'other', recipient_user_id = 'other' WHERE moment_id = 'current'"),
      /cannot be changed/);
    await db.exec(`
      UPDATE users SET account_status = 'inactive' WHERE id = 'owner';
      INSERT INTO account_deletion_requests (id, user_id, requested_at)
      VALUES ('12345678-aaaa-4bbb-8ccc-dddddddddddd', 'owner', clock_timestamp());
    `);
    assert.equal((await db.query("SELECT preserve_account_deletion_deliveries($1) AS n",
      ["12345678-aaaa-4bbb-8ccc-dddddddddddd"])).rows[0].n, 3);
    assert.deepEqual((await db.query("SELECT id, user_id FROM moments WHERE id IN ('current', 'future-moment', 'placeholder-moment') ORDER BY id")).rows,
      [{ id: "current", user_id: null }, { id: "future-moment", user_id: null }, { id: "placeholder-moment", user_id: null }]);
    assert.deepEqual((await db.query("SELECT recipient_user_id, future_recipient_id, connection_id FROM cannot_open_until_settings WHERE moment_id = 'future-moment'")).rows[0],
      { recipient_user_id: null, future_recipient_id: null, connection_id: null });
    await db.exec(migration);
    for (const id of ["current", "future-moment", "placeholder-moment"]) {
      assert.equal(await capsuleModule(db, false).getAccessibleTimeCapsule("recipient", id), null);
      const retained = await capsuleModule(db, true).getAccessibleTimeCapsule("recipient", id);
      assert.equal(retained.authorName, "owner");
      assert.equal(retained.isAuthor, false);
      assert.equal(await capsuleModule(db, true).getAccessibleTimeCapsule("other", id), null);
    }
    await assert.rejects(db.exec("UPDATE moments SET user_id = 'recipient' WHERE id = 'current'"));
  } finally {
    await db.close();
  }
});

test("released and self-owned legacy assignments abort without changing rights or marker", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db", "schema.sql"));
    await db.exec(`DELETE FROM schema_migrations WHERE version = '${marker}';
      ALTER TABLE cannot_open_until_settings ADD COLUMN sender_display_name TEXT; ${users}
      INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
      VALUES ('legacy', 'owner', 'cannot-open-until', 'Legacy', 'private', '2026', '2026');
      ALTER TABLE cannot_open_until_settings DISABLE TRIGGER cannot_open_until_validate_assignment;
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('legacy', 'active', 'recipient', 'connection', '2000-01-01', 'UTC', '2000-01-01', clock_timestamp());
      ALTER TABLE cannot_open_until_settings ENABLE TRIGGER cannot_open_until_validate_assignment;
    `);
    await assert.rejects(db.exec(migration), /Released or ambiguous legacy/);
    await db.exec("ROLLBACK");
    assert.deepEqual((await db.query("SELECT recipient_kind, recipient_user_id FROM cannot_open_until_settings WHERE moment_id = 'legacy'")).rows[0],
      { recipient_kind: null, recipient_user_id: "recipient" });
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version = $1", [marker])).rows[0].n, 0);
    await db.exec(old);
    await db.exec(`
      DELETE FROM cannot_open_until_settings WHERE moment_id = 'legacy';
      ALTER TABLE cannot_open_until_settings DISABLE TRIGGER cannot_open_until_validate_assignment;
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, intended_user_id, recipient_user_id, connection_id, sender_display_name, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('legacy', 'active', 'current', 'owner', 'owner', 'connection', 'Sender',
        '2000-01-01', 'UTC', '2000-01-01', clock_timestamp());
      ALTER TABLE cannot_open_until_settings ENABLE TRIGGER cannot_open_until_validate_assignment;
      UPDATE cannot_open_until_settings SET connection_id = NULL WHERE moment_id = 'legacy';
    `);
    await assert.rejects(db.exec(migration), /Incompatible capsule assignments/);
    await db.exec("ROLLBACK");
    assert.deepEqual((await db.query("SELECT recipient_kind, intended_user_id, recipient_user_id FROM cannot_open_until_settings WHERE moment_id = 'legacy'")).rows[0],
      { recipient_kind: "current", intended_user_id: "owner", recipient_user_id: "owner" });
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version = $1", [marker])).rows[0].n, 0);
  } finally {
    await db.close();
  }
});

test("validator, trigger and retention guards fail closed and a later error rolls back the legacy mapping", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db", "schema.sql"));
    await db.exec(`DELETE FROM schema_migrations WHERE version = '${marker}';
      ALTER TABLE cannot_open_until_settings ADD COLUMN sender_display_name TEXT; ${users}
      INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
      VALUES ('legacy', 'owner', 'cannot-open-until', 'Legacy', 'private', '2026', '2026');
      ALTER TABLE cannot_open_until_settings DISABLE TRIGGER cannot_open_until_validate_assignment;
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('legacy', 'active', 'recipient', 'connection', '2099-01-01', 'UTC', '2099-01-01', clock_timestamp());
      ALTER TABLE cannot_open_until_settings ENABLE TRIGGER cannot_open_until_validate_assignment;
    `);
    await db.exec(old);
    await db.exec("DELETE FROM schema_migrations WHERE version = '068_account_deletion_recipient_retention'");
    await assert.rejects(db.exec(migration), /safeguards from 068 are required/);
    await db.exec("ROLLBACK");
    await db.exec("INSERT INTO schema_migrations (version) VALUES ('068_account_deletion_recipient_retention')");
    await assert.rejects(db.exec(migration.replace("COMMIT;", "SELECT 1 / 0; COMMIT;")), /division by zero/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query(catalog)).rows[0].hash, "bc038654ae6ee96545a99d746940c773");
    assert.deepEqual((await db.query("SELECT recipient_kind, intended_user_id, recipient_user_id FROM cannot_open_until_settings WHERE moment_id = 'legacy'")).rows[0],
      { recipient_kind: null, intended_user_id: null, recipient_user_id: "recipient" });
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version = $1", [marker])).rows[0].n, 0);

    await db.exec("ALTER TABLE cannot_open_until_settings DISABLE TRIGGER cannot_open_until_recipient_at_commit");
    await assert.rejects(db.exec(migration), /assignment triggers/);
    await db.exec("ROLLBACK");
    await db.exec("ALTER TABLE cannot_open_until_settings ENABLE TRIGGER cannot_open_until_recipient_at_commit");
    await db.exec("ALTER TABLE retained_moment_deliveries DISABLE TRIGGER retained_moment_delivery_immutable");
    await assert.rejects(db.exec(migration), /retained delivery safeguards/);
    await db.exec("ROLLBACK");
    await db.exec("ALTER TABLE retained_moment_deliveries ENABLE TRIGGER retained_moment_delivery_immutable");

    await db.exec("INSERT INTO schema_migrations (version) VALUES ('088_time_capsule_validator_reconciliation')");
    await db.exec("CREATE OR REPLACE FUNCTION validate_cannot_open_until_assignment() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RETURN NEW; END;'");
    await assert.rejects(db.exec(migration), /validator does not match/);
    await db.exec("ROLLBACK");
    await db.exec(old);
    await db.exec("REVOKE EXECUTE ON FUNCTION validate_cannot_open_until_assignment() FROM PUBLIC");
    const before = (await db.query(catalog)).rows[0];
    await assert.rejects(db.exec(migration), /validator does not match/);
    await db.exec("ROLLBACK");
    assert.deepEqual((await db.query(catalog)).rows[0], before);
    assert.equal((await db.query("SELECT recipient_kind FROM cannot_open_until_settings WHERE moment_id = 'legacy'")).rows[0].recipient_kind, null);
  } finally {
    await db.close();
  }
});

test("mismatched retained recipient is not silently reconciled", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db", "schema.sql"));
    await db.exec(`DELETE FROM schema_migrations WHERE version = '${marker}'; ${users}
      BEGIN;
      INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
      VALUES ('retained', NULL, 'cannot-open-until', 'Retained', 'private', '2026', '2026');
      INSERT INTO retained_moment_deliveries (moment_id, recipient_user_id, sender_display_name)
      VALUES ('retained', 'other', 'Owner');
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, intended_user_id, recipient_user_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('retained', 'active', 'current', 'recipient', 'recipient', '2000-01-01', 'UTC', '2000-01-01', clock_timestamp());
      COMMIT;
    `);
    await assert.rejects(db.exec(migration), /Incompatible capsule assignments or retained deliveries/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query("SELECT recipient_user_id FROM retained_moment_deliveries WHERE moment_id = 'retained'")).rows[0].recipient_user_id, "other");
  } finally {
    await db.close();
  }
});
