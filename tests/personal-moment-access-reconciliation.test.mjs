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
const migration = read("db", "migrations", "087_personal_moment_access_reconciliation.sql");
const conversion = read("db", "migrations", "084_legacy_personal_deliveries.sql");
const marker = "087_personal_moment_access_reconciliation";
const oldFunction = `CREATE OR REPLACE FUNCTION personal_moment_recipient_has_access(p_moment TEXT, p_viewer TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM personal_moment_recipients r JOIN moments m ON m.id = r.moment_id
    WHERE m.id = p_moment AND r.recipient_user_id = p_viewer
      AND m.kind = 'personal' AND m.audience = 'private' AND m.archived_at IS NULL
      AND m.access_code_hash IS NULL
      AND m.content_json::jsonb <@ '["written"]'::jsonb
      AND COALESCE(m.details_json::jsonb ->> 'photoData', '') = ''
      AND NOT EXISTS (SELECT 1 FROM moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached')
      AND NOT EXISTS (SELECT 1 FROM moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached')
      AND (
        (m.user_id = p_viewer AND r.sender_display_name IS NOT NULL)
        OR (
          m.user_id <> p_viewer
          AND (
            (r.relationship_kind = 'connection' AND EXISTS (
              SELECT 1 FROM connected_lives c WHERE c.status = 'accepted'
                AND ((c.owner_user_id = m.user_id AND c.connected_user_id = p_viewer)
                  OR (c.connected_user_id = m.user_id AND c.owner_user_id = p_viewer))))
            OR (r.relationship_kind = 'family' AND EXISTS (
              SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members b ON a.tree_id = b.tree_id
              WHERE a.user_id = m.user_id AND b.user_id = p_viewer))
          )
        )
      )
  );
$$;`;
const fingerprint = `SELECT md5(replace(prosrc, chr(13) || chr(10), chr(10))) AS hash, proacl::text AS acl
  FROM pg_proc WHERE oid = 'public.personal_moment_recipient_has_access(text,text)'::regprocedure`;

