import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function setup() {
  const env = { ACCOUNT_DELETION_ENABLED: "true", ACCOUNT_REMOVAL_RETENTION_ENABLED: "true" };
  let user = { id: "owner" };
  let session = "session";
  let passwordValid = true;
  let failure = false;
  let cleared = false;
  let requests = 0;
  const scheduled = [];
  const sql = async (strings) => {
    if (strings.join("").includes("SELECT password_hash")) return [{ passwordHash: "hash" }];
    requests += 1;
    if (failure === "review") throw Object.assign(new Error("Review required"), { code: "NSG01" });
    if (failure) throw new Error("Database unavailable");
    return [{ id: "request" }];
  };
  const dependencies = {
    "next/server": { after: (callback) => { scheduled.push(callback); } },
    "@/lib/account-deletion-worker": { processAccountDeletions: async (id) => { assert.equal(id, "request"); } },
    "@/lib/auth": {
      getCurrentUser: async () => user,
      getCurrentSessionHash: async () => session,
      clearCurrentSessionCookie: async () => { cleared = true; },
    },
    "@/lib/db": { getSql: () => sql },
    "@/lib/password": { verifySecret: async () => passwordValid },
  };
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "app", "actions", "account-deletion.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, {
    exports, process: { env }, console: { error() {} },
    require(name) {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  const form = (phrase = "DELETE MY ACCOUNT", password = "password") => {
    const data = new FormData();
    data.set("confirmation", phrase);
    data.set("password", password);
    return data;
  };
  return {
    action: exports.requestAccountDeletion, form, env,
    setUser: (value) => { user = value; },
    setSession: (value) => { session = value; },
    setPasswordValid: (value) => { passwordValid = value; },
    setFailure: (value) => { failure = value; },
    get cleared() { return cleared; },
    get requests() { return requests; },
    scheduled,
  };
}

test("deletion requires exact confirmation, authentication and current password", async () => {
  const subject = setup();
  assert.equal((await subject.action({}, subject.form("delete my account"))).status, "invalid");
  subject.setUser(null);
  assert.equal((await subject.action({}, subject.form())).status, "unavailable");
  subject.setUser({ id: "owner" });
  subject.setSession(null);
  assert.equal((await subject.action({}, subject.form())).status, "unavailable");
  subject.setSession("session");
  subject.setPasswordValid(false);
  assert.equal((await subject.action({}, subject.form())).status, "incorrectPassword");
  assert.equal(subject.requests, 0);
  assert.equal(subject.cleared, false);
});

test("deletion clears the cookie only after a confirmed request", async () => {
  const subject = setup();
  subject.setFailure(true);
  assert.equal((await subject.action({}, subject.form())).status, "unknown");
  assert.equal(subject.cleared, false);
  subject.setFailure(false);
  assert.equal((await subject.action({}, subject.form())).status, "submitted");
  assert.equal(subject.cleared, true);
  assert.equal(subject.scheduled.length, 1);
  await subject.scheduled[0]();
});

test("deletion cannot be requested when the workflow is disabled", async () => {
  const subject = setup();
  subject.env.ACCOUNT_DELETION_ENABLED = "false";
  assert.equal((await subject.action({}, subject.form())).status, "unavailable");
  assert.equal(subject.requests, 0);
});

test("deletion reports shared Honored Lives review without clearing the session", async () => {
  const subject = setup();
  subject.setFailure("review");
  assert.equal((await subject.action({}, subject.form())).status, "requiresReview");
  assert.equal(subject.cleared, false);
  assert.equal(subject.scheduled.length, 0);
});
