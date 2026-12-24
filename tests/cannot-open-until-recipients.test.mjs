import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import * as crypto from "node:crypto";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function timeZoneMessages() {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "lib", "locales", "account-time-zone.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports });
  return exports;
}

function claimMessages() {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "lib", "locales", "cannot-open-until.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports });
  return exports;
}

function ownerMessages() {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "lib", "locales", "cannot-open-until-owner.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports });
  return exports;
}

test("preview access is limited to explicit accounts while public rollout is off", () => {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "lib", "cannot-open-until.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  const env = {
    CANNOT_OPEN_UNTIL_PREVIEW_USER_IDS: " founder, recipient, , ",
    CANNOT_OPEN_UNTIL_EXISTING_USER_IDS: " existing, , ",
  };
  vm.runInNewContext(code, { exports, process: { env }, require: (name) => {
    if (name === "server-only") return {};
    if (name === "@/lib/db") return {};
    throw new Error(`Unexpected import: ${name}`);
  } });
  assert.equal(exports.cannotOpenUntilEnabled("founder"), true);
  assert.equal(exports.cannotOpenUntilEnabled("recipient"), true);
  assert.equal(exports.cannotOpenUntilEnabled("existing"), true);
  assert.equal(exports.cannotOpenUntilPreviewEnabled("existing"), false);
  assert.equal(exports.cannotOpenUntilEnabled("other"), false);
  assert.equal(exports.cannotOpenUntilEnabled(""), false);
  assert.equal(exports.cannotOpenUntilEnabled(), false);
  env.CANNOT_OPEN_UNTIL_EXISTING_USER_IDS = "";
  assert.equal(exports.cannotOpenUntilEnabled("existing"), false);
  assert.equal(exports.cannotOpenUntilEnabled("founder"), true);
  env.CANNOT_OPEN_UNTIL_ENABLED = "true";
  assert.equal(exports.cannotOpenUntilEnabled("other"), true);
});

test("restricted actions distinguish sign-in from approved-account access", async () => {
  let user = null;
  const dependencies = {
    "node:crypto": crypto,
    "next/cache": { revalidatePath() {} },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/db": { getSql: () => { throw new Error("Unexpected database access"); } },
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
    "@/lib/personal-moments-enabled": { personalMomentSendingEnabled: () => false },
    "@/lib/profile-photo": { validatePhoto: (photo) => photo },
    "@/lib/password": { hashSecret: async () => "hash" },
    "@/lib/time-capsule-schedule": {},
    "@/lib/membership-quota": { membershipQuotaError: () => null },
    "@/lib/request-language": { getGuestLanguage: async () => "en" },
    "@/lib/locales/cannot-open-until": claimMessages(),
    "@/lib/locales/cannot-open-until-owner": ownerMessages(),
  };
  function load(file) {
    const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText;
    const exports = {};
    vm.runInNewContext(code, { exports, require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    } });
    return exports;
  }
  const actions = load("app\\actions\\cannot-open-until.ts");
  const creator = load("lib\\moment-actions.ts");
  const functions = [
    () => creator.getTimeCapsuleRecipients(),
    ...["activateTimeCapsule", "reassignTimeCapsule", "createClaimLink",
      "requestTimeCapsuleClaim", "decideTimeCapsuleClaim", "releaseTimeCapsule",
      "deleteTimeCapsule", "saveTimeCapsuleContent"].map((name) => () => actions[name]({}, new FormData())),
  ];
  for (const action of functions) {
    user = null;
    assert.match((await action()).error, /Sign in/);
    user = { id: "unapproved", preferredLanguage: "en" };
    assert.match((await action()).error, /currently limited to approved accounts/);
  }
});

test("claim responses use the guest or account language without changing claim validation", async () => {
  let user = null;
  let allowed = true;
  let rows = [];
  const dependencies = {
    "node:crypto": crypto,
    "next/cache": { revalidatePath() {} },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/db": { getSql: () => async () => rows },
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => allowed },
    "@/lib/profile-photo": {},
    "@/lib/membership-quota": {},
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
    "@/lib/locales/cannot-open-until": claimMessages(),
    "@/lib/locales/cannot-open-until-owner": ownerMessages(),
  };
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "app", "actions", "cannot-open-until.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  const form = new FormData();
  assert.match((await exports.requestTimeCapsuleClaim({}, form)).error, /Inicia sesión/);
  user = { id: "recipient", preferredLanguage: "es" };
  allowed = false;
  assert.match((await exports.requestTimeCapsuleClaim({}, form)).error, /cuentas aprobadas/);
  allowed = true;
  assert.match((await exports.requestTimeCapsuleClaim({}, form)).error, /no es válido/);
  form.set("token", "a".repeat(43));
  assert.match((await exports.requestTimeCapsuleClaim({}, form)).error, /no es válido/);
  rows = [{ id: "claim" }];
  assert.match((await exports.requestTimeCapsuleClaim({}, form)).success, /Se envió tu solicitud/);
  user.preferredLanguage = "en";
  assert.match((await exports.requestTimeCapsuleClaim({}, form)).success, /Your request was sent/);
});

test("claim page and form localize metadata and signed-in and guest content", async () => {
  let user = null;
  const dependencies = {
    "react/jsx-runtime": jsxRuntime,
    react: {
      useActionState: () => [{}, () => {}, false],
      useEffect: () => {},
      useSyncExternalStore: () => "token",
    },
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => true },
    "@/lib/request-language": { getRequestLanguage: async () => user?.preferredLanguage ?? "es" },
    "@/lib/locales/cannot-open-until": claimMessages(),
    "@/app/actions/cannot-open-until": { requestTimeCapsuleClaim: async () => ({}) },
  };
  const load = (file) => {
    const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    const exports = {};
    vm.runInNewContext(code, { exports, require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    } });
    return exports;
  };
  dependencies["./claim-form"] = load("app\\cannot-open-until\\claim\\claim-form.tsx");
  const page = load("app\\cannot-open-until\\claim\\page.tsx");
  const metadata = await page.generateMetadata();
  assert.match(metadata.title, /Reclamar un momento/);
  assert.equal(metadata.openGraph.title, metadata.title);
  assert.equal(metadata.twitter.description, metadata.description);
  assert.match(renderToStaticMarkup(await page.default()), /Inicia sesión o crea una cuenta/);
  user = { id: "recipient", preferredLanguage: "en" };
  assert.match(renderToStaticMarkup(await page.default()), /Request this Moment using your account/);
  user.preferredLanguage = "es";
  assert.match(renderToStaticMarkup(await page.default()), /Solicitar reclamación/);
});