function accessModule(db, enabled) {
  const sql = (strings, ...values) => db.query(
    strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, ""), values,
  ).then((result) => result.rows);
  const exports = {};
  const code = ts.transpileModule(read("lib", "personal-moments.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, {
    exports, process: { env: { ACCOUNT_REMOVAL_RETENTION_ENABLED: enabled ? "true" : "false" } },
    require(name) {
      if (name === "server-only") return {};
      if (name === "@/lib/db") return { getSql: () => sql };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return exports;
}

for (const baseline of ["old", "canonical"]) test(`reconciles ${baseline} access without changing recipient ownership or rollout`, async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db", "schema.sql"));
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version = $1", [marker])).rows[0].n, 1);
    await db.exec(`
      DELETE FROM schema_migrations WHERE version IN ('${marker}', '084_legacy_personal_deliveries');
      ALTER TABLE personal_moment_recipients ADD COLUMN sender_display_name TEXT;
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['owner', 'recipient', 'other']) id;
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('bound', 'owner', 'recipient', 'Recipient', 'Family', 'accepted', '2026', '2026'),
        ('other-connection', 'owner', 'recipient', 'Recipient', 'Family', 'accepted', '2026', '2026');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('tree', 'owner', 'owner', '2026'), ('tree', 'recipient', 'member', '2026');
      INSERT INTO moments (id, user_id, kind, title, story, audience, content_json, details_json, created_at, updated_at)
      VALUES ('legacy', 'recipient', 'personal', 'Letter', 'Story', 'private', '["written"]', '{}', '2026', '2026'),
        ('legacy-photo', 'recipient', 'personal', 'Photo', '', 'private', '["photo"]', '{"photoData":"data"}', '2026', '2026'),
        ('no-sender', 'recipient', 'personal', 'Letter', '', 'private', '["written"]', '{}', '2026', '2026'),
        ('family', 'owner', 'personal', 'Family', '', 'private', '["written"]', '{}', '2026', '2026'),
        ('photo', 'owner', 'personal', 'Photo', '', 'private', '["photo"]', '{"photoData":"data"}', '2026', '2026'),
        ('audio', 'owner', 'personal', 'Audio', '', 'private', '["voice"]', '{}', '2026', '2026'),
        ('video', 'owner', 'personal', 'Video', '', 'private', '["video"]', '{}', '2026', '2026');
      INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind, relationship_id, sender_display_name)
      VALUES ('legacy', 'recipient', 'connection', NULL, 'Sender'),
        ('legacy-photo', 'recipient', 'connection', NULL, 'Sender'),
        ('no-sender', 'recipient', 'connection', NULL, NULL),
        ('family', 'recipient', 'family', 'tree', NULL),
        ('photo', 'recipient', 'connection', 'bound', NULL),
        ('audio', 'recipient', 'connection', 'bound', NULL),
        ('video', 'recipient', 'connection', 'bound', NULL);
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('a', 'owner', 'audio', 'audio-path', 'audio.mp3', 'audio/mpeg', 1, 'attached');
      INSERT INTO moment_videos (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('v', 'owner', 'video', 'video-path', 'video.mp4', 'video/mp4', 1, 'attached');
    `);
    if (baseline === "old") await db.exec(oldFunction);
    assert.equal((await db.query(fingerprint)).rows[0].hash,
      baseline === "old" ? "c322357b99ca3f934b4cef94b1e9d64b" : "f6cfe194b12b9cac9cceb65ae7bd1f75");
    await db.exec(conversion);
    const validator = (await db.query("SELECT pg_get_functiondef('public.validate_cannot_open_until_assignment()'::regprocedure) AS def")).rows[0].def;
    await db.exec(migration);
    await db.exec(migration);
    assert.deepEqual((await db.query(fingerprint)).rows[0], { hash: "f6cfe194b12b9cac9cceb65ae7bd1f75", acl: null });
    assert.equal((await db.query("SELECT pg_get_functiondef('public.validate_cannot_open_until_assignment()'::regprocedure) AS def")).rows[0].def, validator);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version = $1", [marker])).rows[0].n, 1);
    if (baseline === "old") {
      await db.exec(oldFunction);
      await db.exec(migration);
      assert.equal((await db.query(fingerprint)).rows[0].hash, "f6cfe194b12b9cac9cceb65ae7bd1f75");
    }
    const allowed = async (id, viewer = "recipient") => (await db.query(
      "SELECT personal_moment_recipient_has_access($1, $2) AS allowed", [id, viewer],
    )).rows[0].allowed;
    for (const id of ["photo", "audio", "video"]) {
      assert.equal(await allowed(id), true);
      assert.equal(await allowed(id, "other"), false);
      assert.equal(await allowed(id, "owner"), false);
    }
    assert.equal(await allowed("family"), true);
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'recipient'");
    assert.equal(await allowed("family"), false);
    assert.equal(await allowed("legacy"), false);
    assert.deepEqual((await db.query("SELECT user_id FROM moments WHERE id = 'legacy'")).rows[0], { user_id: null });
    assert.deepEqual((await db.query("SELECT id, user_id FROM moments WHERE id IN ('legacy-photo', 'no-sender') ORDER BY id")).rows,
      [{ id: "legacy-photo", user_id: "recipient" }, { id: "no-sender", user_id: "recipient" }]);
    assert.deepEqual((await db.query("SELECT moment_id, recipient_user_id, sender_display_name FROM retained_moment_deliveries")).rows,
      [{ moment_id: "legacy", recipient_user_id: "recipient", sender_display_name: "Sender" }]);
    assert.equal(await accessModule(db, false).getAccessiblePersonalMoment("recipient", "legacy"), null);
    const delivered = await accessModule(db, true).getAccessiblePersonalMoment("recipient", "legacy");
    assert.equal(delivered.authorName, "Sender");
    assert.equal(delivered.isAuthor, false);
    assert.equal(await accessModule(db, true).getAccessiblePersonalMoment("other", "legacy"), null);
    await assert.rejects(db.exec("UPDATE moments SET user_id = 'recipient' WHERE id = 'legacy'"));
    await db.exec("UPDATE connected_lives SET status = 'declined' WHERE id = 'bound'");
    assert.equal(await allowed("photo"), false);
    await db.exec("UPDATE personal_moment_recipients SET preserved_after_connection_removal = TRUE WHERE moment_id = 'photo'");
    assert.equal(await allowed("photo"), true);
    await db.exec("UPDATE users SET account_status = 'inactive' WHERE id = 'owner'");
    assert.equal(await allowed("photo"), true);
  } finally {
    await db.close();
  }
});

