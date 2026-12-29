import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports, process: { env: {} },
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

test("signup requires terms and the existing visibility agreement on the server", async () => {
  let queries = 0;
  const actions = loadModule("app/actions/auth.ts", {
    "node:crypto": { randomUUID: () => "id" },
    "next/navigation": { redirect: () => {} },
    "@/lib/auth": { createSession: async () => {}, deleteCurrentSession: async () => {} },
    "@/lib/db": { getSql: () => async () => { queries++; return [{ id: "existing" }]; } },
    "@/lib/password": { hashSecret: async () => "", verifySecret: async () => false },
    "@/lib/site-analytics": { attributeSignup: async () => {} },
    "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => false },
    "@/lib/start-page": { getUserStartPage: async () => "/dashboard" },
    "@/lib/request-language": { getGuestLanguage: async () => "en" },
    "@/lib/connected-lives-invitations": {
      getConnectedLivesInvitationFromCookie: async () => null,
      linkConnectedLivesInvitationToUser: async () => ({ status: "none" }),
    },
    "@/lib/locales/connected-lives-invitation": loadModule("lib/locales/connected-lives-invitation.ts"),
    "@/lib/locales/auth": loadModule("lib/locales/auth.ts"),
    "@/lib/locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts", {}),
    "@/lib/account-validation": loadModule("lib/account-validation.ts"),
    "@/lib/family-calendar": loadModule("lib/family-calendar.ts"),
  });
  const data = new FormData();
  for (const [key, value] of Object.entries({
    firstName: "Jane", lastName: "Doe", email: "jane@example.test",
    username: "jane_doe", password: "password1", confirmPassword: "password1",
    displayStyle: "full-name", membership: "free", discoverability: "private",
    visibilityAcknowledgment: "on",
  })) data.set(key, value);

  assert.match((await actions.signupAction({}, data)).error, /accept both agreements/);
  assert.equal(queries, 0);
  data.set("terms", "on");
  data.delete("visibilityAcknowledgment");
  assert.match((await actions.signupAction({}, data)).error, /accept both agreements/);
  assert.equal(queries, 0);
  data.set("visibilityAcknowledgment", "on");
  for (const membership of ["legacy-plus", "family-legacy", "legacy-forever", "tier-2", "tier-3"]) {
    data.set("membership", membership);
    assert.match((await actions.signupAction({}, data)).error, /Only Free Legacy membership/);
    assert.equal(queries, 0);
  }
  data.set("membership", "free");
  assert.match((await actions.signupAction({}, data)).error, /already exists/);
  assert.equal(queries, 1);
});

test("signup carries the visitor language into the new account", async () => {
  const statements = [];
  const sql = (strings, ...values) => {
    const text = strings.join("?");
    statements.push({ text, values });
    return Promise.resolve([]);
  };
  sql.transaction = (queries) => Promise.all(queries);
  const actions = loadModule("app/actions/auth.ts", {
    "node:crypto": { randomUUID: () => "id" },
    "next/navigation": { redirect: () => { throw new Error("redirect"); } },
    "@/lib/auth": { createSession: async () => {}, deleteCurrentSession: async () => {} },
    "@/lib/db": { getSql: () => sql },
    "@/lib/password": { hashSecret: async () => "hash", verifySecret: async () => false },
    "@/lib/site-analytics": { attributeSignup: async () => {} },
    "@/lib/start-page": { getUserStartPage: async () => "/dashboard" },
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
    "@/lib/connected-lives-invitations": {
      getConnectedLivesInvitationFromCookie: async () => null,
      linkConnectedLivesInvitationToUser: async () => ({ status: "none" }),
    },
    "@/lib/locales/connected-lives-invitation": loadModule("lib/locales/connected-lives-invitation.ts"),
    "@/lib/locales/auth": loadModule("lib/locales/auth.ts"),
    "@/lib/locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts", {}),
    "@/lib/account-validation": loadModule("lib/account-validation.ts"),
    "@/lib/family-calendar": loadModule("lib/family-calendar.ts"),
  });
  const data = new FormData();
  for (const [key, value] of Object.entries({
    firstName: "Jane", lastName: "Doe", email: "jane@example.test",
    username: "jane_doe", password: "password1", confirmPassword: "password1",
    displayStyle: "full-name", membership: "free", discoverability: "private",
    visibilityAcknowledgment: "on", terms: "on",
  })) data.set(key, value);

  await assert.rejects(actions.signupAction({}, data), /redirect/);
  const insert = statements.find((statement) => /INSERT INTO users/.test(statement.text));
  assert.match(insert.text, /preferred_language/);
  assert.equal(insert.values[9], "free");
  assert.ok(insert.values.includes("es"));
  const review = statements.find((statement) => /INSERT INTO beta_access_reviews/.test(statement.text));
  assert.match(review.text, /'not-grandfathered'/);
  assert.equal(review.values[0], "id");
  const treeInsert = statements.find((statement) => /INSERT INTO legacy_trees/.test(statement.text));
  assert.equal(treeInsert.values[2], "Legacy Tree™ de Jane Doe");
});

