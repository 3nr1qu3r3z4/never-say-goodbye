import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies, env = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(output, {
    exports, Date, process: { env },
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });

  return exports;
}

test("Legacy Controls offers three distinct destinations and explains the disabled Preview", async () => {
    let enabled = false;
    let language = "en";
    const pages = loadModule("lib/start-page.ts", {
      "server-only": {},
      "@/lib/db": { getSql: () => async () => [] },
      "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => enabled },
    });
    const pageModule = loadModule("app/legacy-controls/page.tsx", {
      "react/jsx-runtime": jsxRuntime,
      "next/link": { default: ({ children }) => React.createElement("a", null, children) },
      "@/app/actions/legacy-controls": { saveLegacyControls: async () => {} },
      "@/lib/auth": { requireUser: async () => ({ id: "alice", preferredLanguage: language }) },
      "@/lib/db": { getSql: () => async () => [{ defaultStartPage: "family-tree" }] },
      "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => enabled },
      "@/lib/start-page": pages,
      "@/lib/translations": { getTranslations: () => ({ languageSettings: {} }) },
      "@/lib/locales/legacy-controls": loadModule("lib/locales/legacy-controls.ts", {}),
      "@/lib/locales/metadata": loadModule("lib/locales/metadata.ts", {}),
      "@/lib/request-language": { getRequestLanguage: async () => language },
      "../language-settings": { default: () => null },
      "./save-notice": { default: ({ message }) => React.createElement("p", { role: "status" }, message) },
    }, { ACCOUNT_DELETION_ENABLED: "true", ACCOUNT_REMOVAL_RETENTION_ENABLED: "true" });
    const render = async (saved) => renderToStaticMarkup(await pageModule.default({ searchParams: Promise.resolve({ saved }) }));
    const html = await render();
    assert.doesNotMatch(html, /Delete Account|Danger Zone/);
    const select = html.match(/<select[^>]*name="defaultStartPage"[\s\S]*?<\/select>/)?.[0];
    assert.ok(select);
    assert.match(html, /<label for="default-start-page"[^>]*>Start page<\/label>/);
    assert.equal((select.match(/<option /g) ?? []).length, 3);
    assert.match(select, /value="moments-for-us"/);
    assert.match(select, /value="my-legacy"/);
    assert.match(select, /value="family-tree" selected=""/);
    assert.match(html, /Until it is available, that choice opens My Legacy/);
    enabled = true;
    assert.doesNotMatch(await render(), /Until it is available/);
    language = "es";
    enabled = false;
    const spanish = await render("1");
    assert.match(spanish, /Página de inicio predeterminada/);
    assert.match(spanish, /Esto no cambia quién puede ver tu contenido/);
    assert.match(spanish, /Legacy Controls™ se guardó correctamente/);
    assert.match(spanish, /Moments for Us™ aún no está disponible/);
    assert.match(spanish, /value="family-tree" selected=""/);
    assert.match(spanish, /Solo visible en búsquedas/);
    assert.match(spanish, /Solo las conexiones aprobadas pueden encontrarme/);
    assert.match(spanish, /Nadie se añadirá automáticamente a tu Legacy Tree™/);
    assert.match(spanish, /Permitir que los visitantes soliciten acceso a momentos privados/);
    assert.match(spanish, /Esta función aún no está disponible/);
    assert.match(spanish, /Guardar Legacy Controls™/);
    assert.match(spanish, /name="messageLanguage" value="es"/);
    for (const value of ["private", "searchable", "public", "owner", "approved-contributors", "connected-lives"]) {
      assert.match(spanish, new RegExp(`value="${value}"`));
    }
    const metadata = await pageModule.generateMetadata();
    assert.match(metadata.description, /Elige quién puede encontrar tu perfil/);
    assert.equal(metadata.openGraph.description, metadata.description);
    assert.equal(metadata.twitter.description, metadata.description);
});

