import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

async function installSchema(db, fromMigration) {
  const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8");
  await db.exec(fromMigration ? schema.split("-- BEGIN 066 inactivity release bootstrap")[0] : schema);
  if (fromMigration) {
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "066_inactivity_release.sql"), "utf8"));
  }
}

test("owner control shows the approved durations, email and settings link", () => {
  const exports = {};
  const deps = {
    react: React, "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
    "@/app/actions/inactivity-release": { saveInactivityProtection: async () => ({}) },
    "@/lib/locales/inactivity-release": (() => {
      const localized = {};
      const source = ts.transpileModule(fs.readFileSync(path.join(root, "lib", "locales", "inactivity-release.ts"), "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS },
      }).outputText;
      vm.runInNewContext(source, { exports: localized });
      return localized;
    })(),
  };
  const code = ts.transpileModule(fs.readFileSync(path.join(root, "app", "cannot-open-until", "[id]", "inactivity-protection.tsx"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports, require: (name) => {
    if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
    return deps[name];
  } });
  const html = renderToStaticMarkup(React.createElement(exports.default, {
    momentId: "moment", email: "owner@example.test", language: "en", enabled: false,
    duration: null, archived: false, released: false,
  }));
  for (const days of [30, 60, 90, 180]) assert.match(html, new RegExp(`value="${days}"`));
  assert.match(html, /owner@example\.test/);
  assert.match(html, /attempt to send reminders 7 days and 1 day before release/);
  assert.match(html, /href="\/email-preferences"/);
  assert.match(html, /Enable Protection/);
});

test("creation requires confirmation before choosing inactivity protection", () => {
  const locale = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, "lib", "locales", "inactivity-release.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { exports: locale });
  let pending = "", shown = 0, closed = 0, selected = "";
  const dialog = { current: { showModal: () => { shown++; }, close: () => { closed++; } } };
  const jsx = (type, props) => ({ type, props });
  const deps = {
    react: { useRef: () => dialog, useState: () => [pending, (value) => { pending = value; }] },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
    "next/link": { default: () => null }, "@/lib/locales/inactivity-release": locale,
  };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, "app", "create-moment", "inactivity-selection.tsx"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require: (name) => {
    if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
    return deps[name];
  } });
  const render = () => exports.default({ language: "en", email: "owner@example.test", value: selected, onChange: (value) => { selected = value; } });
  const find = (node, predicate) => {
    if (!node || typeof node !== "object") return undefined;
    if (predicate(node)) return node;
    for (const child of [node.props?.children].flat(Infinity)) {
      const found = find(child, predicate);
      if (found) return found;
    }
  };
  let tree = render();
  find(tree, (node) => node.type === "select").props.onChange({ target: { value: "30" } });
  assert.equal(shown, 1);
  assert.equal(selected, "");
  tree = render();
  find(tree, (node) => node.type === "button" && node.props.children === "Cancel").props.onClick();
  assert.equal(closed, 1);
  assert.equal(selected, "");
  assert.equal(pending, "");
  tree = render();
  find(tree, (node) => node.type === "select").props.onChange({ target: { value: "60" } });
  tree = render();
  find(tree, (node) => node.type === "button" && node.props.children === "Enable Protection").props.onClick();
  assert.equal(selected, "60");
  tree = render();
  find(tree, (node) => node.type === "select").props.onChange({ target: { value: "" } });
  assert.equal(selected, "");
});

