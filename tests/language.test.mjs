import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import * as crypto from "node:crypto";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports, Date, process: { env: { NODE_ENV: "test" } },
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

const languages = loadModule("lib/language.ts");

test("shared email validation preserves accepted and rejected addresses", () => {
  const { emailPattern } = loadModule("lib/account-validation.ts");
  const previous = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const alphabet = ["a", ".", "@", " ", "\n"];
  let samples = [""];
  for (let length = 0; length < 6; length++) {
    for (const value of samples) assert.equal(emailPattern.test(value), previous.test(value), JSON.stringify(value));
    samples = samples.flatMap((value) => alphabet.map((character) => value + character));
  }
  for (const value of ["a@.b.c", "a@b..c", "a@b.", "a@b.c", `a@${"b".repeat(20_000)}`]) {
    assert.equal(emailPattern.test(value), previous.test(value), value.slice(0, 40));
  }
});

test("Spanish audit copy uses the approved wording", () => {
  const dashboard = loadModule("lib/locales/dashboard.ts");
  const momentStart = loadModule("lib/locales/moment-start.ts");
  assert.equal(dashboard.dashboardMessages.es.remindLater, "Recuérdamelo más tarde");
  assert.equal(
    momentStart.momentStartMessages.es.sharedDescription,
    "Crea una historia y compártela con las personas que elijas.",
  );
});