test("start pages persist per account, enforce valid values, and route sign-ins", {
  skip: process.env.START_PAGE_TEST_PGLITE ? false : "Set START_PAGE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.START_PAGE_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE schema_migrations (version TEXT PRIMARY KEY);
      CREATE TABLE users (
        id TEXT PRIMARY KEY, discoverability TEXT, featured BOOLEAN,
        public_profile_photo BOOLEAN, public_profile_bio BOOLEAN,
        public_birthplace BOOLEAN, public_location BOOLEAN, public_shared_moments BOOLEAN,
        public_connected_lives BOOLEAN, public_legacy_tree BOOLEAN,
        public_future_moment_makers BOOLEAN, public_personal_moments BOOLEAN,
        private_moment_access_requests BOOLEAN, tree_participation TEXT,
        family_contributions BOOLEAN, connected_life_contributions BOOLEAN,
        require_moment_approval BOOLEAN, updated_at TEXT
      );
      INSERT INTO users (id) VALUES ('alice'), ('bob');
    `);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "047_default_start_page.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec("INSERT INTO users (id) VALUES ('new-user')");
    const sql = async (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(text, values)).rows;
    };
    let enabled = true;
    let userId = "alice";
    const pages = loadModule("lib/start-page.ts", {
      "server-only": {},
      "@/lib/db": { getSql: () => sql },
      "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => enabled },
    });
    const controls = loadModule("app/actions/legacy-controls.ts", {
      "next/cache": { revalidatePath: () => {} },
      "next/navigation": { redirect: () => {} },
      "@/lib/auth": { requireUser: async () => {
        if (!userId) throw new Error("Not authenticated");
        return { id: userId };
      } },
      "@/lib/db": { getSql: () => sql },
      "@/lib/start-page": pages,
      "@/lib/locales/legacy-controls": loadModule("lib/locales/legacy-controls.ts", {}),
    });
    const form = (value) => {
      const data = new FormData();
      data.set("discoverability", "searchable");
      data.set("treeParticipation", "owner");
      if (value !== null) data.set("defaultStartPage", value);
      return data;
    };
    assert.equal(await pages.getUserStartPage("bob"), "/moments-for-us");
    assert.equal(await pages.getUserStartPage("new-user"), "/moments-for-us");
    for (const [value, expected] of [["my-legacy", "/dashboard"], ["family-tree", "/legacy-tree"], ["moments-for-us", "/moments-for-us"]]) {
      await controls.saveLegacyControls(form(value));
      assert.equal(await pages.getUserStartPage("alice"), expected);
      assert.equal(await pages.getUserStartPage("bob"), "/moments-for-us");
    }
    for (const invalid of [null, "", "/legacy-tree", "dashboard", "family-feed"]) {
      await assert.rejects(controls.saveLegacyControls(form(invalid)), /valid Legacy Controls/);
    }
    const invalidSpanish = form("invalid");
    invalidSpanish.set("messageLanguage", "es");
    await assert.rejects(controls.saveLegacyControls(invalidSpanish), /Elige opciones válidas para Legacy Controls/);
    userId = null;
    await assert.rejects(controls.saveLegacyControls(invalidSpanish), /Elige opciones válidas para Legacy Controls/);
    userId = "alice";
    await assert.rejects(db.query("UPDATE users SET default_start_page = 'invalid' WHERE id = 'alice'"), /check constraint/i);
    userId = null;
    await assert.rejects(controls.saveLegacyControls(form("family-tree")), /Not authenticated/);
    enabled = false;
    assert.equal(await pages.getUserStartPage("alice"), "/dashboard");
    enabled = true;
    assert.equal(await pages.getUserStartPage("alice"), "/moments-for-us");
    await assert.rejects(pages.getUserStartPage("missing"), /Could not determine/);

    let destination;
    let sessionUser;
    const actions = loadModule("app/actions/auth.ts", {
      "node:crypto": { randomUUID: () => "unused" },
      "next/navigation": { redirect: (path) => { destination = path; throw new Error("redirect"); } },
      "@/lib/auth": { createSession: async (id) => { sessionUser = id; }, deleteCurrentSession: async () => {} },
      "@/lib/db": { getSql: () => async () => [{ id: "alice", passwordHash: "hash" }] },
      "@/lib/password": { hashSecret: async () => "", verifySecret: async () => true },
      "@/lib/account-validation": loadModule("lib/account-validation.ts", {}),
      "@/lib/family-calendar": loadModule("lib/family-calendar.ts", {}),
      "@/lib/site-analytics": { attributeSignup: async () => {} },
      "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => enabled },
      "@/lib/start-page": pages,
      "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/locales/auth": loadModule("lib/locales/auth.ts"),
      "@/lib/locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts", {}),
    });
    userId = "alice";
    for (const [value, expected] of [["my-legacy", "/dashboard"], ["family-tree", "/legacy-tree"], ["moments-for-us", "/moments-for-us"]]) {
      await controls.saveLegacyControls(form(value));
      const credentials = new FormData();
      credentials.set("identifier", "alice");
      credentials.set("password", "password");
      await assert.rejects(actions.loginAction({}, credentials), /redirect/);
      assert.equal(sessionUser, "alice");
      assert.equal(destination, expected);
    }
  } finally {
    await db.close();
  }
});