test("creation explains inactivity and links to email settings before duration selection", () => {
  const locale = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, "lib", "locales", "inactivity-release.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { exports: locale });
  const exports = {};
  const deps = {
    react: React, "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
    "@/lib/locales/inactivity-release": locale,
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, "app", "create-moment", "inactivity-selection.tsx"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require: (name) => {
    if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
    return deps[name];
  } });
  for (const language of ["en", "es"]) {
    const html = renderToStaticMarkup(React.createElement(exports.default, {
      language, email: "owner@example.test", value: "", onChange: () => {},
    }));
    const text = locale.inactivityProtectionCopy[language];
    const selectIndex = html.indexOf("<select");
    const reminderIndex = html.indexOf(language === "en" ? "attempt to email you 7 days and 1 day" : "correos 7 días y 1 día");
    const emailIndex = html.indexOf(text.creationEmail);
    const linkIndex = html.indexOf('href="/email-preferences"');
    assert.ok(reminderIndex >= 0 && reminderIndex < selectIndex);
    assert.ok(emailIndex >= 0 && emailIndex < selectIndex);
    assert.ok(linkIndex >= 0 && linkIndex < selectIndex);
    assert.ok(html.includes(text.changeEmail));
    assert.doesNotMatch(html, new RegExp(text.label));
    assert.match(html, language === "en" ? /each Cannot Open Until Moment protected by inactivity release/ : /cada Momento Cannot Open Until protegido por liberación por inactividad/);
    assert.ok(html.includes(`<option value="" selected="">${text.creationDisabled}</option>`));
    for (const days of [30, 60, 90, 180]) assert.match(html, new RegExp(`value="${days}"`));
  }
});

test("creation saves confirmed inactivity settings atomically with the Moment", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await installSchema(db, false);
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "067_inactivity_creation.sql"), "utf8"));
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, discoverability, time_zone, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', 'searchable', 'UTC', now(), now()),
        ('recipient', 'recipient@example.test', 'hash', 'Recipient', 'Test', 'Recipient', 'full-name', 'free', 'searchable', 'UTC', now(), now());
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at) VALUES ('tree', 'owner', 'Family', now(), now());
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('tree', 'owner', 'owner', now());
      INSERT INTO future_moment_makers (id, owner_user_id, legacy_tree_id, name, relationship, created_at, updated_at)
      VALUES ('future', 'owner', 'tree', 'Future', 'Child', now(), now());
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('placeholder', 'tree', 'owner', 'Placeholder', 'Child', now(), now());
    `);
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
      vm.runInNewContext(code, { exports, process: { env: environment }, Date, Buffer, Error, console, require: (name) => {
        if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
        return deps[name];
      } });
      return exports;
    };
    const env = { INACTIVITY_RELEASE_ENABLED: "true" };
    const actions = load("lib\\moment-actions.ts", {
      "node:crypto": createRequire(import.meta.url)("node:crypto"),
      "@/lib/auth": { getCurrentUser: async () => ({ id: "owner", preferredLanguage: "en", timeZone: "UTC" }) },
      "@/lib/db": { getSql: () => sql }, "@/lib/password": {}, "@/lib/profile-photo": {},
      "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => true },
      "@/lib/personal-moments-enabled": {},
      "@/lib/time-capsule-schedule": load("lib\\time-capsule-schedule.ts", {}),
      "@/lib/membership-quota": { membershipQuotaError: () => null },
    }, env);
    const initial = load("lib\\moment-types.ts", {}).initialMomentDraft;
    const draft = { ...initial, title: "Protected", story: "Test", audience: "private",
      timeCapsuleRecipientKind: "current", timeCapsuleRecipientId: "recipient",
      releaseDate: "2099-01-01", releaseTimezone: "UTC", inactivityDuration: "30" };
    const saved = await actions.saveMomentDraft("cannot-open-until", "", draft);
    assert.equal((await actions.loadMomentDraft("cannot-open-until")).draft.inactivityDuration, "30");
    for (const duration of ["30", "60", "90", "180"]) {
      const title = `Protected ${duration}`;
      const result = await actions.publishMoment("cannot-open-until", duration === "30" ? saved.draftId : "", {
        ...draft, title, inactivityDuration: duration,
      });
      assert.equal(result.success, true);
      const rows = await db.query(`SELECT p.enabled, p.duration_days FROM cannot_open_until_inactivity p
        JOIN moments m ON m.id = p.moment_id WHERE m.title = $1`, [title]);
      assert.deepEqual(rows.rows, [{ enabled: true, duration_days: Number(duration) }]);
    }
    for (const kind of ["future", "placeholder"]) {
      const title = `Protected ${kind}`;
      assert.equal((await actions.publishMoment("cannot-open-until", "", {
        ...draft, title, timeCapsuleRecipientKind: kind, timeCapsuleRecipientId: kind,
      })).success, true);
      assert.equal((await db.query(`SELECT p.enabled FROM cannot_open_until_inactivity p
        JOIN moments m ON m.id = p.moment_id WHERE m.title = $1`, [title])).rows[0].enabled, true);
    }
    assert.equal((await actions.publishMoment("cannot-open-until", "", { ...draft, title: "Not protected", inactivityDuration: "" })).success, true);
    assert.equal((await db.query(`SELECT count(*)::int AS count FROM cannot_open_until_inactivity p
      JOIN moments m ON m.id = p.moment_id WHERE m.title = 'Not protected'`)).rows[0].count, 0);
    assert.equal((await actions.publishMoment("cannot-open-until", "", { ...draft, inactivityDuration: "31" })).error,
      "This moment has invalid data and could not be published.");
    env.INACTIVITY_RELEASE_ENABLED = "false";
    assert.match((await actions.publishMoment("cannot-open-until", "", draft)).error, /unavailable/);
    env.INACTIVITY_RELEASE_ENABLED = "true";
    await db.exec(`CREATE OR REPLACE FUNCTION enable_created_time_capsule_inactivity(p_owner TEXT, p_moment TEXT, p_duration INTEGER)
      RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Inactivity protection could not be enabled'; END; $$;`);
    const failure = await actions.publishMoment("cannot-open-until", "", { ...draft, title: "Rollback" });
    assert.match(failure.error, /not sent/);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM moments WHERE title = 'Rollback'")).rows[0].count, 0);
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "067_inactivity_creation.sql"), "utf8"));
    await assert.rejects(db.query("SELECT enable_created_time_capsule_inactivity('owner', 'missing', 30)"), /could not be enabled/);
  } finally {
    await db.close();
  }
});

