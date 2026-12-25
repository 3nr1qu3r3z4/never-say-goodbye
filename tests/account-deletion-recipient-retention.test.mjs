import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const packagePath = process.env.ENTITLEMENTS_TEST_PGLITE;
if (!packagePath) throw new Error("ENTITLEMENTS_TEST_PGLITE must point to an existing local PGlite installation.");
const { PGlite } = createRequire(import.meta.url)(packagePath);
const requestId = "12345678-aaaa-4bbb-8ccc-dddddddddddd";

function loadAccessModule(db, file) {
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
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "lib", file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, {
    exports,
    process: { env: { ACCOUNT_REMOVAL_RETENTION_ENABLED: "true", CANNOT_OPEN_UNTIL_ENABLED: "true" } },
    require(name) {
      if (name === "server-only") return {};
      if (name === "@/lib/db") return { getSql: () => sql };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return exports;
}

test("legacy written-only recipient-owned deliveries retain attribution without author privileges", async () => {
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(`
      DELETE FROM schema_migrations WHERE version = '084_legacy_personal_deliveries';
      ALTER TABLE personal_moment_recipients ADD COLUMN sender_display_name TEXT;
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['recipient', 'other']) id;
      INSERT INTO moments (id, user_id, kind, title, story, audience, content_json, details_json, created_at, updated_at)
      VALUES ('legacy', 'recipient', 'personal', 'Letter', 'Story', 'private', '["written"]', '{}', '2026', '2026'),
        ('photo', 'recipient', 'personal', 'Photo', '', 'private', '["photo"]', '{"photoData":"data"}', '2026', '2026'),
        ('no-sender', 'recipient', 'personal', 'Unknown', '', 'private', '["written"]', '{}', '2026', '2026');
      INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind, sender_display_name)
      VALUES ('legacy', 'recipient', 'connection', 'Sender'),
        ('photo', 'recipient', 'connection', 'Sender'), ('no-sender', 'recipient', 'connection', NULL);
    `);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "084_legacy_personal_deliveries.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    assert.deepEqual((await db.query("SELECT id, user_id FROM moments ORDER BY id")).rows,
      [{ id: "legacy", user_id: null }, { id: "no-sender", user_id: "recipient" }, { id: "photo", user_id: "recipient" }]);
    const access = loadAccessModule(db, "personal-moments.ts");
    const delivered = await access.getAccessiblePersonalMoment("recipient", "legacy");
    assert.equal(delivered.authorName, "Sender");
    assert.equal(delivered.isAuthor, false);
    assert.equal(await access.getAccessiblePersonalMoment("other", "legacy"), null);
  } finally {
    await db.close();
  }
});

test("legacy delivery reconciliation is safe when the old attribution column is absent", async () => {
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec("DELETE FROM schema_migrations WHERE version = '084_legacy_personal_deliveries'");
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "084_legacy_personal_deliveries.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version = '084_legacy_personal_deliveries'")).rows[0].n, 1);
  } finally {
    await db.close();
  }
});

