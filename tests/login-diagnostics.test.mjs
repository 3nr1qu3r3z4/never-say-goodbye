import assert from "node:assert/strict";
import * as crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { NeonDbError } from "@neondatabase/serverless";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies, extras = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports, Error, TypeError, RangeError, Date,
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
    ...extras,
  });
  return exports;
}

const diagnostics = loadModule("lib/login-diagnostics.ts", {
  "server-only": {},
  "@neondatabase/serverless": { NeonDbError },
});

function databaseError(message, code) {
  const error = new NeonDbError(message);
  error.code = code;
  return error;
}

function harness(failingOperation, failure) {
  const logs = [];
  const sql = async () => {
    if (failingOperation === "lookup-user") throw failure;
    return [{ id: "private-user", email: "private@example.test", passwordHash: "private-hash" }];
  };
  const actions = loadModule("app/actions/auth.ts", {
    "node:crypto": crypto,
    "next/navigation": { redirect: (url) => { throw new Error(`REDIRECT:${url}`); } },
    "@/lib/auth": {
      createSession: async (_id, onOperation) => {
        onOperation("check-inactivity-schema");
        if (failingOperation === "check-inactivity-schema") throw failure;
        onOperation("persist-session");
        if (failingOperation === "persist-session") throw failure;
      },
      deleteCurrentSession: async () => {},
    },
    "@/lib/db": { getSql: () => {
      if (failingOperation === "database-configuration") throw failure;
      return sql;
    } },
    "@/lib/password": { hashSecret: async () => "", verifySecret: async () => {
      if (failingOperation === "verify-password") throw failure;
      return failingOperation !== "invalid-password";
    } },
    "@/lib/account-validation": loadModule("lib/account-validation.ts", {}),
    "@/lib/site-analytics": {},
    "@/lib/start-page": { getUserStartPage: async (_id, client) => {
      if (client !== sql) throw new Error("Sign-in must reuse the database client.");
      if (failingOperation === "load-start-page") throw failure;
      return "/dashboard";
    } },
    "@/lib/family-calendar": {},
    "@/lib/request-language": { getGuestLanguage: async () => "en" },
    "@/lib/locales/auth": loadModule("lib/locales/auth.ts", {}),
    "@/lib/locales/legacy-tree": {},
    "@/lib/connected-lives-invitations": { linkConnectedLivesInvitationToUser: async () => {
      if (failingOperation === "link-invitation") throw failure;
      return { status: "none" };
    } },
    "@/lib/locales/connected-lives-invitation": {},
    "@/lib/login-diagnostics": diagnostics,
  }, { console: { error: (...args) => logs.push(args) } });
  const form = new FormData();
  form.set("identifier", "private@example.test");
  form.set("password", "private-password");
  return { actions, form, logs };
}

test("login diagnostics identify the failed operation and safe schema details", async () => {
  for (const [operation, message, code, expectedMessage] of [
    ["database-configuration", "connection failed", "08001", "Database connection could not be established."],
    ["lookup-user", 'relation "users" does not exist', "42P01", "Required database relation users does not exist."],
    ["verify-password", "permission denied", "42501", "Database permission was denied."],
    ["link-invitation", "permission denied", "42501", "Database permission was denied."],
    ["load-start-page", 'column "default_start_page" does not exist', "42703", "Required database column default_start_page does not exist."],
    ["check-inactivity-schema", "permission denied", "42501", "Database permission was denied."],
    ["persist-session", 'relation "sessions" does not exist', "42P01", "Required database relation sessions does not exist."],
  ]) {
    const { actions, form, logs } = harness(operation, databaseError(message, code));
    const result = await actions.loginAction({}, form);
    assert.match(result.error, /could not sign you in/i);
    assert.equal(logs.length, 1);
    assert.equal(logs[0][1].operation, operation);
    assert.equal(logs[0][1].errorName, "NeonDbError");
    assert.equal(logs[0][1].sqlState, code);
    assert.equal(logs[0][1].message, expectedMessage);
  }
});

test("diagnostics never log untrusted error details or account data", async () => {
  const privateValues = [
    "private@example.test", "private-password", "private-hash", "private-user",
    "postgres://private-user:private-password@private-host/private-db", "session-token-secret",
  ];
  const error = databaseError(`column "${privateValues.join(" ")}" does not exist`, "42703");
  error.detail = privateValues.join(" ");
  error.hint = privateValues.join(" ");
  error.sourceError = new Error(privateValues.join(" "));
  const { actions, form, logs } = harness("lookup-user", error);
  await actions.loginAction({}, form);
  assert.equal(logs[0][1].message, "A required database column does not exist.");
  const logged = JSON.stringify(logs);
  for (const privateValue of privateValues) assert.ok(!logged.includes(privateValue), privateValue);

  const unknown = new Error(privateValues.join(" "));
  unknown.name = privateValues.join(" ");
  const details = diagnostics.loginFailureDetails(unknown);
  assert.equal(details.errorName, "Error");
  assert.ok(!JSON.stringify(details).includes("private-"));
  assert.equal(diagnostics.loginFailureDetails(databaseError(privateValues.join(" "), undefined)).sqlState, null);
});

test("known connection failures are categorized without logging hostnames", () => {
  const error = databaseError("connection to private-host failed", undefined);
  error.sourceError = new Error("private-host", { cause: { code: "ENOTFOUND", hostname: "private-host" } });
  const details = diagnostics.loginFailureDetails(error);
  assert.equal(details.message, "Database host could not be resolved.");
  assert.ok(!JSON.stringify(details).includes("private-host"));
});

test("session diagnostics distinguish the schema check from the session transaction", async () => {
  let failure = "";
  const operations = [];
  const sql = (strings) => {
    if (strings.join("").includes("to_regprocedure")) {
      if (failure === "check-inactivity-schema") throw new Error("private");
      return Promise.resolve([{ ready: false }]);
    }
    return {};
  };
  sql.transaction = async () => {
    if (failure === "persist-session") throw new Error("private");
  };
  const auth = loadModule("lib/auth.ts", {
    "server-only": {},
    "node:crypto": crypto,
    react: { cache: (fn) => fn },
    "next/headers": { cookies: async () => ({ set() {} }), headers: async () => ({}) },
    "next/navigation": {},
    "@/lib/db": { getSql: () => sql },
  }, { process: { env: {} } });

  for (const expected of ["check-inactivity-schema", "persist-session"]) {
    operations.length = 0;
    failure = expected;
    await assert.rejects(auth.createSession("private-user", (operation) => operations.push(operation)));
    assert.equal(operations.at(-1), expected);
  }
  operations.length = 0;
  failure = "";
  await auth.createSession("private-user", (operation) => operations.push(operation));
  assert.equal(operations.join(","), "check-inactivity-schema,persist-session,set-session-cookie");
});

test("successful sign-in still redirects without logging", async () => {
  const { actions, form, logs } = harness("", null);
  await assert.rejects(actions.loginAction({}, form), /REDIRECT:\/dashboard/);
  assert.equal(logs.length, 0);
});

test("incorrect credentials retain their existing response without diagnostic logging", async () => {
  const { actions, form, logs } = harness("invalid-password", null);
  const result = await actions.loginAction({}, form);
  assert.match(result.error, /username, email, or password is not correct/i);
  assert.equal(logs.length, 0);
});