test("signup and login validation use the visitor's language", async () => {
  const actions = loadModule("app/actions/auth.ts", {
    "node:crypto": { randomUUID: () => "id" },
    "next/navigation": { redirect: () => {} },
    "@/lib/auth": { createSession: async () => {}, deleteCurrentSession: async () => {} },
    "@/lib/db": { getSql: () => { throw new Error("validation must precede database access"); } },
    "@/lib/password": { hashSecret: async () => "", verifySecret: async () => false },
    "@/lib/site-analytics": { attributeSignup: async () => {} },
    "@/lib/start-page": { getUserStartPage: async () => "/dashboard" },
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
    "@/lib/connected-lives-invitations": {
      getConnectedLivesInvitationFromCookie: async () => null,
      linkConnectedLivesInvitationToUser: async () => ({ status: "none" }),
    },
    "@/lib/locales/connected-lives-invitation": loadModule("lib/locales/connected-lives-invitation.ts"),
    "@/lib/locales/auth": loadModule("lib/locales/auth.ts"),
    "@/lib/locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts", {}),
    "@/lib/account-validation": loadModule("lib/account-validation.ts"),
    "@/lib/family-calendar": loadModule("lib/family-calendar.ts"),
  });
  assert.match((await actions.signupAction({}, new FormData())).error, /nombre y un apellido/);
  assert.match((await actions.loginAction({}, new FormData())).error, /nombre de usuario o correo/);
});

test("authentication failures use the selected language and distinguish an already-created account", async () => {
  let failure = "database";
  const sql = (strings) => Promise.resolve(strings.join("?").includes("password_hash") && strings.join("?").includes("SELECT")
    ? [{ id: "id", passwordHash: "hash" }] : []);
  sql.transaction = (queries) => Promise.all(queries);
  const actions = loadModule("app/actions/auth.ts", {
    "node:crypto": { randomUUID: () => "id" },
    "next/navigation": { redirect: () => { throw new Error("redirect"); } },
    "@/lib/auth": { createSession: async () => { throw new Error("session unavailable"); }, deleteCurrentSession: async () => {} },
    "@/lib/db": { getSql: () => { if (failure === "database") throw new Error("database unavailable"); return sql; } },
    "@/lib/password": { hashSecret: async () => "hash", verifySecret: async () => true },
    "@/lib/site-analytics": { attributeSignup: async () => {} },
    "@/lib/start-page": { getUserStartPage: async () => "/dashboard" },
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
    "@/lib/connected-lives-invitations": {
      getConnectedLivesInvitationFromCookie: async () => null,
      linkConnectedLivesInvitationToUser: async () => ({ status: "none" }),
    },
    "@/lib/locales/connected-lives-invitation": loadModule("lib/locales/connected-lives-invitation.ts"),
    "@/lib/locales/auth": loadModule("lib/locales/auth.ts"),
    "@/lib/locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts", {}),
    "@/lib/account-validation": loadModule("lib/account-validation.ts"),
    "@/lib/family-calendar": loadModule("lib/family-calendar.ts"),
  });
  const signup = new FormData();
  for (const [key, value] of Object.entries({
    firstName: "Jane", lastName: "Doe", email: "jane@example.test", username: "jane_doe",
    password: "password1", confirmPassword: "password1", displayStyle: "full-name",
    membership: "free", discoverability: "private", visibilityAcknowledgment: "on", terms: "on",
  })) signup.set(key, value);
  const login = new FormData();
  login.set("identifier", "jane_doe");
  login.set("password", "password1");
  assert.match((await actions.signupAction({}, signup)).error, /No pudimos completar tu registro/);
  assert.match((await actions.loginAction({}, login)).error, /No pudimos iniciar tu sesión/);
  failure = "session";
  assert.match((await actions.signupAction({}, signup)).error, /Tu cuenta se creó.*Inicia sesión/);
  assert.match((await actions.loginAction({}, login)).error, /No pudimos iniciar tu sesión/);
});
