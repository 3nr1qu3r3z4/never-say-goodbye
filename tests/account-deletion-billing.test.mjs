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

function loadWorker(db, stripe) {
  const sql = (strings, ...values) => db.query(strings.reduce((text, part, index) =>
    text + (index ? `$${index}` : "") + part, ""), values).then((result) => result.rows);
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "lib", "account-deletion-billing.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, {
    exports, console: { error() {} },
    require(name) {
      if (name === "server-only") return {};
      if (name === "@/lib/db") return { getSql: () => sql };
      if (name === "@/lib/stripe") return { getStripe: () => stripe };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return exports;
}

test("billing cleanup expires checkout, retries cancellation, and removes the customer after settlement", async () => {
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('sender', 'sender@example.test', 'hash', 'Sender', 'Test', 'Sender', 'full-name', 'free', '2026', '2026');
      INSERT INTO account_deletion_requests (id, user_id) VALUES ('${requestId}', 'sender');
      INSERT INTO stripe_customers (user_id, stripe_customer_id) VALUES ('sender', 'cus_test');
    `);
    let fail = true;
    let expired = 0;
    let canceled = 0;
    let removed = 0;
    const stripe = {
      customers: {
        retrieve: async () => ({ id: "cus_test", deleted: removed > 0 }),
        del: async () => { removed += 1; },
      },
      checkout: { sessions: {
        list: () => [{ id: "cs_test", status: expired ? "expired" : "open" }],
        expire: async () => { expired += 1; },
      } },
      subscriptions: {
        list: () => [{ id: "sub_test", status: canceled ? "canceled" : "active" }],
        cancel: async () => {
          if (fail) throw new Error("Provider unavailable");
          canceled += 1;
        },
      },
    };
    const worker = loadWorker(db, stripe);
    assert.equal((await worker.processAccountDeletionBilling()).failed, true);
    assert.equal(expired, 1);
    assert.equal(removed, 0);
    assert.equal((await db.query("SELECT billing_closed_at FROM account_deletion_requests")).rows[0].billing_closed_at, null);
    fail = false;
    await db.exec("UPDATE account_deletion_requests SET billing_next_attempt_at = clock_timestamp()");
    assert.equal((await worker.processAccountDeletionBilling()).failed, false);
    assert.equal(canceled, 1);
    assert.equal(removed, 1);
    assert.ok((await db.query("SELECT billing_closed_at FROM account_deletion_requests")).rows[0].billing_closed_at);
  } finally {
    await db.close();
  }
});

test("billing remains open while a checkout operation is in flight", async () => {
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('sender', 'sender@example.test', 'hash', 'Sender', 'Test', 'Sender', 'full-name', 'free', '2026', '2026');
      INSERT INTO account_checkout_operations (user_id) VALUES ('sender');
      INSERT INTO account_deletion_requests (id, user_id) VALUES ('${requestId}', 'sender');
    `);
    const worker = loadWorker(db, {});
    assert.equal((await worker.processAccountDeletionBilling()).failed, false);
    assert.equal((await db.query("SELECT billing_closed_at FROM account_deletion_requests")).rows[0].billing_closed_at, null);
    await db.exec("UPDATE account_checkout_operations SET finished_at = clock_timestamp() - interval '16 minutes'");
    await db.exec("UPDATE account_deletion_requests SET billing_next_attempt_at = clock_timestamp()");
    assert.equal((await worker.processAccountDeletionBilling()).failed, false);
    assert.ok((await db.query("SELECT billing_closed_at FROM account_deletion_requests")).rows[0].billing_closed_at);
  } finally {
    await db.close();
  }
});

test("billing recovers an ambiguous customer creation before closing the account", async () => {
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('sender', 'sender@example.test', 'hash', 'Sender', 'Test', 'Sender', 'full-name', 'free', '2026', '2026');
      INSERT INTO account_checkout_operations (user_id, finished_at, customer_creation_email, customer_creation_name, customer_creation_pending)
      VALUES ('sender', clock_timestamp() - interval '16 minutes', 'sender@example.test', 'Sender', TRUE);
      INSERT INTO account_deletion_requests (id, user_id) VALUES ('${requestId}', 'sender');
    `);
    let removed = false;
    const stripe = {
      customers: {
        create: async (params, options) => {
          assert.equal(params.email, "sender@example.test");
          assert.equal(options.idempotencyKey, "nsg-customer-sender");
          return { id: "cus_recovered" };
        },
        retrieve: async () => ({ id: "cus_recovered", deleted: removed }),
        del: async () => { removed = true; },
      },
      checkout: { sessions: { list: () => [] } },
      subscriptions: { list: () => [] },
    };
    const worker = loadWorker(db, stripe);
    assert.equal((await worker.processAccountDeletionBilling()).failed, false);
    assert.equal(removed, true);
    assert.deepEqual((await db.query("SELECT customer_creation_pending, customer_creation_email FROM account_checkout_operations")).rows,
      [{ customer_creation_pending: false, customer_creation_email: null }]);
    assert.ok((await db.query("SELECT billing_closed_at FROM account_deletion_requests")).rows[0].billing_closed_at);
  } finally {
    await db.close();
  }
});
