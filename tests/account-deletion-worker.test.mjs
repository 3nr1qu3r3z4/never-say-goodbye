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

test("the deletion worker retries failed providers and finalizes without removing delivered content", async () => {
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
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
      VALUES ('audio', 'sender', 'private', 'private-path', 'audio.mp3', 'audio/mpeg', 1, 'attached');
      INSERT INTO stripe_customers (user_id, stripe_customer_id) VALUES ('sender', 'cus_sender');
      INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('session', 'sender', '2099-01-01', '2026');
    `);
    const requestId = (await db.query("SELECT request_account_deletion('sender', 'session', 'hash') AS id")).rows[0].id;
    const sql = (strings, ...values) => db.query(strings.reduce((text, part, index) =>
      text + (index ? `$${index}` : "") + part, ""), values).then((result) => result.rows);
    let failing = true;
    let customerDeleted = false;
    let subscriptionCanceled = false;
    const deletedPaths = [];
    class BlobNotFoundError extends Error {}
    const stripe = {
      customers: {
        retrieve: async () => ({ id: "cus_sender", deleted: customerDeleted }),
        del: async () => { customerDeleted = true; },
      },
      checkout: { sessions: { list: () => [] } },
      subscriptions: {
        list: () => [{ id: "sub_sender", status: subscriptionCanceled ? "canceled" : "active" }],
        cancel: async () => {
          if (failing) throw new Error("Stripe unavailable");
          subscriptionCanceled = true;
        },
      },
    };
    const cache = {};
    function load(name) {
      if (cache[name]) return cache[name];
      const exports = {};
      cache[name] = exports;
      const code = ts.transpileModule(fs.readFileSync(path.join(root, "lib", `${name}.ts`), "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
      }).outputText;
      vm.runInNewContext(code, {
        exports, console: { error() {} },
        require(moduleName) {
          if (moduleName === "server-only") return {};
          if (moduleName === "@/lib/db") return { getSql: () => sql };
          if (moduleName === "@/lib/stripe") return { getStripe: () => stripe };
          if (moduleName === "@vercel/blob") return {
            BlobNotFoundError,
            del: async (pathname) => {
              if (failing) throw new Error("Blob unavailable");
              deletedPaths.push(pathname);
            },
          };
          if (moduleName.startsWith("@/lib/account-deletion-")) return load(moduleName.slice("@/lib/".length));
          throw new Error(`Unexpected import: ${moduleName}`);
        },
      });
      return exports;
    }
    const worker = load("account-deletion-worker");
    assert.equal((await worker.processAccountDeletions(requestId)).failed, true);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM users WHERE id = 'sender'")).rows[0].n, 1);
    failing = false;
    await db.exec("UPDATE account_deletion_requests SET billing_next_attempt_at = clock_timestamp(); UPDATE account_deletion_media_jobs SET next_attempt_at = clock_timestamp()");
    assert.equal((await worker.processAccountDeletions(requestId)).failed, false);
    assert.equal(subscriptionCanceled, true);
    assert.equal(customerDeleted, true);
    assert.deepEqual(deletedPaths, ["private-path"]);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM users WHERE id = 'sender'")).rows[0].n, 0);
    assert.equal((await db.query("SELECT recipient_user_id FROM retained_moment_deliveries WHERE moment_id = 'delivered'")).rows[0].recipient_user_id, "recipient");
  } finally {
    await db.close();
  }
});
