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

for (const mode of ["bootstrap", "migration"]) test(`finalization waits for providers and retains deliveries after ${mode}`, async () => {
  const db = new PGlite();
  try {
    const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8").replace(/\r\n/g, "\n");
    const split = schema.lastIndexOf("\nBEGIN;\n\nCREATE TABLE account_deletion_audit");
    const end = schema.indexOf("\nBEGIN;\n\nLOCK TABLE users IN SHARE ROW EXCLUSIVE MODE", split);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "074_account_deletion_finalization.sql"), "utf8").replace(/\r\n/g, "\n");
    assert.notEqual(split, -1);
    assert.notEqual(end, -1);
    assert.equal(schema.slice(split, end).trim(), migration.trim());
    await db.exec(mode === "bootstrap" ? schema : schema.slice(0, split));
    if (mode === "migration") await db.exec(migration);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('sender', 'sender@example.test', 'hash', 'Sender', 'Test', 'Sender', 'full-name', 'free', '2026', '2026'),
        ('recipient', 'recipient@example.test', 'hash', 'Recipient', 'Test', 'Recipient', 'full-name', 'free', '2026', '2026');
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'sender', 'recipient', 'Recipient', 'Family', 'accepted', '2026', '2026');
      INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
      VALUES ('delivered', 'sender', 'personal', 'Delivered', 'private', '2026', '2026'),
        ('private', 'sender', 'personal', 'Private', 'private', '2026', '2026');
      INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind, relationship_id)
      VALUES ('delivered', 'recipient', 'connection', 'connection');
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('private-audio', 'sender', 'private', 'private-path', 'audio.mp3', 'audio/mpeg', 1, 'attached');
      INSERT INTO billing_orders (id, user_id, product_key, price_id, amount_cents, currency, billing_type, status, stripe_customer_id)
      VALUES ('12345678-aaaa-4bbb-8ccc-dddddddddddd', 'sender', 'legacy-forever', 'price', 100, 'usd', 'one-time', 'paid', 'cus');
      INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('session', 'sender', '2099-01-01', '2026');
    `);
    const id = (await db.query("SELECT request_account_deletion('sender', 'session', 'hash') AS id")).rows[0].id;
    await assert.rejects(db.query("SELECT finalize_account_deletion($1)", [id]));
    await db.query("UPDATE account_deletion_requests SET billing_closed_at = clock_timestamp() WHERE id = $1", [id]);
    await assert.rejects(db.query("SELECT finalize_account_deletion($1)", [id]));
    assert.equal((await db.query("SELECT count(*)::int AS n FROM users WHERE id = 'sender'")).rows[0].n, 1);
    await db.query("UPDATE account_deletion_media_jobs SET state = 'completed' WHERE request_id = $1", [id]);
    assert.equal((await db.query("SELECT finalize_account_deletion($1) AS done", [id])).rows[0].done, true);
    assert.equal((await db.query("SELECT finalize_account_deletion($1) AS done", [id])).rows[0].done, true);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM users WHERE id = 'sender'")).rows[0].n, 0);
    assert.deepEqual((await db.query("SELECT moment_id, recipient_user_id FROM retained_moment_deliveries")).rows,
      [{ moment_id: "delivered", recipient_user_id: "recipient" }]);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM moments WHERE id = 'private'")).rows[0].n, 0);
    assert.deepEqual((await db.query("SELECT amount_cents, status FROM account_deletion_accounting_records")).rows,
      [{ amount_cents: 100, status: "paid" }]);
  } finally {
    await db.close();
  }
});