test("legacy capsule assignments require compatibility review, not a blind validator replacement", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db", "schema.sql"));
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['owner', 'recipient']) id;
      INSERT INTO moments (id, user_id, kind, title, audience, created_at, updated_at)
      VALUES ('capsule', 'owner', 'cannot-open-until', 'Legacy', 'private', '2026', '2026');
      ALTER TABLE cannot_open_until_settings DISABLE TRIGGER cannot_open_until_validate_assignment;
      INSERT INTO cannot_open_until_settings (moment_id, status, recipient_user_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('capsule', 'active', 'recipient', '2099-01-01', 'UTC', '2099-01-01', clock_timestamp());
      ALTER TABLE cannot_open_until_settings ENABLE TRIGGER cannot_open_until_validate_assignment;
    `);
    await db.exec(migration);
    await assert.rejects(db.exec("UPDATE cannot_open_until_settings SET updated_at = clock_timestamp() WHERE moment_id = 'capsule'"),
      /approved intended recipient/);
    assert.deepEqual((await db.query("SELECT recipient_kind, intended_user_id, recipient_user_id FROM cannot_open_until_settings WHERE moment_id = 'capsule'")).rows[0],
      { recipient_kind: null, intended_user_id: null, recipient_user_id: "recipient" });
  } finally {
    await db.close();
  }
});

test("guard rejects unconverted legacy data, unreviewed definitions and ACLs; replacement rolls back atomically", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db", "schema.sql"));
    await db.exec(`
      DELETE FROM schema_migrations WHERE version = '${marker}';
      ALTER TABLE personal_moment_recipients ADD COLUMN sender_display_name TEXT;
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('recipient', 'recipient@example.test', 'hash', 'R', 'Test', 'R', 'full-name', 'free', '2026', '2026');
      INSERT INTO moments (id, user_id, kind, title, audience, content_json, details_json, created_at, updated_at)
      VALUES ('legacy', 'recipient', 'personal', 'Letter', 'private', '["written"]', '{}', '2026', '2026');
      INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind, sender_display_name)
      VALUES ('legacy', 'recipient', 'connection', 'Sender');
    `);
    await db.exec(oldFunction);
    await assert.rejects(db.exec(migration), /Unreconciled legacy/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query(fingerprint)).rows[0].hash, "c322357b99ca3f934b4cef94b1e9d64b");
    await db.exec("DELETE FROM schema_migrations WHERE version = '084_legacy_personal_deliveries'");
    await assert.rejects(db.exec(migration), /084 is required/);
    await db.exec("ROLLBACK");
    await db.exec(conversion);
    await db.exec("REVOKE EXECUTE ON FUNCTION personal_moment_recipient_has_access(text,text) FROM PUBLIC");
    const before = (await db.query(fingerprint)).rows[0];
    await assert.rejects(db.exec(migration), /does not match a reviewed baseline/);
    await db.exec("ROLLBACK");
    assert.deepEqual((await db.query(fingerprint)).rows[0], before);
    await db.exec("GRANT EXECUTE ON FUNCTION personal_moment_recipient_has_access(text,text) TO PUBLIC");
    // Reset the ACL to its original NULL representation, not merely equivalent privileges.
    await db.exec("DROP FUNCTION personal_moment_recipient_has_access(text,text)");
    await db.exec(oldFunction);
    await assert.rejects(db.exec(migration.replace("COMMIT;", "SELECT 1 / 0; COMMIT;")), /division by zero/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query(fingerprint)).rows[0].hash, "c322357b99ca3f934b4cef94b1e9d64b");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version = $1", [marker])).rows[0].n, 0);
    await db.exec("CREATE OR REPLACE FUNCTION personal_moment_recipient_has_access(p_moment text, p_viewer text) RETURNS boolean LANGUAGE sql STABLE AS 'SELECT false'");
    await assert.rejects(db.exec(migration), /does not match a reviewed baseline/);
    await db.exec("ROLLBACK");
  } finally {
    await db.close();
  }
});