test("successful sessions track login whenever the inactivity schema exists", async () => {
  const source = fs.readFileSync(path.join(root, "lib", "auth.ts"), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  for (const [ready, enabled, expected] of [[true, false, true], [false, false, false]]) {
    const calls = [];
    const sql = (strings) => {
      const query = strings.join("?");
      calls.push(query);
      return Promise.resolve(query.includes("to_regprocedure") ? [{ ready }] : []);
    };
    sql.transaction = async (queries) => Promise.all(queries);
    const deps = {
      "server-only": {}, "node:crypto": createRequire(import.meta.url)("node:crypto"),
      react: { cache: (value) => value },
      "next/headers": { cookies: async () => ({ set: () => {} }) },
      "next/navigation": {}, "@/lib/db": { getSql: () => sql },
    };
    const exports = {};
    vm.runInNewContext(code, { exports, process: { env: { INACTIVITY_RELEASE_ENABLED: enabled ? "true" : "false" } },
      require: (name) => {
        if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
        return deps[name];
      } });
    await exports.createSession("owner");
    assert.equal(calls.some((query) => query.includes("SELECT record_inactivity_login")), expected);
    assert.ok(calls.some((query) => query.includes("INSERT INTO sessions")));
  }
});

test("inactivity release preserves opt-in, pause, login and recipient boundaries", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await installSchema(db, true);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', now(), now()),
             ('recipient', 'recipient@example.test', 'hash', 'Recipient', 'Test', 'Recipient', 'full-name', 'free', now(), now());
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      VALUES ('due', 'owner', 'cannot-open-until', 'Due', 'private', 'private', now(), now()),
             ('paused', 'owner', 'cannot-open-until', 'Paused', 'private', 'private', now(), now()),
             ('unselected', 'owner', 'cannot-open-until', 'Unselected', 'private', 'private', now(), now());
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, intended_user_id, recipient_user_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('due', 'active', 'current', 'recipient', 'recipient', '2099-01-01', 'UTC', '2099-01-01', now()),
             ('paused', 'active', 'current', 'recipient', 'recipient', '2099-01-01', 'UTC', '2099-01-01', now()),
             ('unselected', 'active', 'current', 'recipient', 'recipient', '2099-01-01', 'UTC', '2099-01-01', now());
    `);
    await assert.rejects(db.exec("SELECT configure_time_capsule_inactivity('owner', 'due', 31)"), /Invalid inactivity duration/);
    assert.equal((await db.query("SELECT configure_time_capsule_inactivity('owner', 'due', 30) AS ok")).rows[0].ok, true);
    assert.equal((await db.query("SELECT configure_time_capsule_inactivity('recipient', 'paused', 30) AS ok")).rows[0].ok, false);
    await db.exec("SELECT configure_time_capsule_inactivity('owner', 'paused', 60)");
    await db.exec("UPDATE moments SET archived_at = now() WHERE id = 'paused'");
    await db.exec("UPDATE cannot_open_until_inactivity SET deadline_at = now() - interval '1 day' WHERE moment_id IN ('due', 'paused')");
    await db.exec("SELECT record_inactivity_login('owner')");
    assert.equal((await db.query("SELECT release_inactive_time_capsules('owner') AS released")).rows[0].released, 0);
    assert.equal((await db.query("SELECT configure_time_capsule_inactivity('owner', 'due', NULL) AS saved")).rows[0].saved, false);
    await db.exec(`INSERT INTO cannot_open_until_inactivity_notices (moment_id, user_id, kind, cycle_deadline, attempted_at)
      SELECT moment_id, owner_user_id, kind, deadline_at, now()
      FROM cannot_open_until_inactivity CROSS JOIN (VALUES ('approaching'), ('final')) AS warnings(kind)
      WHERE moment_id = 'due'`);
    assert.equal((await db.query("SELECT release_inactive_time_capsules('owner') AS released")).rows[0].released, 1);
    const records = (await db.query(`SELECT p.moment_id, p.released_at IS NOT NULL AS released, p.paused_at IS NOT NULL AS paused
      FROM cannot_open_until_inactivity p ORDER BY p.moment_id`)).rows;
    assert.deepEqual(records, [
      { moment_id: "due", released: true, paused: false },
      { moment_id: "paused", released: false, paused: true },
    ]);
    assert.equal((await db.query("SELECT manual_released_at IS NOT NULL AS released FROM cannot_open_until_settings WHERE moment_id = 'unselected'")).rows[0].released, false);
    assert.deepEqual((await db.query("SELECT user_id FROM cannot_open_until_inactivity_notices WHERE kind = 'released' ORDER BY user_id")).rows.map((row) => row.user_id), ["owner", "recipient"]);
    await db.exec("UPDATE moments SET archived_at = NULL WHERE id = 'paused'");
    await db.exec("UPDATE users SET account_status = 'inactive' WHERE id = 'owner'");
    assert.equal((await db.query("SELECT paused_at IS NOT NULL AS paused FROM cannot_open_until_inactivity WHERE moment_id = 'paused'")).rows[0].paused, true);
    await db.exec("UPDATE users SET account_status = 'active' WHERE id = 'owner'");
    assert.equal((await db.query("SELECT paused_at IS NULL AS resumed FROM cannot_open_until_inactivity WHERE moment_id = 'paused'")).rows[0].resumed, true);
    await db.exec("SELECT configure_time_capsule_inactivity('owner', 'unselected', 30); SELECT record_inactivity_login('owner')");
    assert.equal((await db.query("SELECT deadline_at > now() + interval '29 days' AS reset FROM cannot_open_until_inactivity WHERE moment_id = 'unselected'")).rows[0].reset, true);
    assert.equal((await db.query("SELECT configure_time_capsule_inactivity('owner', 'unselected', NULL) AS saved")).rows[0].saved, true);
    await db.exec(`UPDATE cannot_open_until_inactivity SET deadline_at = now() - interval '1 day' WHERE moment_id = 'unselected';
      INSERT INTO cannot_open_until_inactivity_notices (moment_id, user_id, kind, cycle_deadline, attempted_at)
      SELECT moment_id, owner_user_id, kind, deadline_at, now()
      FROM cannot_open_until_inactivity CROSS JOIN (VALUES ('approaching'), ('final')) AS warnings(kind)
      WHERE moment_id = 'unselected';
      SELECT release_inactive_time_capsules('owner')`);
    assert.equal((await db.query("SELECT manual_released_at IS NULL AS locked FROM cannot_open_until_settings WHERE moment_id = 'unselected'")).rows[0].locked, true);
  } finally {
    await db.close();
  }
});

test("daily worker attempts overdue warnings before releasing despite delivery failure", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await installSchema(db, false);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', now(), now()),
             ('recipient', 'recipient@example.test', 'hash', 'Recipient', 'Test', 'Recipient', 'full-name', 'free', now(), now());
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      VALUES ('due', 'owner', 'cannot-open-until', 'Due', 'private', 'private', now(), now());
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, intended_user_id, recipient_user_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('due', 'active', 'current', 'recipient', 'recipient', '2099-01-01', 'UTC', '2099-01-01', now());
      SELECT configure_time_capsule_inactivity('owner', 'due', 30);
      UPDATE cannot_open_until_inactivity SET deadline_at = now() - interval '1 day' WHERE moment_id = 'due';
    `);
    const sql = (strings, ...values) => db.query(strings.reduce((text, part, index) =>
      text + part + (index < values.length ? `$${index + 1}` : ""), ""), values).then((result) => result.rows);
    const deliveries = [];
    const exports = {};
    const deps = {
      "node:crypto": { randomUUID: () => crypto.randomUUID() },
      "next/server": { connection: async () => {} },
      "@/lib/db": { getSql: () => sql },
      "@/lib/language": { isLanguage: (language) => language === "en" || language === "es" },
      "@/lib/email": {
        getEmailConfig: () => ({ origin: "https://example.test" }),
        sendEmail: async (_config, to, subject) => {
          const beforeRelease = (await db.query("SELECT manual_released_at IS NULL AS pending FROM cannot_open_until_settings WHERE moment_id = 'due'")).rows[0].pending;
          deliveries.push({ to, subject, beforeRelease });
          if (subject.includes("reminder")) throw new Error("provider unavailable");
        },
      },
    };
    const code = ts.transpileModule(fs.readFileSync(path.join(root, "app", "api", "cron", "inactivity-release", "route.ts"), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText;
    vm.runInNewContext(code, { exports, process: { env: { CRON_SECRET: "secret", INACTIVITY_RELEASE_ENABLED: "true" } },
      Response, Date, console, require: (name) => {
        if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
        return deps[name];
      } });
    const response = await exports.GET(new Request("https://example.test/cron", { headers: { authorization: "Bearer secret" } }));
    assert.equal(response.status, 500);
    assert.equal(deliveries.filter((item) => item.subject.includes("reminder") && item.beforeRelease).length, 2);
    assert.deepEqual(deliveries.filter((item) => !item.beforeRelease).map((item) => item.to).sort(), ["owner@example.test", "recipient@example.test"]);
    assert.equal((await db.query("SELECT manual_released_at IS NOT NULL AS released FROM cannot_open_until_settings WHERE moment_id = 'due'")).rows[0].released, true);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM cannot_open_until_inactivity_notices WHERE kind = 'released' AND sent_at IS NOT NULL")).rows[0].count, 2);
  } finally {
    await db.close();
  }
});

