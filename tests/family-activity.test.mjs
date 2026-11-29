import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import * as crypto from "node:crypto";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function load(file, dependencies) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, Response, console, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  return exports;
}

test("delivery activity is atomic, recipient-only, read at its native location, and revoked with access", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "042_cannot_open_until_activity.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, discoverability, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', 'searchable', '2026', '2026'
      FROM unnest(ARRAY['owner','recipient','other']) id;
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      VALUES ('one', 'owner', 'cannot-open-until', 'Private title', 'SECRET STORY', 'private', '2026', '2026'),
        ('claim-moment', 'owner', 'cannot-open-until', 'Claim title', 'SECRET CLAIM', 'private', '2026', '2026'),
        ('rollback', 'owner', 'cannot-open-until', 'Rollback', 'SECRET', 'private', '2026', '2026');
      SELECT activate_recipient_time_capsule('owner', 'one', 'current', 'recipient', NULL, 'UTC', NULL, 60);
    `);
    const sql = async (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(text, values)).rows;
    };
    let user = { id: "recipient" }, enabled = true;
    const auth = { getCurrentUser: async () => user, requireUser: async () => {
      if (!user) throw new Error("Not authenticated");
      return user;
    } };
    const access = { cannotOpenUntilEnabled: () => enabled };
    const activity = load("lib/family-activity.ts", {
      "server-only": {}, "@/lib/cannot-open-until": access, "@/lib/db": { getSql: () => sql },
    });
    const actions = load("app/actions/family-activity.ts", {
      "next/cache": { revalidatePath() {} }, "@/lib/auth": auth,
      "@/lib/cannot-open-until": access, "@/lib/db": { getSql: () => sql },
    });
    const route = load("app/api/family-activity/route.ts", {
      "@/lib/auth": auth, "@/lib/family-activity": activity,
    });
    const first = (await activity.getTimeCapsuleActivity("recipient"))[0];
    assert.ok(first.id);
    assert.equal(first.readAt, null);
    assert.equal(first.momentId, "one");
    assert.doesNotMatch(JSON.stringify(first), /SECRET|Private title/);
    assert.equal((await activity.getTimeCapsuleActivity("other")).length, 0);
    assert.equal((await (await route.GET()).json()).count, 1);
    await db.exec(`INSERT INTO notifications
      (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id, message, created_at, updated_at)
      VALUES ('connection', 'recipient', 'owner', 'connected_lives_request', 'connection', 'connection', 'Request', '2026', '2026')`);
    const lives = load("app/actions/connected-lives.ts", {
      "node:crypto": crypto, "next/cache": { revalidatePath() {} }, "@/lib/auth": auth,
      "@/lib/db": { getSql: () => sql }, "@/lib/connected-lives": {},
    });
    await lives.markLivesNotificationsRead();
    assert.ok((await db.query("SELECT read_at FROM notifications WHERE id = 'connection'")).rows[0].read_at);
    assert.equal((await activity.getTimeCapsuleActivity("recipient"))[0].readAt, null);
    user = { id: "other" };
    await actions.markTimeCapsuleActivityRead(first.id);
    assert.equal((await activity.getTimeCapsuleActivity("recipient"))[0].readAt, null);
    user = { id: "recipient" };
    enabled = false;
    assert.equal((await (await route.GET()).json()).count, 0);
    await assert.rejects(actions.markTimeCapsuleActivityRead(first.id), /access is unavailable/);
    enabled = true;
    await actions.markTimeCapsuleActivityRead(first.id);
    assert.ok((await activity.getTimeCapsuleActivity("recipient"))[0].readAt);
    assert.equal((await (await route.GET()).json()).count, 0);
    await db.exec("UPDATE cannot_open_until_settings SET updated_at = clock_timestamp() WHERE moment_id = 'one'");
    assert.ok((await activity.getTimeCapsuleActivity("recipient"))[0].readAt);

    await db.exec("UPDATE cannot_open_until_settings SET intended_user_id = 'other', recipient_user_id = 'other' WHERE moment_id = 'one'");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 0);
    assert.equal((await activity.getTimeCapsuleActivity("other")).length, 1);
    await db.exec("UPDATE cannot_open_until_settings SET intended_user_id = 'recipient', recipient_user_id = 'recipient' WHERE moment_id = 'one'");
    const reassigned = (await activity.getTimeCapsuleActivity("recipient"))[0];
    assert.notEqual(reassigned.id, first.id);
    await actions.markTimeCapsuleActivityRead(first.id);
    assert.equal((await activity.getTimeCapsuleActivity("recipient"))[0].readAt, null);
    await db.exec("UPDATE moments SET archived_at = clock_timestamp() WHERE id = 'one'");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 0);
    await actions.markTimeCapsuleActivityRead(reassigned.id);
    await db.exec("UPDATE moments SET archived_at = NULL WHERE id = 'one'");
    assert.equal((await activity.getTimeCapsuleActivity("recipient"))[0].readAt, null);

    await db.exec(`
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
        VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO future_moment_makers (id, owner_user_id, legacy_tree_id, name, relationship, created_at, updated_at)
        VALUES ('future', 'owner', 'tree', 'Future', 'Child', '2026', '2026');
      SELECT activate_recipient_time_capsule('owner', 'claim-moment', 'future', 'future', NULL, 'UTC', NULL, 60);
      SELECT create_time_capsule_claim('owner', 'claim-moment', 'claim', 'hash');
      UPDATE cannot_open_until_claims SET status = 'pending', claimant_user_id = 'recipient' WHERE id = 'claim';
    `);
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 1);
    await db.exec("SELECT decide_time_capsule_claim('owner', 'claim', true)");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 2);
    await db.exec("UPDATE cannot_open_until_claims SET status = 'revoked' WHERE id = 'claim'");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 1);
    await db.exec("BEGIN; SELECT activate_recipient_time_capsule('owner', 'rollback', 'current', 'recipient', NULL, 'UTC', NULL, 60); ROLLBACK;");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 1);
    await db.exec("UPDATE moments SET archived_at = clock_timestamp() WHERE id = 'rollback'; SELECT activate_recipient_time_capsule('owner', 'rollback', 'current', 'recipient', NULL, 'UTC', NULL, 60)");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 1);
    await db.exec("UPDATE moments SET archived_at = NULL WHERE id = 'rollback'");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 2);
    user = null;
    assert.equal((await route.GET()).status, 401);
    await assert.rejects(actions.markTimeCapsuleActivityRead(reassigned.id), /Not authenticated/);
  } finally {
    await db.close();
  }
});
