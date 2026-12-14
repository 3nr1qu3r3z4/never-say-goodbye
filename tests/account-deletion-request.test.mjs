import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const packagePath = process.env.ENTITLEMENTS_TEST_PGLITE;
if (!packagePath) throw new Error("ENTITLEMENTS_TEST_PGLITE must point to an existing local PGlite installation.");
const { PGlite } = createRequire(import.meta.url)(packagePath);

for (const mode of ["bootstrap", "migration"]) test(`deletion request revokes access atomically after ${mode}`, async () => {
  const db = new PGlite();
  try {
    const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8").replace(/\r\n/g, "\n");
    const marker = "\nBEGIN;\n\nALTER TABLE account_deletion_requests\n  ADD COLUMN state";
    const split = schema.lastIndexOf(marker);
    assert.notEqual(split, -1);
    const end = schema.indexOf("\nBEGIN;\n\nALTER TABLE account_deletion_requests ADD COLUMN local_cleanup_at", split + marker.length);
    assert.notEqual(end, -1);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "069_account_deletion_request.sql"), "utf8")
      .replace(/\r\n/g, "\n");
    assert.equal(schema.slice(split, end).trim(), migration.trim());
    await db.exec(mode === "bootstrap" ? schema : schema.slice(0, split));
    if (mode === "migration") await db.exec(migration);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('sender', 'sender@example.test', 'hash', 'Sender', 'Test', 'Sender', 'full-name', 'free', '2026', '2026');
      INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
      VALUES ('session', 'sender', '2099-01-01', '2026'), ('another', 'sender', '2099-01-01', '2026');
    `);
    await assert.rejects(db.query("SELECT request_account_deletion('sender', 'session', 'wrong')"));
    await assert.rejects(db.query("SELECT request_account_deletion('sender', 'wrong', 'hash')"));
    assert.equal((await db.query("SELECT account_status FROM users WHERE id = 'sender'")).rows[0].account_status, "active");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM sessions")).rows[0].n, 2);
    if (mode === "bootstrap") {
      await db.exec(`
        INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
        VALUES ('private', 'sender', 'personal', 'Private', 'private', '2026', '2026');
        CREATE FUNCTION test_cleanup_failure() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN IF NEW.email LIKE 'deleted+%' THEN RAISE EXCEPTION 'cleanup failure'; END IF; RETURN NEW; END $$;
        CREATE TRIGGER test_cleanup_failure BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION test_cleanup_failure();
      `);
      await assert.rejects(db.query("SELECT request_account_deletion('sender', 'session', 'hash')"));
      assert.equal((await db.query("SELECT account_status FROM users WHERE id = 'sender'")).rows[0].account_status, "active");
      assert.equal((await db.query("SELECT count(*)::int AS n FROM sessions")).rows[0].n, 2);
      assert.equal((await db.query("SELECT count(*)::int AS n FROM moments WHERE id = 'private'")).rows[0].n, 1);
      await db.exec("DROP TRIGGER test_cleanup_failure ON users");
    }
    await db.query("SELECT request_account_deletion('sender', 'session', 'hash')");
    assert.equal((await db.query("SELECT account_status FROM users WHERE id = 'sender'")).rows[0].account_status, "inactive");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM sessions")).rows[0].n, 0);
    assert.equal((await db.query("SELECT state FROM account_deletion_requests")).rows[0].state, "pending");
    await assert.rejects(db.exec("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('new', 'sender', '2099-01-01', '2026')"));
    if (mode === "bootstrap") {
      assert.equal((await db.query("SELECT count(*)::int AS n FROM moments WHERE id = 'private'")).rows[0].n, 0);
      assert.notEqual((await db.query("SELECT email FROM users WHERE id = 'sender'")).rows[0].email, "sender@example.test");
      await assert.rejects(db.exec("INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at) VALUES ('new', 'sender', 'personal', 'New', 'private', '2026', '2026')"));
      await assert.rejects(db.exec("UPDATE users SET email = 'restored@example.test' WHERE id = 'sender'"));
      await assert.rejects(db.query("SELECT begin_account_checkout('sender')"));
    }
  } finally {
    await db.close();
  }
});