test("recipient inbox localizes populated, empty, time-zone and metadata states", async () => {
  const scheduleCode = ts.transpileModule(fs.readFileSync(path.join(root, "lib", "time-capsule-schedule.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const schedule = {};
  vm.runInNewContext(scheduleCode, { exports: schedule, Date, Intl, Number, RangeError });
  let moments = [];
  const user = { id: "recipient", preferredLanguage: "es", timeZone: "America/New_York" };
  const dependencies = {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { requireUser: async () => user },
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => true, getReceivedTimeCapsules: async () => moments },
    "@/lib/time-capsule-schedule": schedule,
    "@/lib/moment-card-style": { restrictedMomentBorder: "border" },
    "@/lib/request-language": { getRequestLanguage: async () => user.preferredLanguage },
    "@/lib/locales/cannot-open-until": claimMessages(),
  };
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "app", "cannot-open-until", "inbox", "page.tsx"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  const metadata = await exports.generateMetadata();
  assert.match(metadata.title, /Momentos Cannot Open Until™ recibidos/);
  assert.equal(metadata.openGraph.title, metadata.title);
  assert.equal(metadata.twitter.description, metadata.description);
  assert.match(renderToStaticMarkup(await exports.default()), /No tienes momentos/);
  moments = [
    { id: "1", title: "Original title", sender: "Alex", released: false, unlockAt: "2099-12-25T13:00:00.000Z" },
    { id: "2", title: "Other", sender: "Taylor", released: true, unlockAt: "2099-12-25T13:00:00.000Z" },
  ];
  const html = renderToStaticMarkup(await exports.default());
  assert.match(html, /Original title/);
  assert.match(html, /De Alex/);
  assert.match(html, /Bloqueado/);
  assert.match(html, /Liberado/);
  assert.match(html, /25 de diciembre de 2099/);
  user.timeZone = null;
  assert.match(renderToStaticMarkup(await exports.default()), /Hora local no disponible/);
  user.preferredLanguage = "en";
  user.timeZone = "America/New_York";
  assert.match(renderToStaticMarkup(await exports.default()), /December 25, 2099 at 8:00 AM/);
});

test("custom delays and displayed times use the approved limits and time zone", () => {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "lib", "time-capsule-schedule.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, Date, Intl, Number, RangeError });
  assert.equal(exports.timeCapsuleDelayMinutes("1", "minutes"), 1);
  assert.equal(exports.timeCapsuleDelayMinutes("365", "days"), 525600);
  assert.equal(exports.timeCapsuleDelayMinutes("366", "days"), null);
  assert.equal(exports.timeCapsuleDelayMinutes("1.5", "hours"), null);
  assert.equal(exports.timeCapsuleDelayMinutes("0", "minutes"), null);
  assert.match(exports.formatTimeCapsuleInstant("2099-12-25T13:00:00.000Z", "America/New_York"), /December 25, 2099 at 8:00 AM/);
  assert.equal(exports.formatTimeCapsuleInstant("2099-12-25T13:00:00.000Z", "Not/A_Zone"), null);
});

test("account local time is detected automatically and updated only when requested", async () => {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "app", "account-time-zone.tsx"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const states = [], calls = [];
  let index = 0, timer, refreshes = 0;
  const jsx = (type, props) => ({ type, props });
  const exports = {};
  const deps = {
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
    react: {
      useState(initial) {
        const i = index++;
        if (!(i in states)) states[i] = initial;
        return [states[i], (value) => { states[i] = value; }];
      },
      useCallback: (callback) => callback,
      useEffect: (effect) => { effect(); },
    },
    "next/navigation": { useRouter: () => ({ refresh: () => { refreshes++; } }) },
    "@/app/actions/account-time-zone": { saveAccountTimeZone: async (zone, replace) => {
      calls.push([zone, replace]);
      return { timeZone: zone };
    } },
    "@/lib/locales/account-time-zone": timeZoneMessages(),
  };
  vm.runInNewContext(code, { exports,
    Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: "America/New_York" }) }) },
    window: { setTimeout: (callback) => { timer = callback; return 1; }, clearTimeout() {} },
    require: (name) => {
      if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
      return deps[name];
    },
  });
  const render = (initialize, language = "en") => { index = 0; return exports.default({ initialize, language }); };
  assert.equal(render(true), null);
  timer();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, [["America/New_York", false]]);
  assert.equal(refreshes, 1);
  const profile = render(false);
  const button = profile.props.children.find((child) => child?.type === "button");
  button.props.onClick();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls[1], ["America/New_York", true]);
  assert.match(states[0], /Existing schedules stay the same/);
  const spanish = render(false, "es");
  assert.match(spanish.props.children[0].props.children, /horarios existentes no cambiarán/);
  assert.match(spanish.props.children.find((child) => child?.type === "button").props.children, /hora local de este dispositivo/);
});

test("local time errors follow account language without accepting a language override", async () => {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "app", "actions", "account-time-zone.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  let user = { id: "owner", preferredLanguage: "es" };
  let queries = 0;
  const deps = {
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/db": { getSql: () => async () => { queries++; return []; } },
    "@/lib/locales/account-time-zone": timeZoneMessages(),
  };
  vm.runInNewContext(code, { exports, require: (name) => deps[name] });
  assert.match((await exports.saveAccountTimeZone("", true, "en")).error, /No pudimos detectar/);
  assert.equal(queries, 0);
  assert.match((await exports.saveAccountTimeZone("UTC", true, "en")).error, /Comunícate con soporte/);
  user = null;
  assert.match((await exports.saveAccountTimeZone("UTC", true, "es")).error, /Inicia sesión/);
  assert.equal(queries, 1);
});