for (const mode of ["bootstrap", "migration"]) test(`preservation retains delivered Moments and media after ${mode}`, async () => {
  const db = new PGlite();
  try {
    const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8").replace(/\r\n/g, "\n");
    const marker = "\nBEGIN;\n\nCREATE TABLE account_deletion_requests";
    const split = schema.lastIndexOf(marker);
    assert.notEqual(split, -1);
    const end = schema.indexOf("\nBEGIN;\n\nALTER TABLE account_deletion_requests", split + marker.length);
    assert.notEqual(end, -1);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "068_account_deletion_recipient_retention.sql"), "utf8")
      .replace(/\r\n/g, "\n");
    assert.equal(schema.slice(split, end).trim(), migration.trim());
    await db.exec(mode === "bootstrap" ? schema : schema.slice(0, split));
    if (mode === "migration") {
      await db.exec(migration);
    }
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['sender', 'recipient', 'other']) id;
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'sender', 'recipient', 'Recipient', 'Family', 'accepted', '2026', '2026');
      INSERT INTO future_moment_makers (id, owner_user_id, name, relationship, status, created_at, updated_at)
      VALUES ('future', 'sender', 'Future', 'Family', 'claimed', '2026', '2026');
      INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
      VALUES ('personal', 'sender', 'personal', 'Personal', 'private', '2026', '2026'),
        ('released', 'sender', 'cannot-open-until', 'Released', 'private', '2026', '2026'),
        ('future-released', 'sender', 'cannot-open-until', 'Future', 'private', '2026', '2026'),
        ('locked', 'sender', 'cannot-open-until', 'Locked', 'private', '2026', '2026'),
        ('postrequest', 'sender', 'cannot-open-until', 'Late', 'private', '2026', '2026'),
        ('shared', 'sender', 'shared', 'Shared', 'private', '2026', '2026'),
        ('private', 'sender', 'personal', 'Private', 'private', '2026', '2026');
      INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind, relationship_id)
      VALUES ('personal', 'recipient', 'connection', 'connection');
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('audio', 'sender', 'personal', 'audio-path', 'audio.mp3', 'audio/mpeg', 1, 'attached');
      INSERT INTO moment_videos (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('video', 'sender', 'released', 'video-path', 'video.mp4', 'video/mp4', 1, 'attached');
    `);
    await db.exec(`
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, recipient_user_id, intended_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('released', 'active', 'current', 'recipient', 'recipient', 'connection', '2000-01-01', 'UTC', '2000-01-01', clock_timestamp()),
        ('locked', 'active', 'current', 'recipient', 'recipient', 'connection', '2099-01-01', 'UTC', '2099-01-01', clock_timestamp()),
        ('postrequest', 'active', 'current', 'recipient', 'recipient', 'connection', CURRENT_DATE - 1, 'UTC',
          clock_timestamp() - interval '1 day', clock_timestamp());
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, future_recipient_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('future-released', 'active', 'future', 'future', '2000-01-01', 'UTC', '2000-01-01', clock_timestamp());
      INSERT INTO cannot_open_until_claims (id, moment_id, recipient_kind, recipient_id, token_hash, claimant_user_id, status, expires_at)
      VALUES ('claim', 'future-released', 'future', 'future', 'hash', 'recipient', 'approved', '2099-01-01');
      UPDATE cannot_open_until_settings SET recipient_user_id = 'recipient' WHERE moment_id = 'future-released';
      UPDATE users SET account_status = 'inactive' WHERE id = 'sender';
      INSERT INTO account_deletion_requests (id, user_id, requested_at)
      VALUES ('${requestId}', 'sender', clock_timestamp() - interval '2 days');
    `);
    const pendingCapsule = loadAccessModule(db, "cannot-open-until.ts");
    assert.equal((await pendingCapsule.getAccessibleTimeCapsule("recipient", "released")).id, "released");
    assert.equal(await pendingCapsule.getAccessibleTimeCapsule("recipient", "postrequest"), null);
    assert.equal(await pendingCapsule.getReceivedTimeCapsule("recipient", "locked"), null);
    assert.equal(await pendingCapsule.getReceivedTimeCapsule("recipient", "postrequest"), null);
    assert.equal((await db.query("SELECT preserve_account_deletion_deliveries($1) AS count", [requestId])).rows[0].count, 3);
    assert.equal((await db.query("SELECT preserve_account_deletion_deliveries($1) AS count", [requestId])).rows[0].count, 3);
    const classifications = (await db.query("SELECT moment_id, classification FROM account_deletion_moment_classifications ORDER BY moment_id")).rows;
    assert.deepEqual(classifications.map(({ moment_id, classification }) => [moment_id, classification]), [
      ["future-released", "recipient"], ["locked", "sender"], ["personal", "recipient"], ["postrequest", "sender"],
      ["private", "sender"], ["released", "recipient"], ["shared", "shared"],
    ]);
    assert.deepEqual((await db.query("SELECT id, user_id FROM moments WHERE id IN ('personal', 'released') ORDER BY id")).rows,
      [{ id: "personal", user_id: null }, { id: "released", user_id: null }]);
    assert.equal((await db.query("SELECT user_id FROM moment_audio WHERE id = 'audio'")).rows[0].user_id, null);
    assert.equal((await db.query("SELECT user_id FROM moment_videos WHERE id = 'video'")).rows[0].user_id, null);
    assert.deepEqual((await db.query("SELECT moment_id, recipient_user_id, sender_display_name FROM retained_moment_deliveries ORDER BY moment_id")).rows,
      [{ moment_id: "future-released", recipient_user_id: "recipient", sender_display_name: "sender" },
        { moment_id: "personal", recipient_user_id: "recipient", sender_display_name: "sender" },
        { moment_id: "released", recipient_user_id: "recipient", sender_display_name: "sender" }]);
    assert.deepEqual((await db.query("SELECT recipient_user_id, future_recipient_id, connection_id FROM cannot_open_until_settings WHERE moment_id = 'future-released'")).rows[0],
      { recipient_user_id: null, future_recipient_id: null, connection_id: null });
    assert.equal((await db.query("SELECT count(*)::int AS n FROM cannot_open_until_claims WHERE moment_id = 'future-released'")).rows[0].n, 0);
    await assert.rejects(db.exec("DELETE FROM retained_moment_deliveries WHERE moment_id = 'personal'"));
    await assert.rejects(db.exec("UPDATE retained_moment_deliveries SET recipient_user_id = 'other' WHERE moment_id = 'personal'"));
    await assert.rejects(db.exec("UPDATE moments SET user_id = 'recipient' WHERE id = 'personal'"));
    await assert.rejects(db.exec(`UPDATE account_deletion_requests SET requested_at = clock_timestamp() WHERE id = '${requestId}'`));
    await assert.rejects(db.exec("DELETE FROM users WHERE id = 'sender'"));
    if (mode === "bootstrap") await db.query("SELECT prepare_account_deletion_cleanup($1)", [requestId]);
    await db.exec(`
      ${mode === "migration" ? "DELETE FROM moments WHERE user_id = 'sender';" : ""}
      DELETE FROM account_status_history WHERE user_id = 'sender';
      DELETE FROM account_deletion_requests WHERE id = '${requestId}';
      DELETE FROM users WHERE id = 'sender';
    `);
    const personal = loadAccessModule(db, "personal-moments.ts");
    const capsule = loadAccessModule(db, "cannot-open-until.ts");
    const received = await personal.getAccessiblePersonalMoment("recipient", "personal");
    assert.equal(received.authorName, "sender");
    assert.equal(received.isAuthor, false);
    assert.equal(received.hasAudio, true);
    assert.equal(await personal.getAccessiblePersonalMoment("other", "personal"), null);
    const released = await capsule.getAccessibleTimeCapsule("recipient", "released");
    assert.equal(released.authorName, "sender");
    assert.equal(released.isAuthor, false);
    assert.equal(released.hasVideo, true);
    assert.equal((await capsule.getAccessibleTimeCapsule("recipient", "future-released")).id, "future-released");
    assert.equal(await capsule.getAccessibleTimeCapsule("other", "released"), null);
    assert.equal(await capsule.getAccessibleTimeCapsule("recipient", "locked"), null);
    assert.deepEqual(Array.from(await capsule.getReceivedTimeCapsules("recipient"), (item) => item.id),
      ["future-released", "released"]);
    assert.equal((await capsule.getReceivedTimeCapsules("other")).length, 0);
  } finally {
    await db.close();
  }
});
