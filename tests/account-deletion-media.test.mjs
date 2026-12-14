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

test("media cleanup retries provider failures and preserves paths still referenced by other content", async () => {
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('sender', 'sender@example.test', 'hash', 'Sender', 'Test', 'Sender', 'full-name', 'free', '2026', '2026'),
        ('other', 'other@example.test', 'hash', 'Other', 'Test', 'Other', 'full-name', 'free', '2026', '2026');
      INSERT INTO account_deletion_requests (id, user_id)
      VALUES ('12345678-aaaa-4bbb-8ccc-dddddddddddd', 'sender');
      INSERT INTO account_deletion_media_jobs (request_id, media_kind, media_id, pathname, state)
      VALUES ('12345678-aaaa-4bbb-8ccc-dddddddddddd', 'audio', 'first', 'private-path', 'pending'),
        ('12345678-aaaa-4bbb-8ccc-dddddddddddd', 'video', 'second', 'shared-path', 'pending');
      INSERT INTO moment_audio (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('other-audio', 'other', 'shared-path', 'audio.mp3', 'audio/mpeg', 1, 'ready');
    `);
    const sql = (strings, ...values) => db.query(strings.reduce((text, part, index) =>
      text + (index ? `$${index}` : "") + part, ""), values).then((result) => result.rows);
    let failing = true;
    const calls = [];
    class BlobNotFoundError extends Error {}
    const exports = {};
    const code = ts.transpileModule(fs.readFileSync(path.join(root, "lib", "account-deletion-media.ts"), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    vm.runInNewContext(code, {
      exports, console: { error() {} },
      require(name) {
        if (name === "server-only") return {};
        if (name === "@/lib/db") return { getSql: () => sql };
        if (name === "@vercel/blob") return {
          BlobNotFoundError,
          del: async (pathname) => {
            calls.push(pathname);
            if (failing) throw new Error("Provider unavailable");
          },
        };
        throw new Error(`Unexpected import: ${name}`);
      },
    });
    const first = await exports.processAccountDeletionMedia();
    assert.equal(first.failed, true);
    assert.deepEqual((await db.query("SELECT media_id, state FROM account_deletion_media_jobs ORDER BY media_id")).rows,
      [{ media_id: "first", state: "pending" }, { media_id: "second", state: "shared_reference" }]);
    assert.deepEqual(calls, ["private-path"]);
    failing = false;
    await db.exec("UPDATE account_deletion_media_jobs SET next_attempt_at = clock_timestamp() WHERE media_id = 'first'");
    const second = await exports.processAccountDeletionMedia();
    assert.equal(second.failed, false);
    assert.equal((await db.query("SELECT state FROM account_deletion_media_jobs WHERE media_id = 'first'")).rows[0].state, "completed");
    assert.deepEqual(calls, ["private-path", "private-path"]);
    await db.exec("INSERT INTO account_deletion_upload_tombstones (pathname) VALUES ('late-path')");
    const uploadExports = {};
    const uploadCode = ts.transpileModule(fs.readFileSync(path.join(root, "lib", "account-deletion-upload.ts"), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    vm.runInNewContext(uploadCode, {
      exports: uploadExports,
      require(name) {
        if (name === "server-only") return {};
        if (name === "@/lib/db") return { getSql: () => sql };
        throw new Error(`Unexpected import: ${name}`);
      },
    });
    await uploadExports.recordDeletedUpload("late-path");
    failing = true;
    assert.equal((await exports.processAccountDeletionMedia()).failed, true);
    assert.equal((await db.query("SELECT state FROM account_deletion_upload_tombstones WHERE pathname = 'late-path'")).rows[0].state, "pending");
    failing = false;
    await db.exec("UPDATE account_deletion_upload_tombstones SET next_attempt_at = clock_timestamp()");
    assert.equal((await exports.processAccountDeletionMedia()).failed, false);
    assert.equal((await db.query("SELECT state FROM account_deletion_upload_tombstones WHERE pathname = 'late-path'")).rows[0].state, "waiting");
    assert.deepEqual(calls.slice(-2), ["late-path", "late-path"]);
  } finally {
    await db.close();
  }
});