test("deployment status checks account access and reports missing migrations", async () => {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "app", "cannot-open-until", "preview", "page.tsx"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  let allowed = false;
  let language = "en";
  let versions = ["030_cannot_open_until", "031_cannot_open_until_media", "032_cannot_open_until_commit_guard"];
  const exports = {};
  const deps = {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { requireUser: async () => ({ id: "founder", preferredLanguage: language }) },
    "@/lib/cannot-open-until": { cannotOpenUntilPreviewEnabled: (id) => allowed && id === "founder" },
    "@/lib/db": { getSql: () => async () => versions.map((version) => ({ version })) },
    "@/lib/request-language": { getRequestLanguage: async () => language },
    "@/lib/locales/cannot-open-until": claimMessages(),
  };
  vm.runInNewContext(code, { exports, process: { env: {} }, require: (name) => {
    if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
    return deps[name];
  } });
  await assert.rejects(exports.default(), /not found/);
  allowed = true;
  let html = renderToStaticMarkup(await exports.default());
  assert.match(html, /033_time_capsule_recipients: Missing/);
  assert.doesNotMatch(html, /Create a Moment/);
  versions = [...versions, "033_time_capsule_recipients", "034_time_capsule_opening_time", "044_account_time_zone"];
  html = renderToStaticMarkup(await exports.default());
  assert.match(html, /033_time_capsule_recipients: Installed/);
  assert.match(html, /Public rollout: disabled/);
  assert.match(html, /Cannot Open Until™ Deployment Status/);
  assert.doesNotMatch(html, /preview/i);
  assert.match(html, /Create a Moment/);
  language = "es";
  html = renderToStaticMarkup(await exports.default());
  assert.match(html, /Lanzamiento público: desactivado/);
  assert.match(html, /033_time_capsule_recipients: Instalada/);
  assert.match(html, /Bandeja de destinatarios/);
  const metadata = await exports.generateMetadata();
  assert.match(metadata.title, /Estado de implementación/);
  assert.equal(metadata.openGraph.title, metadata.title);
  assert.equal(metadata.twitter.description, metadata.description);
  versions = [];
  assert.match(renderToStaticMarkup(await exports.default()), /Instala las migraciones faltantes/);
});

