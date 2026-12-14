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

for (const mode of ["bootstrap", "migration"]) test(`local cleanup retains deliveries after ${mode}`, async () => {
  const db = new PGlite();
  try {
    const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8").replace(/\r\n/g, "\n");
    const split = schema.lastIndexOf("\nBEGIN;\n\nALTER TABLE account_deletion_requests ADD COLUMN local_cleanup_at");
    assert.notEqual(split, -1);
    const end = schema.indexOf("\nBEGIN;\n\nCREATE TABLE account_checkout_operations", split);
    assert.notEqual(end, -1);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "070_account_deletion_cleanup.sql"), "utf8")
      .replace(/\r\n/g, "\n");
    assert.equal(schema.slice(split, end).trim(), migration.trim());
    await db.exec(mode === "bootstrap" ? schema : schema.slice(0, split));
    if (mode === "migration") await db.exec(migration);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['sender', 'recipient', 'other']) id;
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'sender', 'recipient', 'Recipient', 'Family', 'accepted', '2026', '2026');
      INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
      VALUES ('private', 'sender', 'personal', 'Private', 'private', '2026', '2026'),
        ('delivered', 'sender', 'personal', 'Delivered', 'private', '2026', '2026'),
        ('locked', 'sender', 'cannot-open-until', 'Locked', 'private', '2026', '2026'),
        ('unassigned', 'sender', 'cannot-open-until', 'Unassigned', 'private', '2026', '2026'),
        ('other', 'other', 'shared', 'Other', 'private', '2026', '2026');
      INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind, relationship_id)
      VALUES ('delivered', 'recipient', 'connection', 'connection');
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('private-audio', 'sender', 'private', 'private-path', 'audio.mp3', 'audio/mpeg', 1, 'attached'),
        ('delivered-audio', 'sender', 'delivered', 'delivered-path', 'audio.mp3', 'audio/mpeg', 1, 'attached'),
        ('shared-path', 'sender', NULL, 'shared-path', 'audio.mp3', 'audio/mpeg', 1, 'ready');
      INSERT INTO moment_videos (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('other-video', 'other', 'other', 'shared-path', 'video.mp4', 'video/mp4', 1, 'attached'),
        ('retained-shared', 'sender', NULL, 'delivered-path', 'video.mp4', 'video/mp4', 1, 'ready');
    `);
    await db.exec(`
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, recipient_user_id, intended_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('locked', 'active', 'current', 'recipient', 'recipient', 'connection', '2099-01-01', 'UTC', '2099-01-01', clock_timestamp());
      INSERT INTO cannot_open_until_settings
        (moment_id, status, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('unassigned', 'active', '2000-01-01', 'UTC', '2000-01-01', clock_timestamp());
      INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('session', 'sender', '2099-01-01', '2026');
    `);
    const request = (await db.query("SELECT request_account_deletion('sender', 'session', 'hash') AS id")).rows[0].id;
    assert.equal((await db.query("SELECT prepare_account_deletion_cleanup($1) AS n", [request])).rows[0].n, 3);
    assert.equal((await db.query("SELECT prepare_account_deletion_cleanup($1) AS n", [request])).rows[0].n, 3);
    assert.deepEqual((await db.query("SELECT media_id, state FROM account_deletion_media_jobs ORDER BY media_id")).rows,
      [{ media_id: "private-audio", state: "pending" }, { media_id: "retained-shared", state: "shared_reference" },
        { media_id: "shared-path", state: "shared_reference" }]);
    assert.deepEqual((await db.query("SELECT id, user_id FROM moments ORDER BY id")).rows,
      [{ id: "delivered", user_id: null }, { id: "other", user_id: "other" }]);
    assert.deepEqual((await db.query("SELECT id, user_id FROM moment_audio")).rows,
      [{ id: "delivered-audio", user_id: null }]);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM moment_videos WHERE id = 'other-video'")).rows[0].n, 1);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM connected_lives")).rows[0].n, 0);
  } finally {
    await db.close();
  }
});
