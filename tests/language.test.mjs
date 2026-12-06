import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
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