test("saved draft timestamps use the viewer's language while keeping UTC and English formatting", {
  skip: process.env.LANGUAGE_TEST_PGLITE ? false : "Set LANGUAGE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LANGUAGE_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE drafts (id TEXT, user_id TEXT, kind TEXT, title TEXT, updated_at TEXT);
      INSERT INTO drafts VALUES ('draft', 'owner', 'shared', 'Story', '2026-03-10T18:25:00Z');`);
    const sql = async (strings, ...values) => {
      const query = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(query, values)).rows;
    };
    const data = loadModule("lib/account-data.ts", { "server-only": {}, "@/lib/db": { getSql: () => sql }, "@/lib/locales/dashboard": loadModule("lib/locales/dashboard.ts") });
    assert.equal((await data.getSavedDrafts({ id: "owner", preferredLanguage: "es" }))[0].updatedAt, "10/03/2026 18:25 UTC");
    assert.equal((await data.getSavedDrafts({ id: "owner", preferredLanguage: "en" }))[0].updatedAt, "2026-03-10 18:25 UTC");
  } finally {
    await db.close();
  }
});

test("saved account and visitor preferences override browser detection", () => {
  for (const [account, visitor, browser, expected] of [
    ["en", "es", "es-MX,es;q=0.9", "en"],
    ["es", "en", "en-US,en;q=0.9", "es"],
    [null, "en", "es-MX", "en"],
    [null, "es", "en-US", "es"],
    [null, null, "es-MX,es;q=0.9", "es"],
    [null, null, "ES", "es"],
    [null, "invalid", "fr-CA,es;q=0.8", "en"],
    [null, null, null, "en"],
  ]) {
    assert.equal(languages.resolveLanguage(account, visitor, browser), expected);
  }
  assert.equal(languages.isLanguage("es"), true);
  assert.equal(languages.isLanguage("es-MX"), false);
});

test("Legacy Frame interest validation and confirmation follow request language", async () => {
  let inserted;
  const action = loadModule("app/actions/legacy-frame.ts", {
    "@/lib/db": { getSql: () => async (_strings, ...values) => { inserted = values[0]; } },
    "@/lib/account-validation": loadModule("lib/account-validation.ts"),
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
    "@/lib/locales/legacy-frame": loadModule("lib/locales/legacy-frame.ts"),
  });
  const invalid = new FormData();
  invalid.set("email", "bad");
  assert.match((await action.submitLegacyFrameInterest({}, invalid)).error, /correo electrónico válida/);
  assert.equal(inserted, undefined);
  const valid = new FormData();
  valid.set("email", "  PERSON@example.test ");
  assert.match((await action.submitLegacyFrameInterest({}, valid)).success, /interés se ha registrado/);
  assert.equal(inserted, "person@example.test");
});

test("Legacy Frame reports database failures in the request language", async () => {
  for (const [language, expected] of [["en", /could not be recorded/], ["es", /No se pudo registrar tu interés/]]) {
    const action = loadModule("app/actions/legacy-frame.ts", {
      "@/lib/db": { getSql: () => async () => { throw new Error("database unavailable"); } },
      "@/lib/account-validation": loadModule("lib/account-validation.ts"),
      "@/lib/request-language": { getRequestLanguage: async () => language },
      "@/lib/locales/legacy-frame": loadModule("lib/locales/legacy-frame.ts"),
    });
    const data = new FormData();
    data.set("email", "person@example.test");
    const result = await action.submitLegacyFrameInterest({}, data);
    assert.match(result.error, expected);
    assert.equal(result.success, undefined);
  }
});

test("language migration and preference action preserve accounts and isolate choices", {
  skip: process.env.LANGUAGE_TEST_PGLITE ? false : "Set LANGUAGE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LANGUAGE_TEST_PGLITE);
  const db = new PGlite();
  const bootstrap = new PGlite();
  try {
    await db.exec("CREATE TABLE schema_migrations (version TEXT PRIMARY KEY); CREATE TABLE users (id TEXT PRIMARY KEY, updated_at TEXT); INSERT INTO users (id) VALUES ('alice'), ('bob');");
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "060_preferred_language.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    assert.deepEqual((await db.query("SELECT id, preferred_language FROM users ORDER BY id")).rows, [
      { id: "alice", preferred_language: "en" }, { id: "bob", preferred_language: "en" },
    ]);
    await assert.rejects(db.query("UPDATE users SET preferred_language = 'fr' WHERE id = 'alice'"), /check constraint/i);
    await bootstrap.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    assert.equal((await bootstrap.query("SELECT COUNT(*)::int AS n FROM schema_migrations WHERE version = '060_preferred_language'")).rows[0].n, 1);

    let user = { id: "alice", preferredLanguage: "en" };
    const cookieWrites = [];
    const revalidated = [];
    const sql = async (strings, ...values) => {
      const query = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(query, values)).rows;
    };
    const actions = loadModule("app/actions/language.ts", {
      "next/cache": { revalidatePath: (...args) => revalidated.push(args) },
      "next/headers": { cookies: async () => ({ set: (...args) => cookieWrites.push(args) }) },
      "@/lib/auth": { getCurrentUser: async () => user },
      "@/lib/db": { getSql: () => sql },
      "@/lib/language": languages,
      "@/lib/request-language": { languageCookieName: "nsg_language", getRequestLanguage: async () => "en" },
      "@/lib/translations": { getTranslations: () => ({ languageSettings: { invalid: "invalid", missingProfile: "missing" } }) },
    });

    await test("root document follows persisted account language across sessions before cookie and browser language", {
      skip: process.env.LANGUAGE_TEST_PGLITE ? false : "Set LANGUAGE_TEST_PGLITE to an installed PGlite package path.",
    }, async () => {
      const { PGlite } = createRequire(import.meta.url)(process.env.LANGUAGE_TEST_PGLITE);
      const db = new PGlite();
      try {
        await db.exec(`
          CREATE TABLE users (
            id TEXT PRIMARY KEY, email TEXT, first_name TEXT, middle_name TEXT, last_name TEXT,
            display_name TEXT, membership TEXT, site_theme TEXT, preferred_language TEXT,
            time_zone TEXT, last_activity_at TIMESTAMPTZ, updated_at TEXT
          );
          CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT, expires_at TEXT);
          INSERT INTO users (id, preferred_language) VALUES ('alice', 'es');
        `);
        for (const token of ["first-session", "second-session"]) {
          await db.query("INSERT INTO sessions VALUES ($1, 'alice', '2099-01-01T00:00:00.000Z')",
            [crypto.createHash("sha256").update(token).digest("hex")]);
        }
        let cookieValues = { nsg_session: "first-session", nsg_language: "en" };
        let browserLanguage = "en-US";
        const cookieStore = {
          get: (name) => cookieValues[name] === undefined ? undefined : { value: cookieValues[name] },
          set: (name, value) => { cookieValues[name] = value; },
        };
        const nextHeaders = {
          cookies: async () => cookieStore,
          headers: async () => ({ get: (name) => name === "accept-language" ? browserLanguage : null }),
        };
        const sql = async (strings, ...values) => {
          const query = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
          return (await db.query(query, values)).rows;
        };
        const auth = loadModule("lib/auth.ts", {
          "server-only": {}, "node:crypto": crypto, react: { cache: (fn) => fn },
          "next/headers": nextHeaders, "next/navigation": {}, "@/lib/db": { getSql: () => sql },
        });
        const requestLanguage = loadModule("lib/request-language.ts", {
          "server-only": {}, "next/headers": nextHeaders, "@/lib/auth": auth, "@/lib/language": languages,
        });
        const layout = loadModule("app/layout.tsx", {
          "react/jsx-runtime": jsxRuntime, react: React,
          "next/font/google": { Geist: () => ({ variable: "sans" }), Geist_Mono: () => ({ variable: "mono" }) },
          "next/link": { default: () => null }, "./site-navigation": { default: () => null },
          "./site-visit-tracker": { default: () => null }, "./account-activity-tracker": { default: () => null },
          "./current-theme": { default: () => null }, "./global-family-feed": { default: () => null },
          "./language-navigation": { default: () => null },
          "./error-language": { ErrorLanguageProvider: ({ children }) => children },
          "./account-time-zone": { default: () => null }, "@/lib/auth": auth,
          "@/lib/request-language": requestLanguage, "@/lib/translations": { getTranslations: () => ({ homepage: {}, navigation: {} }) }, "./globals.css": {},
        }).default;
        assert.equal((await layout({ children: null })).props.lang, "es");

        const action = loadModule("app/actions/language.ts", {
          "next/cache": { revalidatePath: () => {} }, "next/headers": nextHeaders,
          "@/lib/auth": auth, "@/lib/db": { getSql: () => sql }, "@/lib/language": languages,
          "@/lib/request-language": requestLanguage,
          "@/lib/translations": { getTranslations: () => ({ languageSettings: {} }) },
        });
        const form = new FormData();
        form.set("language", "en");
        assert.equal((await action.saveLanguage({}, form)).savedLanguage, "en");
        cookieValues = { nsg_session: "second-session", nsg_language: "es" };
        browserLanguage = "es-MX";
        assert.equal((await layout({ children: null })).props.lang, "en");
        assert.equal((await db.query("SELECT preferred_language FROM users WHERE id = 'alice'")).rows[0].preferred_language, "en");
      } finally {
        await db.close();
      }
    });
    const form = (value) => { const data = new FormData(); data.set("language", value); return data; };
    assert.equal((await actions.saveLanguage({}, form("es"))).savedLanguage, "es");
    assert.equal((await db.query("SELECT preferred_language FROM users WHERE id = 'alice'")).rows[0].preferred_language, "es");
    assert.equal((await db.query("SELECT preferred_language FROM users WHERE id = 'bob'")).rows[0].preferred_language, "en");
    assert.equal(cookieWrites[0][1], "es");
    assert.deepEqual(revalidated, [["/", "layout"]]);
    assert.equal((await actions.saveLanguage({}, form("fr"))).error, "invalid");
    assert.equal(cookieWrites.length, 1);
    user = { id: "missing", preferredLanguage: "en" };
    assert.equal((await actions.saveLanguage({}, form("es"))).error, "missing");
    assert.equal(cookieWrites.length, 1);
    user = null;
    assert.equal((await actions.saveLanguage({}, form("en"))).savedLanguage, "en");
    assert.equal(cookieWrites[1][1], "en");
  } finally {
    await db.close();
    await bootstrap.close();
  }
});