test("intended recipients receive locked Moments and claims require owner approval", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    for (const file of fs.readdirSync(path.join(root, "db", "migrations")).filter((name) => /^\d+_.+\.sql$/.test(name) && name < "033_").sort()) {
      await db.exec(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"));
    }
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, discoverability, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', 'searchable', '2026', '2026'),
        ('recipient', 'recipient@example.test', 'hash', 'Recipient', 'Test', 'Recipient', 'full-name', 'free', 'searchable', '2026', '2026'),
        ('other', 'other@example.test', 'hash', 'Other', 'Test', 'Other', 'full-name', 'free', 'searchable', '2026', '2026'),
        ('legacy-recipient', 'legacy@example.test', 'hash', 'Legacy', 'Test', 'Legacy', 'full-name', 'free', 'searchable', '2026', '2026'),
        ('hidden', 'hidden@example.test', 'hash', 'Hidden', 'Test', 'Hidden', 'full-name', 'free', 'private', '2026', '2026');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('tree', 'owner', 'owner', '2026');
      INSERT INTO future_moment_makers (id, owner_user_id, legacy_tree_id, name, relationship, created_at, updated_at)
      VALUES ('future', 'owner', 'tree', 'Future', 'Child', '2026', '2026');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('placeholder', 'tree', 'owner', 'Placeholder', 'Child', '2026', '2026');
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('legacy-connection', 'owner', 'legacy-recipient', 'Legacy', 'Family', 'accepted', '2026', '2026');
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      VALUES ('legacy-active', 'owner', 'cannot-open-until', 'Existing', 'Preserved', 'private', '2026', '2026');
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('legacy-active', 'active', 'legacy-recipient', 'legacy-connection', '2099-01-01', 'UTC', '2099-01-01', clock_timestamp());
    `);
    const recipientMigration = fs.readFileSync(path.join(root, "db", "migrations", "033_time_capsule_recipients.sql"), "utf8");
    await db.exec(recipientMigration);
    await db.exec(recipientMigration);
    const timeMigration = fs.readFileSync(path.join(root, "db", "migrations", "034_time_capsule_opening_time.sql"), "utf8");
    await db.exec(timeMigration);
    await db.exec(timeMigration);
    const accountTimeMigration = fs.readFileSync(path.join(root, "db", "migrations", "044_account_time_zone.sql"), "utf8");
    await db.exec(accountTimeMigration);
    await db.exec(accountTimeMigration);
    // Current recipient selection also expects columns added by migrations 085 and 086.
    await db.exec("ALTER TABLE family_placeholders ADD COLUMN detached_honored_life BOOLEAN NOT NULL DEFAULT FALSE, ADD COLUMN anonymized_tree_member BOOLEAN NOT NULL DEFAULT FALSE");
    await db.exec("UPDATE users SET time_zone = 'UTC'");
    const sql = (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return { text, values, then: (resolve, reject) => db.query(text, values).then((result) => result.rows).then(resolve, reject) };
    };
    sql.transaction = (queries) => db.transaction(async (tx) => {
      const results = [];
      for (const query of queries) results.push((await tx.query(query.text, query.values)).rows);
      return results;
    });
    const load = (file, deps, environment = {}) => {
      const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS },
      }).outputText;
      const exports = {};
      vm.runInNewContext(code, { exports, process: { env: environment }, Date, Buffer, Error, console,
        require: (name) => {
          if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
          return deps[name];
        },
      });
      return exports;
    };
    let viewer = "owner";
    const env = { CANNOT_OPEN_UNTIL_PREVIEW_USER_IDS: "owner, recipient, other, legacy-recipient" };
    const access = load("lib\\cannot-open-until.ts", { "server-only": {}, "@/lib/db": { getSql: () => sql } }, env);
    assert.equal(access.cannotOpenUntilEnabled("owner"), true);
    assert.equal(access.cannotOpenUntilEnabled("hidden"), false);
    assert.equal(access.cannotOpenUntilEnabled(), false);
    assert.equal(await access.getReceivedTimeCapsule("hidden", "legacy-active"), null);
    const common = { "@/lib/auth": { getCurrentUser: async () => ({
      id: viewer, preferredLanguage: "en", timeZone: (await db.query("SELECT time_zone FROM users WHERE id = $1", [viewer])).rows[0].time_zone,
    }) }, "@/lib/db": { getSql: () => sql } };
    common["@/lib/membership-quota"] = { membershipQuotaError: () => null };
    const creator = load("lib\\moment-actions.ts", {
      ...common, "node:crypto": crypto, "@/lib/password": { hashSecret: async () => "hash" },
      "@/lib/profile-photo": { validatePhoto: (photo) => photo }, "@/lib/cannot-open-until": access,
      "@/lib/personal-moments-enabled": { personalMomentSendingEnabled: () => false },
      "@/lib/time-capsule-schedule": load("lib\\time-capsule-schedule.ts", {}),
    });
    const actions = load("app\\actions\\cannot-open-until.ts", {
      ...common, "node:crypto": crypto, "next/cache": { revalidatePath() {} },
      "@/lib/cannot-open-until": access, "@/lib/profile-photo": { validatePhoto: (photo) => photo },
      "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/locales/cannot-open-until": claimMessages(),
      "@/lib/locales/cannot-open-until-owner": ownerMessages(),
    });
    const accountTime = load("app\\actions\\account-time-zone.ts", { ...common, "@/lib/locales/account-time-zone": timeZoneMessages() });
    await db.exec("UPDATE users SET time_zone = NULL WHERE id = 'owner'");
    assert.ok((await accountTime.saveAccountTimeZone("Not/A_Zone", false)).error);
    assert.equal((await accountTime.saveAccountTimeZone("America/Los_Angeles", false)).timeZone, "America/Los_Angeles");
    assert.equal((await accountTime.saveAccountTimeZone("UTC", false)).timeZone, "America/Los_Angeles");
    assert.equal((await accountTime.saveAccountTimeZone("UTC", true)).timeZone, "UTC");
    await assert.rejects(db.query("SELECT lock_account_time_zone('owner', 'America/Los_Angeles')"), /Account time zone changed/);
    const form = (data) => {
      const result = new FormData();
      for (const [key, value] of Object.entries(data)) result.set(key, value);
      return result;
    };
    const available = await creator.getTimeCapsuleRecipients();
    assert.equal(available.future[0].id, "future");
    assert.equal(available.placeholders[0].id, "placeholder");
    await db.exec(`
      ALTER TABLE future_moment_makers ALTER COLUMN owner_user_id DROP NOT NULL;
      ALTER TABLE family_placeholders ALTER COLUMN created_by_user_id DROP NOT NULL;
      UPDATE future_moment_makers SET owner_user_id = NULL WHERE id = 'future';
      INSERT INTO family_placeholders
        (id, legacy_tree_id, name, relationship, anonymized_tree_member, created_at, updated_at)
      VALUES ('anonymous', 'tree', 'Former family member', 'Family', TRUE, '2026', '2026');
    `);
    const retained = await creator.getTimeCapsuleRecipients();
    assert.equal(retained.future[0].id, "future");
    assert.equal(retained.placeholders.some((person) => person.id === "anonymous"), false);
    assert.equal((await creator.getFamilyPlaceholders()).some((person) => person.id === "anonymous"), false);
    await db.exec("UPDATE future_moment_makers SET owner_user_id = 'owner' WHERE id = 'future'");
    assert.equal((await access.getReceivedTimeCapsule("legacy-recipient", "legacy-active")).title, "Existing");
    viewer = "hidden";
    assert.ok((await creator.getTimeCapsuleRecipients()).error);
    assert.ok((await actions.createClaimLink({}, form({ id: "legacy-active" }))).error);
    viewer = "owner";
    assert.deepEqual((await db.query("SELECT recipient_kind, intended_user_id FROM cannot_open_until_settings WHERE moment_id = 'legacy-active'")).rows[0],
      { recipient_kind: "current", intended_user_id: "legacy-recipient" });
    const send = async (kind, id, title, overrides = {}) => {
      const result = await creator.publishMoment("cannot-open-until", "", {
        title, story: "PRIVATE STORY", tags: "", content: ["written"], attachmentNames: {}, photoData: "",
        videoUploadId: "", audioUploadId: "", writtenMessage: "PRIVATE MESSAGE", audience: "private",
        accessCodeRequired: false, accessCode: "", releaseKind: "date", releaseDate: "2099-01-01",
        occasion: "", customOccasionDate: "", recipientName: "", relationship: "", createRecipient: false,
        familyPlaceholderId: "", timeCapsuleRecipientKind: kind, timeCapsuleRecipientId: id, releaseTimezone: "UTC",
        ...overrides,
      });
      if (result.error) return result;
      const rows = await db.query("SELECT id FROM moments WHERE title = $1", [title]);
      return rows.rows[0].id;
    };
    assert.ok((await send("current", "hidden", "Hidden")).error);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM moments WHERE title = 'Hidden'")).rows[0].n, 0);
    viewer = "other";
    assert.ok((await send("future", "future", "Unauthorized future")).error);
    assert.ok((await send("placeholder", "placeholder", "Unauthorized placeholder")).error);
    viewer = "owner";
    await db.exec("UPDATE users SET time_zone = 'America/New_York' WHERE id = 'owner'");
    const exact = await send("current", "recipient", "Specific time", {
      releaseDate: "2099-12-25", releaseTime: "08:00", releaseTimezone: "America/New_York",
    });
    const exactLocked = await access.getReceivedTimeCapsule("recipient", exact);
    assert.equal(exactLocked.unlockAt, "2099-12-25T13:00:00.000Z");
    assert.equal(exactLocked.releaseDate, "2099-12-25");
    assert.equal(exactLocked.released, false);
    await db.exec("UPDATE users SET time_zone = 'Asia/Kathmandu' WHERE id = 'owner'");
    const nepal = await send("current", "recipient", "Nepal time", {
      releaseDate: "2099-12-25", releaseTime: "08:00", releaseTimezone: "Asia/Kathmandu",
    });
    assert.equal((await access.getReceivedTimeCapsule("recipient", nepal)).unlockAt, "2099-12-25T02:15:00.000Z");

    await db.exec("UPDATE users SET time_zone = 'UTC' WHERE id = 'owner'");
    const delayed = await send("current", "recipient", "Delay", {
      timeCapsuleReleaseMode: "delay", delayAmount: "15", delayUnit: "minutes", releaseDate: "",
    });
    const [delay] = (await db.query(`SELECT unlock_at::text AS opening,
      to_char(unlock_at AT TIME ZONE release_timezone, 'YYYY-MM-DD') AS day,
      to_char(unlock_at AT TIME ZONE release_timezone, 'HH24:MI') AS time,
      EXTRACT(EPOCH FROM unlock_at - reviewed_at) AS seconds
      FROM cannot_open_until_settings WHERE moment_id = $1`, [delayed])).rows;
    assert.ok(Number(delay.seconds) > 895 && Number(delay.seconds) <= 900);
    assert.equal((await access.getReceivedTimeCapsule("recipient", delayed)).released, false);
    assert.ok((await actions.activateTimeCapsule({}, form({
      id: delayed, recipient: "current:recipient", date: delay.day, time: delay.time, accountTimeZone: "UTC",
    }))).success);
    assert.equal((await db.query("SELECT unlock_at::text AS opening FROM cannot_open_until_settings WHERE moment_id = $1", [delayed])).rows[0].opening, delay.opening);
    await db.exec("UPDATE users SET time_zone = 'America/New_York' WHERE id = 'owner'");
    const [local] = (await db.query(`SELECT
      to_char(unlock_at AT TIME ZONE 'America/New_York', 'YYYY-MM-DD') AS day,
      to_char(unlock_at AT TIME ZONE 'America/New_York', 'HH24:MI') AS time
      FROM cannot_open_until_settings WHERE moment_id = $1`, [delayed])).rows;
    assert.ok((await actions.activateTimeCapsule({}, form({
      id: delayed, recipient: "current:recipient", date: local.day, time: local.time, accountTimeZone: "UTC",
    }))).error);
    assert.ok((await actions.activateTimeCapsule({}, form({
      id: delayed, recipient: "current:recipient", date: local.day, time: local.time, accountTimeZone: "America/New_York",
    }))).success);
    assert.equal((await db.query("SELECT unlock_at::text AS opening FROM cannot_open_until_settings WHERE moment_id = $1", [delayed])).rows[0].opening, delay.opening);
    await db.exec("UPDATE users SET time_zone = 'UTC' WHERE id = 'owner'");
    await assert.rejects(db.query("SELECT activate_recipient_time_capsule('owner', $1, 'current', 'recipient', NULL::date, 'UTC', NULL::time, 60)", [delayed]), /valid delay/);
    for (const [amount, unit, expected] of [["1", "minutes", 60], ["365", "days", 31536000]]) {
      const id = await send("current", "recipient", `Delay ${amount} ${unit}`, {
        timeCapsuleReleaseMode: "delay", delayAmount: amount, delayUnit: unit, releaseDate: "",
      });
      const [{ seconds }] = (await db.query("SELECT EXTRACT(EPOCH FROM unlock_at - reviewed_at) AS seconds FROM cannot_open_until_settings WHERE moment_id = $1", [id])).rows;
      assert.ok(Number(seconds) > expected - 5 && Number(seconds) <= expected);
    }
    assert.ok((await send("current", "recipient", "Zero delay", {
      timeCapsuleReleaseMode: "delay", delayAmount: "0", delayUnit: "minutes",
    })).error);
    assert.ok((await send("current", "recipient", "Excessive delay", {
      timeCapsuleReleaseMode: "delay", delayAmount: "366", delayUnit: "days",
    })).error);
    assert.ok((await send("current", "recipient", "Fractional delay", {
      timeCapsuleReleaseMode: "delay", delayAmount: "1.5", delayUnit: "hours",
    })).error);
    const firstMarch = new Date(Date.UTC(2099, 2, 1)).getUTCDay();
    const springDay = 1 + (7 - firstMarch) % 7 + 7;
    const firstNovember = new Date(Date.UTC(2099, 10, 1)).getUTCDay();
    const fallDay = 1 + (7 - firstNovember) % 7;
    await db.exec("UPDATE users SET time_zone = 'America/New_York' WHERE id = 'owner'");
    const spring = await send("current", "recipient", "Skipped time", {
      releaseDate: `2099-03-${String(springDay).padStart(2, "0")}`, releaseTime: "02:30", releaseTimezone: "America/New_York",
    });
    const fall = await send("current", "recipient", "Repeated time", {
      releaseDate: `2099-11-${String(fallDay).padStart(2, "0")}`, releaseTime: "01:30", releaseTimezone: "America/New_York",
    });
    assert.match(spring.error, /nearby time/);
    assert.match(fall.error, /nearby time/);
    assert.ok((await send("current", "recipient", "Bad time zone", {
      releaseTime: "08:00", releaseTimezone: "Not/A_Zone",
    })).error);

    await db.exec("UPDATE users SET time_zone = 'UTC' WHERE id = 'owner'");
    const current = await send("current", "recipient", "Current");
    const locked = await access.getReceivedTimeCapsule("recipient", current);
    assert.equal(locked.title, "Current");
    assert.equal(locked.sender, "Owner");
    assert.equal(locked.releaseDate, "2099-01-01");
    assert.equal(locked.released, false);
    assert.equal("story" in locked, false);
    assert.equal(await access.getAccessibleTimeCapsule("recipient", current), null);
    assert.equal(await access.getReceivedTimeCapsule("other", current), null);
    assert.ok((await actions.releaseTimeCapsule({}, form({ id: current }))).success);
    assert.equal((await access.getAccessibleTimeCapsule("recipient", current)).story, "PRIVATE STORY");
    env.CANNOT_OPEN_UNTIL_PREVIEW_USER_IDS = "owner, other, legacy-recipient";
    assert.equal(await access.getReceivedTimeCapsule("recipient", current), null);
    assert.equal(await access.getAccessibleTimeCapsule("recipient", current), null);
    env.CANNOT_OPEN_UNTIL_PREVIEW_USER_IDS = "owner, recipient, other, legacy-recipient";
    await assert.rejects(db.exec(`UPDATE cannot_open_until_settings SET intended_user_id = 'other', recipient_user_id = 'other' WHERE moment_id = '${current}'`), /cannot be changed/);

    const disconnected = await send("current", "recipient", "Disconnected");
    await db.exec(`INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'owner', 'recipient', 'Recipient', 'Family', 'accepted', '2026', '2026')`);
    await db.exec("UPDATE connected_lives SET status = 'declined' WHERE id = 'connection'");
    assert.equal(await access.getReceivedTimeCapsule("recipient", disconnected), null);
    assert.ok((await actions.activateTimeCapsule({}, form({ id: disconnected, recipient: "current:recipient", date: "2099-01-02", time: "00:00", accountTimeZone: "UTC" }))).success);
    assert.equal(await access.getReceivedTimeCapsule("recipient", disconnected), null);
    assert.ok((await actions.reassignTimeCapsule({}, form({ id: disconnected }))).success);
    assert.equal((await access.getReceivedTimeCapsule("recipient", disconnected)).released, false);

    const future = await send("future", "future", "Future");
    const queued = (await db.query("SELECT status, recipient_kind, future_recipient_id, recipient_user_id FROM cannot_open_until_settings WHERE moment_id = $1", [future])).rows[0];
    assert.equal(queued.status, "active");
    assert.equal(queued.recipient_kind, "future");
    assert.equal(queued.future_recipient_id, "future");
    assert.equal(queued.recipient_user_id, null);
    assert.equal(await access.getReceivedTimeCapsule("recipient", future), null);
    const link = await actions.createClaimLink({}, form({ id: future }));
    assert.ok(link.claimToken);
    viewer = "hidden";
    assert.ok((await actions.requestTimeCapsuleClaim({}, form({ token: link.claimToken }))).error);
    viewer = "recipient";
    assert.ok((await actions.requestTimeCapsuleClaim({}, form({ token: link.claimToken }))).success);
    assert.ok((await actions.requestTimeCapsuleClaim({}, form({ token: link.claimToken }))).error);
    assert.equal(await access.getReceivedTimeCapsule("recipient", future), null);
    const claim = (await db.query("SELECT id FROM cannot_open_until_claims WHERE moment_id = $1 AND status = 'pending'", [future])).rows[0].id;
    viewer = "other";
    assert.ok((await actions.decideTimeCapsuleClaim({}, form({ claim, decision: "approve" }))).error);
    viewer = "owner";
    assert.ok((await actions.decideTimeCapsuleClaim({}, form({ claim, decision: "approve" }))).success);
    assert.equal((await access.getReceivedTimeCapsule("recipient", future)).released, false);
    assert.equal(await access.getAccessibleTimeCapsule("recipient", future), null);
    assert.ok((await actions.releaseTimeCapsule({}, form({ id: future }))).success);
    assert.equal((await access.getAccessibleTimeCapsule("recipient", future)).story, "PRIVATE STORY");
    assert.equal((await db.query("SELECT user_id FROM moments WHERE id = $1", [future])).rows[0].user_id, "owner");

    const sameFuture = await send("future", "future", "Same future");
    const otherLink = await actions.createClaimLink({}, form({ id: sameFuture }));
    viewer = "other";
    assert.ok((await actions.requestTimeCapsuleClaim({}, form({ token: otherLink.claimToken }))).success);
    const otherClaim = (await db.query("SELECT id FROM cannot_open_until_claims WHERE moment_id = $1 AND status = 'pending'", [sameFuture])).rows[0].id;
    viewer = "owner";
    assert.match((await actions.decideTimeCapsuleClaim({}, form({ claim: otherClaim, decision: "approve" }))).error, /does not match/);
    assert.equal(await access.getReceivedTimeCapsule("other", sameFuture), null);

    const expiring = await send("future", "future", "Expiring link");
    const oldLink = await actions.createClaimLink({}, form({ id: expiring }));
    await db.query("UPDATE cannot_open_until_claims SET expires_at = clock_timestamp() - INTERVAL '1 second' WHERE moment_id = $1", [expiring]);
    viewer = "recipient";
    assert.ok((await actions.requestTimeCapsuleClaim({}, form({ token: oldLink.claimToken }))).error);
    viewer = "owner";
    const replacement = await actions.createClaimLink({}, form({ id: expiring }));
    assert.ok(replacement.claimToken);
    assert.ok((await actions.requestTimeCapsuleClaim({}, form({ token: replacement.claimToken }))).error);
    viewer = "recipient";
    assert.ok((await actions.requestTimeCapsuleClaim({}, form({ token: replacement.claimToken }))).success);
    viewer = "owner";

    const placeholder = await send("placeholder", "placeholder", "Placeholder");
    assert.ok((await actions.releaseTimeCapsule({}, form({ id: placeholder }))).success);
    const placeholderLink = await actions.createClaimLink({}, form({ id: placeholder }));
    viewer = "recipient";
    assert.ok((await actions.requestTimeCapsuleClaim({}, form({ token: placeholderLink.claimToken }))).success);
    const placeholderClaim = (await db.query("SELECT id FROM cannot_open_until_claims WHERE moment_id = $1 AND status = 'pending'", [placeholder])).rows[0].id;
    viewer = "owner";
    assert.ok((await actions.decideTimeCapsuleClaim({}, form({ claim: placeholderClaim, decision: "approve" }))).success);
    assert.equal((await access.getAccessibleTimeCapsule("recipient", placeholder)).story, "PRIVATE STORY");
    await db.exec(`UPDATE moments SET archived_at = CURRENT_TIMESTAMP WHERE id = '${placeholder}'`);
    assert.equal(await access.getAccessibleTimeCapsule("recipient", placeholder), null);
    await db.exec(`UPDATE moments SET archived_at = NULL WHERE id = '${placeholder}'`);
    assert.equal((await access.getAccessibleTimeCapsule("recipient", placeholder)).story, "PRIVATE STORY");
  } finally {
    await db.close();
  }
});

test("creation asks for an NSG recipient before content and does not present an attachment", () => {
  const load = (file, deps) => {
    const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    const exports = {};
    vm.runInNewContext(code, { exports, require: (name) => {
      if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
      return deps[name];
    } });
    return exports;
  };
  const types = load("lib\\moment-types.ts", {});
  const noop = async () => ({});
  const inactivityCopy = load("lib\\locales\\inactivity-release.ts", {});
  const inactivitySelection = load("app\\create-moment\\inactivity-selection.tsx", {
    react: React, "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "@/lib/locales/inactivity-release": inactivityCopy,
  });
  const editor = load("app\\create-moment\\moment-editor.tsx", {
    "./inactivity-selection": inactivitySelection, "@/lib/locales/inactivity-release": inactivityCopy,
    "@/app/more-moments-options": { default: () => null },
    "react/jsx-runtime": jsxRuntime, react: React,
    "@vercel/blob/client": { upload: noop }, "next/image": { default: () => null },
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { useRouter: () => ({ push() {} }) },
    "@/lib/moment-actions": { loadMomentDraft: noop, getFamilyPlaceholders: noop, getTimeCapsuleRecipients: noop, getPersonalMomentRecipients: noop, publishMoment: noop, saveMomentDraft: noop },
    "@/app/actions/family-tree": { searchFamilyMomentMakers: noop },
    "@/lib/moment-types": types, "@/lib/prepare-moment-photo": { prepareMomentPhoto: noop },
    "@/lib/personal-recipient-options": load("lib\\personal-recipient-options.ts", {}),
    "@/lib/time-capsule-schedule": load("lib\\time-capsule-schedule.ts", {}),
    "@/lib/locales/moment-editor": load("lib\\locales\\moment-editor.ts", {}),
    "@/lib/moment-video-actions": { beginMomentVideoUpload: noop, completeMomentVideoUpload: noop },
    "@/lib/moment-video": {}, "@/lib/moment-audio-actions": { beginMomentAudioUpload: noop, completeMomentAudioUpload: noop },
    "@/lib/moment-audio": {},
  });
  const html = renderToStaticMarkup(React.createElement(editor.default, { kind: "cannot-open-until", timeCapsuleEnabled: true }));
  const sharedSpanish = renderToStaticMarkup(React.createElement(editor.default, { kind: "shared", language: "es" }));
  assert.match(sharedSpanish, /Foto/);
  assert.match(sharedSpanish, /Video/);
  assert.match(sharedSpanish, /Audio/);
  assert.match(sharedSpanish, /value="connections"[^>]*\/>Solo conexiones/);
  assert.match(sharedSpanish, /value="family"[^>]*\/>Solo familia/);
  assert.match(sharedSpanish, /value="private"[^>]*\/>Privado/);
  assert.match(sharedSpanish, /Publicar momento/);
  assert.match(sharedSpanish, /Momento compartido/);
  assert.doesNotMatch(sharedSpanish, /Tell the story|Bring This Moment To Life|Save Draft|Publish Moment|Family Only/);
  const personalSpanish = renderToStaticMarkup(React.createElement(editor.default, { kind: "personal", language: "es" }));
  assert.match(personalSpanish, /Momento personal/);
  assert.match(personalSpanish, /Conserva este momento/);
  assert.doesNotMatch(personalSpanish, /Your Story|Bring This Moment To Life|Save Draft|Publish Moment/);
  const futureSpanish = renderToStaticMarkup(React.createElement(editor.default, { kind: "future-moment-maker", language: "es" }));
  assert.match(futureSpanish, /¿Para quién es este momento\?/);
  assert.match(futureSpanish, /Nombre del destinatario/);
  assert.doesNotMatch(futureSpanish, /Your Story|Bring This Moment To Life|Save Draft|Publish Moment/);
  const capsuleSpanish = renderToStaticMarkup(React.createElement(editor.default, { kind: "cannot-open-until", timeCapsuleEnabled: true, language: "es" }));
  assert.match(capsuleSpanish, /¿Para quién es\?/);
  assert.match(capsuleSpanish, /Elige cuándo se abre/);
  assert.match(capsuleSpanish, /Abrir después de un plazo/);
  assert.match(capsuleSpanish, /Enviar momento/);
  assert.doesNotMatch(capsuleSpanish, /Your Story|Bring This Moment To Life|Save Draft|Send Moment|Open after delay/);
  assert.ok(html.indexOf("Who is this for?") < html.indexOf("Your Story"));
  assert.ok(html.indexOf("Your Story") < html.indexOf("Choose When It Opens"));
  const protectedHtml = renderToStaticMarkup(React.createElement(editor.default, {
    kind: "cannot-open-until", timeCapsuleEnabled: true, inactivityReleaseEnabled: true, accountEmail: "owner@example.test",
  }));
  assert.ok(protectedHtml.indexOf("Choose When It Opens") < protectedHtml.indexOf("Inactivity Release Protection"));
  assert.ok(protectedHtml.indexOf("Inactivity Release Protection") < protectedHtml.indexOf("Keep This Moment"));
  assert.match(protectedHtml, /04<\/span>.*?id="inactivity-heading"/);
  assert.match(protectedHtml, /05<\/span>.*?id="save-heading"/);
  assert.match(protectedHtml, /grid gap-4 sm:grid-cols-2[^]*?Open Date[^]*?Open Time/);
  for (const days of [30, 60, 90, 180]) assert.match(protectedHtml, new RegExp(`value="${days}"`));
  assert.match(protectedHtml, /owner@example\.test/);
  assert.doesNotMatch(html, /Inactivity Release Protection/);
  assert.ok(html.indexOf("Recipient · Connected Life™") < html.indexOf("Is this for a Future Moment Maker™?"));
  assert.match(html, /Is this for a Future Moment Maker™\?/);
  assert.match(html, /Choose a Family Placeholder™ instead/);
  assert.match(html, /Send Moment/);
  assert.match(html, /Open on specific date and time/);
  assert.match(html, /Open after delay/);
  assert.doesNotMatch(html, /Attach to a Family Placeholder/);
  assert.doesNotMatch(html, /Shared Moments only/);
  assert.doesNotMatch(html, /not yet available|approved accounts/i);
  const publicHtml = renderToStaticMarkup(React.createElement(editor.default, { kind: "cannot-open-until", timeCapsuleEnabled: false }));
  assert.doesNotMatch(publicHtml, /Who is this for\?/);
  assert.match(publicHtml, /Available to approved accounts/);
  assert.doesNotMatch(publicHtml, /Shared Moments only/);
  assert.match(publicHtml, /Timed opening and recipient access are currently limited to approved accounts/);
  assert.match(publicHtml, /Publish Moment/);
  const personalHtml = renderToStaticMarkup(React.createElement(editor.default, { kind: "personal" }));
  assert.match(personalHtml, /Shared Moments and approved Cannot Open Until™ accounts only/);
  assert.match(personalHtml, /sending is being prepared/);
  assert.doesNotMatch(personalHtml, /Require Access Code|Create an access code/);
  assert.doesNotMatch(personalHtml, /purpose-heading|This Personal Moment stays private/);
  const personalPreview = renderToStaticMarkup(React.createElement(editor.default, { kind: "personal", personalSendingEnabled: true }));
  assert.ok(personalPreview.indexOf("Who is this Moment for?") < personalPreview.indexOf("Your Story"));
  assert.doesNotMatch(personalPreview, /Recipient type|Family member in my Legacy Tree™|Choose an accepted Connected Life™/);
  assert.match(personalPreview, /Who would you like to send this to\?/);
  assert.match(personalPreview, /Select a recipient before creating your Moment/);
  assert.match(personalPreview, /id="moment-title" required="" disabled=""/);
  assert.match(personalPreview, /Photos, audio, and video are not available for Personal Moment sending yet/);
  assert.doesNotMatch(personalPreview, /Require Access Code/);
  assert.doesNotMatch(personalPreview, /Access-code-protected drafts cannot be sent/);
  assert.doesNotMatch(personalPreview, /purpose-heading/);
  assert.match(personalPreview, /Send Moment/);
  types.initialMomentDraft = { ...types.initialMomentDraft, accessCodeRequired: true };
  const protectedPersonal = renderToStaticMarkup(React.createElement(editor.default, { kind: "personal", personalSendingEnabled: true }));
  assert.match(protectedPersonal, /This draft has an access code and cannot be sent yet/);
  assert.doesNotMatch(protectedPersonal, /Require Access Code/);
  types.initialMomentDraft = { ...types.initialMomentDraft, accessCodeRequired: false };
  types.initialMomentDraft = { ...types.initialMomentDraft, timeCapsuleReleaseMode: "delay" };
  const delayHtml = renderToStaticMarkup(React.createElement(editor.default, { kind: "cannot-open-until", timeCapsuleEnabled: true }));
  for (const label of ["15 Min", "1 Hour", "6 Hours", "12 Hours", "1 Day", "2 Days", "7 Days", "30 Days", "Custom"]) {
    assert.ok(delayHtml.includes(label), label);
  }
});

test("send feedback distinguishes success, claim, failure and an uncertain response", async () => {
    const load = (file, deps, globals = {}) => {
      const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
      }).outputText;
      const exports = {};
      vm.runInNewContext(code, { exports, ...globals, require: (name) => {
        if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
        return deps[name];
      } });
      return exports;
    };
    const types = load("lib\\moment-types.ts", {});
    const states = [], refs = [];
    let index = 0, refIndex = 0, outcome = "sent", timer, delay, destination, layoutEffect, cleanup, finishSend;
    const jsx = (type, props) => ({ type, props });
    const noop = async () => ({});
    const Editor = load("app\\create-moment\\moment-editor.tsx", {
      "./inactivity-selection": { default: () => null },
      "@/lib/locales/inactivity-release": load("lib\\locales\\inactivity-release.ts", {}),
      "@/app/more-moments-options": { default: () => null },
      "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
      react: {
        useState(initial) {
          const i = index++;
          if (!(i in states)) states[i] = initial;
          return [states[i], (value) => { states[i] = typeof value === "function" ? value(states[i]) : value; }];
        },
        useEffect(effect, dependencies) {
          if (dependencies?.some((value) => ["sent", "awaiting-claim", "failed", "uncertain"].includes(value))) effect();
        },
        useRef(initial) {
          const i = refIndex++;
          return refs[i] ??= { current: initial };
        },
        useCallback(callback) { return callback; },
        useLayoutEffect(effect) {
          if (!layoutEffect) {
            layoutEffect = effect;
            cleanup = effect();
          }
        },
      },
      "@vercel/blob/client": { upload: noop }, "next/image": { default: () => null },
      "next/link": { default: () => null }, "next/navigation": { useRouter: () => ({ push: (url) => { destination = url; } }) },
      "@/lib/moment-actions": {
        loadMomentDraft: noop, getFamilyPlaceholders: noop, getTimeCapsuleRecipients: noop, saveMomentDraft: noop,
        publishMoment: async () => {
          if (outcome === "uncertain") throw new Error("Network error");
          if (outcome === "delayed") return new Promise((resolve) => { finishSend = resolve; });
          return outcome === "failed" ? { error: "Recipient unavailable." } : { success: true };
        },
      },
      "@/app/actions/family-tree": { searchFamilyMomentMakers: noop }, "@/lib/moment-types": types,
      "@/lib/personal-recipient-options": load("lib\\personal-recipient-options.ts", {}),
      "@/lib/time-capsule-schedule": load("lib\\time-capsule-schedule.ts", {}),
      "@/lib/locales/moment-editor": load("lib\\locales\\moment-editor.ts", {}),
      "@/lib/prepare-moment-photo": {}, "@/lib/moment-video-actions": {}, "@/lib/moment-video": {},
      "@/lib/moment-audio-actions": {}, "@/lib/moment-audio": {},
    }, { window: { setTimeout: (callback, ms) => { timer = callback; delay = ms; return 1; }, clearTimeout() {} } }).default;
    const render = () => { index = 0; refIndex = 0; return Editor({ kind: "cannot-open-until", timeCapsuleEnabled: true }); };
    const find = (node, predicate) => {
      if (!node || typeof node !== "object") return undefined;
      if (predicate(node)) return node;
      for (const child of [node.props?.children].flat(Infinity)) {
        const found = find(child, predicate);
        if (found) return found;
      }
    };
    const submit = (tree) => find(tree, (node) => node.type === "form").props.onSubmit({ preventDefault() {} });
    render();
    assert.equal(states[0].timeCapsuleRecipientKind, "current");
    states[0] = { ...states[0], title: "Unsent draft" };
    cleanup();
    assert.equal(states[0].title, "Unsent draft");
    cleanup = layoutEffect();
    states[2] = true;
    outcome = "failed";
    await submit(render());
    let tree = render();
    assert.equal(find(tree, (node) => node.type === "p" && node.props.role === "status" &&
      node.props.children === "Delivery failed. See the message above.").props.children, "Delivery failed. See the message above.");
    assert.equal(delay, 2500);
    timer();
    assert.equal(destination, undefined);
    outcome = "uncertain";
    await submit(render());
    tree = render();
    assert.ok(find(tree, (node) => node.type === "p" && node.props.children === "Delivery could not be confirmed. See the message above."));
    assert.match(states[4], /Check your Cannot Open Until/);
    timer();
    outcome = "sent";
    await submit(render());
    tree = render();
    assert.ok(find(tree, (node) => node.type === "p" && node.props.children === "Moment sent successfully."));
    assert.equal(find(tree, (node) => node.type === "button" && node.props.type === "submit").props.disabled, true);
    assert.equal(destination, undefined);
    timer();
    assert.equal(destination, "/cannot-open-until");
    states[0] = { ...states[0], timeCapsuleRecipientKind: "future" };
    states[6] = false;
    destination = undefined;
    await submit(render());
    tree = render();
    assert.ok(find(tree, (node) => node.type === "p" && node.props.children === "Moment saved successfully. The recipient will need an approved claim."));
    cleanup();
    assert.equal(states[0].title, "");
    assert.equal(states[0].timeCapsuleRecipientKind, "current");
    assert.equal(states[6], false);
    destination = undefined;
    timer = undefined;
    cleanup = layoutEffect();
    render();
    assert.equal(timer, undefined);
    assert.equal(destination, undefined);
    states[0] = { ...states[0], title: "Sending while navigating" };
    outcome = "delayed";
    const pending = submit(render());
    cleanup();
    finishSend({ success: true });
    await pending;
    assert.equal(states[0].title, "");
    assert.equal(states[6], false);
    cleanup = layoutEffect();
    render();
    assert.equal(timer, undefined);
    assert.equal(destination, undefined);
});