test("email change requires the correct live token and revokes existing sessions and reset tokens", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await installSchema(db, true);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'old@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', now(), now()),
             ('other', 'other@example.test', 'hash', 'Other', 'Test', 'Other', 'full-name', 'free', now(), now());
      INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
        VALUES ('session', 'owner', now() + interval '1 day', now());
      INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
        VALUES ('owner', 'reset', now() + interval '1 day');
      INSERT INTO account_email_change_requests (user_id, old_email, password_hash, new_email, token_hash, expires_at)
        VALUES ('owner', 'old@example.test', 'hash', 'new@example.test', 'token', now() + interval '1 minute');
    `);
    assert.equal((await db.query("SELECT confirm_account_email_change('other', 'token') AS changed")).rows[0].changed, false);
    assert.equal((await db.query("SELECT confirm_account_email_change('owner', 'wrong') AS changed")).rows[0].changed, false);
    await db.exec("UPDATE account_email_change_requests SET expires_at = now() - interval '1 second'");
    assert.equal((await db.query("SELECT confirm_account_email_change('owner', 'token') AS changed")).rows[0].changed, false);
    await db.exec("UPDATE account_email_change_requests SET expires_at = now() + interval '1 minute'; UPDATE users SET password_hash = 'changed' WHERE id = 'owner'");
    assert.equal((await db.query("SELECT confirm_account_email_change('owner', 'token') AS changed")).rows[0].changed, false);
    await db.exec("UPDATE users SET password_hash = 'hash' WHERE id = 'owner'");
    assert.equal((await db.query("SELECT confirm_account_email_change('owner', 'token') AS changed")).rows[0].changed, true);
    assert.equal((await db.query("SELECT email FROM users WHERE id = 'owner'")).rows[0].email, "new@example.test");
    assert.equal((await db.query("SELECT count(*)::int AS count FROM sessions WHERE user_id = 'owner'")).rows[0].count, 0);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM password_reset_tokens WHERE user_id = 'owner'")).rows[0].count, 0);
    assert.equal((await db.query("SELECT confirm_account_email_change('owner', 'token') AS changed")).rows[0].changed, false);
  } finally {
    await db.close();
  }
});

test("email change sends verification before changing the account and cancels failed delivery", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await installSchema(db, false);
    await db.exec(`INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'old@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', now(), now())`);
    const sql = (strings, ...values) => db.query(strings.reduce((text, part, index) =>
      text + part + (index < values.length ? `$${index + 1}` : ""), ""), values).then((result) => result.rows);
    const emailMessages = {};
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, "lib", "locales", "account-email-change.ts"), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText, { exports: emailMessages });
    const sent = [];
    let failDelivery = false;
    const deps = {
      "node:crypto": createRequire(import.meta.url)("node:crypto"),
      "@/lib/auth": { getCurrentUser: async () => ({ id: "owner", email: "old@example.test", preferredLanguage: "en" }) },
      "@/lib/db": { getSql: () => sql },
      "@/lib/email": {
        getEmailConfig: () => ({ origin: "https://example.test" }),
        sendEmail: async (_config, to, _subject, text) => {
          if (failDelivery && to === "failed@example.test") throw new Error("provider unavailable");
          sent.push({ to, text });
        },
      },
      "@/lib/account-validation": { emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
      "@/lib/password": { verifySecret: async (password) => password === "correct" },
      "@/lib/locales/account-email-change": emailMessages,
      "@/lib/request-language": { getRequestLanguage: async () => "en" },
    };
    const exports = {};
    const code = ts.transpileModule(fs.readFileSync(path.join(root, "app", "actions", "account-email-change.ts"), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText;
    vm.runInNewContext(code, { exports, process: { env: { INACTIVITY_RELEASE_ENABLED: "true" } }, console,
      require: (name) => {
        if (!(name in deps)) throw new Error(`Unexpected import: ${name}`);
        return deps[name];
      } });
    const form = new FormData();
    form.set("email", "new@example.test");
    form.set("password", "correct");
    assert.equal((await exports.requestAccountEmailChange({}, form)).success, true);
    assert.deepEqual(sent.map((item) => item.to), ["old@example.test", "new@example.test"]);
    assert.equal((await db.query("SELECT email FROM users WHERE id = 'owner'")).rows[0].email, "old@example.test");
    const token = sent[1].text.match(/#token=([A-Za-z0-9_-]+)/)?.[1];
    assert.equal(token?.length, 43);
    assert.notEqual((await db.query("SELECT token_hash FROM account_email_change_requests")).rows[0].token_hash, token);
    const confirmation = new FormData();
    confirmation.set("token", token);
    assert.equal((await exports.confirmAccountEmailChange({}, confirmation)).success, true);
    assert.equal((await db.query("SELECT email FROM users WHERE id = 'owner'")).rows[0].email, "new@example.test");
    await db.exec("UPDATE account_email_change_attempts SET attempted_at = now() - interval '2 minutes'");
    failDelivery = true;
    form.set("email", "failed@example.test");
    assert.ok((await exports.requestAccountEmailChange({}, form)).error);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM account_email_change_requests")).rows[0].count, 0);
  } finally {
    await db.close();
  }
});

test("future and placeholder recipients receive notices only after approved claims", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await installSchema(db, false);
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "066_inactivity_release.sql"), "utf8"));
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', now(), now()),
             ('recipient', 'recipient@example.test', 'hash', 'Recipient', 'Test', 'Recipient', 'full-name', 'free', now(), now());
      INSERT INTO future_moment_makers (id, owner_user_id, name, relationship, created_at, updated_at)
      VALUES ('future', 'owner', 'Future', 'Child', now(), now());
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'owner', 'Tree', now(), now());
      INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES ('tree', 'owner', now());
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('placeholder', 'tree', 'owner', 'Placeholder', 'Child', now(), now());
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      VALUES ('future-message', 'owner', 'cannot-open-until', 'Future', 'private', 'private', now(), now()),
             ('placeholder-message', 'owner', 'cannot-open-until', 'Placeholder', 'private', 'private', now(), now());
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, future_recipient_id, placeholder_recipient_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('future-message', 'active', 'future', 'future', NULL, '2099-01-01', 'UTC', '2099-01-01', now()),
             ('placeholder-message', 'active', 'placeholder', NULL, 'placeholder', '2099-01-01', 'UTC', '2099-01-01', now());
      SELECT configure_time_capsule_inactivity('owner', 'future-message', 30);
      SELECT configure_time_capsule_inactivity('owner', 'placeholder-message', 30);
      UPDATE cannot_open_until_inactivity SET deadline_at = now() - interval '1 day';
      INSERT INTO cannot_open_until_inactivity_notices (moment_id, user_id, kind, cycle_deadline, attempted_at)
        SELECT moment_id, owner_user_id, kind, deadline_at, now()
        FROM cannot_open_until_inactivity CROSS JOIN (VALUES ('approaching'), ('final')) AS warnings(kind);
      SELECT release_inactive_time_capsules('owner');
      SELECT create_time_capsule_claim('owner', 'future-message', 'claim', 'token');
      SELECT create_time_capsule_claim('owner', 'placeholder-message', 'placeholder-claim', 'token-2');
      UPDATE cannot_open_until_claims SET status = 'pending', claimant_user_id = 'recipient';
    `);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM cannot_open_until_inactivity_notices WHERE kind = 'released' AND user_id = 'recipient'")).rows[0].count, 0);
    await db.exec("SELECT decide_time_capsule_claim('owner', 'claim', true)");
    assert.equal((await db.query("SELECT count(*)::int AS count FROM cannot_open_until_inactivity_notices WHERE kind = 'released' AND user_id = 'recipient'")).rows[0].count, 1);
    await db.exec("SELECT decide_time_capsule_claim('owner', 'placeholder-claim', true)");
    assert.equal((await db.query("SELECT count(*)::int AS count FROM cannot_open_until_inactivity_notices WHERE kind = 'released' AND user_id = 'recipient'")).rows[0].count, 2);
  } finally {
    await db.close();
  }
});
