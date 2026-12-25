import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import * as crypto from "node:crypto";
import vm from "node:vm";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies = {}, env = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(output, {
    exports,
    require: (name) => {
      if (name === "@/lib/locales/appearance") return loadModule("lib/locales/appearance.ts");
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
    Date,
    process: { env: { NODE_ENV: "test", ...env } },
    console,
  });
  return exports;
}

const themes = loadModule("lib/site-themes.ts");

function actionFixture(user = { id: "alice" }, exists = true) {
  const queries = [];
  const revalidated = [];
  const actions = loadModule("app/actions/appearance.ts", {
    "next/cache": { revalidatePath: (...args) => revalidated.push(args) },
    "@/lib/auth": { requireUser: async () => {
      if (!user) throw new Error("Not authenticated");
      return { preferredLanguage: "en", ...user };
    } },
    "@/lib/db": { getSql: () => async (strings, ...values) => {
      queries.push({ text: strings.join("?"), values });
      return exists ? [{ id: user.id }] : [];
    } },
    "@/lib/site-themes": themes,
    "@/lib/membership-plans": loadModule("lib/membership-plans.ts"),
  });
  return { actions, queries, revalidated };
}

function themeForm(value) {
  const data = new FormData();
  if (value !== null) data.set("theme", value);
  return data;
}

test("theme saves are scoped to the signed-in user and checked against plan access", async () => {
  for (const theme of themes.siteThemes) {
    const { actions, queries, revalidated } = actionFixture({ id: "alice", membership: "free" });
    const result = await actions.saveSiteTheme({}, themeForm(theme.id));
    assert.ok(result.success);
    assert.equal(queries.length, 1);
    assert.match(queries[0].text, /UPDATE users u SET site_theme = \?/);
    assert.match(queries[0].text, /WHERE u.id = \?/);
    assert.match(queries[0].text, /theme_access_grandfathered/);
    assert.equal(queries[0].values[0], theme.id);
    assert.equal(queries[0].values[2], "alice");
    assert.deepEqual(revalidated, [["/", "layout"]]);
  }
});

test("theme enforcement respects plans and preserves grandfathered and unreviewed accounts", {
  skip: process.env.THEME_TEST_PGLITE ? false : "Set THEME_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.THEME_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE users (id TEXT PRIMARY KEY, membership TEXT NOT NULL, site_theme TEXT NOT NULL, updated_at TEXT, theme_access_grandfathered BOOLEAN NOT NULL DEFAULT FALSE);
      CREATE TABLE beta_access_reviews (user_id TEXT PRIMARY KEY, status TEXT NOT NULL);
      INSERT INTO users (id, membership, site_theme, updated_at) VALUES
        ('free', 'free', 'classic', ''), ('plus', 'legacy-plus', 'classic', ''),
        ('family', 'family-legacy', 'classic', ''), ('forever', 'legacy-forever', 'classic', ''),
        ('grandfathered', 'free', 'classic', ''),
        ('unreviewed', 'free', 'classic', ''), ('legacy', 'tier-2', 'classic', '');
      INSERT INTO users VALUES ('theme-grant', 'free', 'classic', '', TRUE);
      INSERT INTO beta_access_reviews VALUES
        ('free', 'not-grandfathered'), ('plus', 'not-grandfathered'),
        ('family', 'not-grandfathered'), ('forever', 'not-grandfathered'),
        ('grandfathered', 'grandfathered'),
        ('legacy', 'not-grandfathered'), ('theme-grant', 'not-grandfathered');
    `);
    let viewer = "free";
    const sql = async (strings, ...values) => {
      const query = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(query, values)).rows;
    };
    const actions = loadModule("app/actions/appearance.ts", {
      "next/cache": { revalidatePath: () => {} },
      "@/lib/auth": { requireUser: async () => ({ id: viewer, preferredLanguage: "en" }) },
      "@/lib/db": { getSql: () => sql },
      "@/lib/site-themes": themes,
      "@/lib/membership-plans": loadModule("lib/membership-plans.ts"),
    });
    for (const [plan, allowed] of [
      ["free", ["classic"]],
      ["plus", ["classic", "evergreen", "ocean"]],
      ["family", themes.siteThemes.map((theme) => theme.id)],
      ["forever", themes.siteThemes.map((theme) => theme.id)],
    ]) {
      viewer = plan;
      for (const theme of themes.siteThemes) {
        const result = await actions.saveSiteTheme({}, themeForm(theme.id));
        if (allowed.includes(theme.id)) assert.ok(result.success, `${plan}: ${theme.id}`);
        else assert.match(result.error, /could not be saved/, `${plan}: ${theme.id}`);
      }
    }
    for (viewer of ["family", "grandfathered", "unreviewed", "legacy", "theme-grant"]) {
      assert.ok((await actions.saveSiteTheme({}, themeForm("sunset"))).success, viewer);
    }
    viewer = "theme-grant";
    for (const theme of themes.siteThemes) {
      assert.ok((await actions.saveSiteTheme({}, themeForm(theme.id))).success, theme.id);
      assert.equal((await db.query("SELECT site_theme FROM users WHERE id = 'theme-grant'")).rows[0].site_theme, theme.id);
    }
    assert.equal((await db.query("SELECT site_theme FROM users WHERE id = 'free'")).rows[0].site_theme, "classic");
  } finally {
    await db.close();
  }
});

test("invalid or unauthenticated theme changes cannot write and missing users report an error", async () => {
  for (const invalid of [null, "", "custom", "CLASSIC"]) {
    const { actions, queries } = actionFixture();
    assert.ok((await actions.saveSiteTheme({}, themeForm(invalid))).error);
    assert.equal(queries.length, 0);
  }
  const anonymous = actionFixture(null);
  await assert.rejects(anonymous.actions.saveSiteTheme({}, themeForm("classic")), /Not authenticated/);
  assert.equal(anonymous.queries.length, 0);
  const missing = actionFixture({ id: "alice" }, false);
  assert.ok((await missing.actions.saveSiteTheme({}, themeForm("classic"))).error);
  assert.equal(missing.revalidated.length, 0);
});

test("appearance permits previewing unavailable themes without enabling their selection", () => {
  const Appearance = loadModule("app/my-profile/appearance.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: React,
    "@/app/actions/appearance": { saveSiteTheme: async () => ({}) },
    "@/lib/site-themes": themes,
  }).default;
  const html = renderToStaticMarkup(React.createElement(Appearance, {
    selectedTheme: "ocean", availableThemes: themes.siteThemes.map((theme) => theme.id), language: "en",
  }));
  assert.match(html, /Preview a site theme/);
  assert.doesNotMatch(html, /🔒|After beta|Available with|membership/i);
  for (const theme of themes.siteThemes) {
    assert.ok(html.includes(theme.name));
    assert.ok(!html.includes(theme.colors));
    assert.ok(!html.includes(theme.description));
  }
  assert.equal((html.match(/>Preview<\/button>/g) ?? []).length, themes.siteThemes.length);
  assert.match(html, /Currently selected/);
  assert.equal((html.match(/type="radio"/g) ?? []).length, themes.siteThemes.length);
  assert.equal((html.match(/checked=""/g) ?? []).length, 1);
  const ocean = html.match(/<input[^>]*value="ocean"[^>]*>/)?.[0];
  assert.ok(ocean);
  assert.match(ocean, /checked=""/);
  assert.doesNotMatch(html, /disabled=""/);
  const restricted = renderToStaticMarkup(React.createElement(Appearance, {
    selectedTheme: "sunset", availableThemes: ["classic"], language: "en",
  }));
  assert.match(restricted, /Preview only with your current membership/);
  assert.match(restricted, /<input(?=[^>]*disabled="")(?=[^>]*value="sunset")[^>]*>/);
  assert.match(restricted, /<input(?![^>]*disabled="")(?=[^>]*value="classic")[^>]*>/);
  assert.match(restricted, /<button type="button"(?![^>]*disabled)[^>]*aria-label="Preview: Sunset Memories"/);
  assert.match(restricted, /<button type="submit" disabled=""/);
  const spanish = renderToStaticMarkup(React.createElement(Appearance, {
    selectedTheme: "sunset", availableThemes: ["classic"], language: "es",
  }));
  assert.match(spanish, /Apariencia/);
  assert.match(spanish, /Sunset Memories/);
  assert.doesNotMatch(spanish, /Disponible con|🔒/);
  assert.match(spanish, /Guardar tema del sitio/);
  assert.match(spanish, /Solo vista previa con tu membresía actual/);
  assert.match(spanish, /<input(?=[^>]*disabled="")(?=[^>]*value="sunset")[^>]*>/);
});

test("theme-only migration grants existing accounts once without granting later accounts", {
  skip: process.env.THEME_TEST_PGLITE ? false : "Set THEME_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.THEME_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec("CREATE TABLE schema_migrations (version TEXT PRIMARY KEY); CREATE TABLE users (id TEXT PRIMARY KEY); INSERT INTO users VALUES ('existing');");
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "077_grandfather_theme_access.sql"), "utf8");
    await db.exec(migration);
    await db.exec("INSERT INTO users (id) VALUES ('later')");
    await db.exec(migration);
    assert.deepEqual((await db.query("SELECT id, theme_access_grandfathered FROM users ORDER BY id")).rows, [
      { id: "existing", theme_access_grandfathered: true },
      { id: "later", theme_access_grandfathered: false },
    ]);
  } finally {
    await db.close();
  }
});

test("theme action localizes account-specific validation and success", async () => {
  const { actions, queries } = actionFixture({ id: "alice", preferredLanguage: "es" });
  assert.match((await actions.saveSiteTheme({}, themeForm("invalid"))).error, /Elige un tema válido/);
  assert.equal(queries.length, 0);
  assert.match((await actions.saveSiteTheme({}, themeForm("classic"))).success, /Se guardó el tema/);
  assert.equal(queries[0].values[0], "classic");
});

test("theme sync uses the signed-in account and defaults guests to classic", async () => {
  for (const [user, allowed, expected] of [[null, [], "classic"], [{ id: "owner", siteTheme: "cottage" }, ["cottage"], "cottage"], [{ id: "owner", siteTheme: "cottage" }, ["classic"], "classic"]]) {
    const currentTheme = loadModule("app/current-theme.tsx", {
      "react/jsx-runtime": jsxRuntime,
      "@/lib/auth": { getCurrentUser: async () => user },
      "@/lib/entitlements": { getEntitlements: async () => ({ currentThemes: allowed }) },
      "@/lib/site-themes": themes,
      "./theme-sync": { default: () => null },
    }).default;
    assert.equal((await currentTheme()).props.theme, expected);
  }
});

test("theme accent and button text colors retain WCAG AA contrast", () => {
  const css = fs.readFileSync(path.join(root, "app", "globals.css"), "utf8");
  const luminance = (hex) => {
    const channels = hex.match(/[0-9a-f]{2}/gi).map((part) => {
      const channel = parseInt(part, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });

    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const contrast = (a, b) => {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
  };
  for (const theme of themes.siteThemes) {
    const rule = css.match(new RegExp(`\\[data-theme="${theme.id}"\\]\\s*\\{([^}]+)\\}`));
    assert.ok(rule, theme.id);
    const read = (name) => rule[1].match(new RegExp(`--nsg-${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1];
    const background = read("background");
    const cardBackground = theme.id === "evergreen" ? read("surface") : "#0f172a";
    for (const name of ["accent", "accent-light", "accent-hover"]) {
      assert.ok(contrast(background, read(name)) >= 4.5, `${theme.id}: ${name}`);
      assert.ok(contrast(cardBackground, read(name)) >= 4.5, `${theme.id}: ${name} on cards`);
    }
  }
  const evergreen = css.match(/\[data-theme="evergreen"\]\s*\{([^}]+)\}/)[1];
  const overrides = css.match(/:root\[data-theme="evergreen"\]\s*\{([^}]+)\}/)[1];
  const background = evergreen.match(/--nsg-background:\s*(#[0-9a-f]{6})/i)[1];
  const surface = evergreen.match(/--nsg-surface:\s*(#[0-9a-f]{6})/i)[1];
  for (const name of ["white", "slate-100", "slate-200", "slate-300", "slate-400", "slate-500", "slate-600",
    "rose-300", "red-200", "red-300", "amber-200", "amber-300", "emerald-200", "emerald-300"]) {
    const color = overrides.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1];
    assert.ok(color, name);
    assert.ok(contrast(background, color) >= 4.5, `evergreen: ${name} on background`);
    assert.ok(contrast(surface, color) >= 4.5, `evergreen: ${name} on surface`);
  }
  const videoLabel = css.match(/:root\[data-theme="evergreen"\] \[class~="text-white\/65"\]\s*\{\s*color:\s*(#[0-9a-f]{6})/i)?.[1];
  assert.ok(videoLabel);
  assert.ok(contrast("#92948f", videoLabel) >= 4.5, "evergreen: video label on its light gradient overlay");
  assert.match(css, /:root\[data-theme="evergreen"\] input::placeholder,\s*:root\[data-theme="evergreen"\] textarea::placeholder\s*\{\s*color:\s*var\(--color-slate-600\);\s*opacity:\s*1;/);
});

test("theme migration preserves users, defaults to classic, and persists individual choices", {
  skip: process.env.THEME_TEST_PGLITE ? false : "Set THEME_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.THEME_TEST_PGLITE);
  const db = new PGlite();
  const bootstrap = new PGlite();
  try {
    await db.exec("CREATE TABLE schema_migrations (version TEXT PRIMARY KEY); CREATE TABLE users (id TEXT PRIMARY KEY); INSERT INTO users VALUES ('alice'), ('bob');");
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "024_site_theme.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await db.query("UPDATE users SET site_theme = $1 WHERE id = $2", ["ocean", "alice"]);
    assert.deepEqual((await db.query("SELECT id, site_theme FROM users ORDER BY id")).rows, [
      { id: "alice", site_theme: "ocean" },
      { id: "bob", site_theme: "classic" },
    ]);
    await bootstrap.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const column = await bootstrap.query("SELECT column_default, is_nullable FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'site_theme'");
    assert.equal(column.rows[0].is_nullable, "NO");
    assert.match(column.rows[0].column_default, /classic/);
  } finally {
    await db.close();
    await bootstrap.close();
  }
});

test("saved theme follows the account across sessions without leaking to another user or a guest", {
  skip: process.env.THEME_TEST_PGLITE ? false : "Set THEME_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.THEME_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE schema_migrations (version TEXT PRIMARY KEY);
      CREATE TABLE users (
        id TEXT PRIMARY KEY, email TEXT, first_name TEXT, middle_name TEXT,
        last_name TEXT, display_name TEXT, membership TEXT, updated_at TEXT, time_zone TEXT,
        last_activity_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
      );
      CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT, expires_at TEXT, created_at TEXT);
      CREATE TABLE beta_access_reviews (user_id TEXT PRIMARY KEY, status TEXT NOT NULL);
      INSERT INTO users (id, membership) VALUES ('alice', 'free'), ('bob', 'free');
    `);
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "024_site_theme.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "060_preferred_language.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "077_grandfather_theme_access.sql"), "utf8"));
    for (const [token, user] of [["alice-device-1", "alice"], ["alice-device-2", "alice"], ["bob-device", "bob"]]) {
      await db.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", [
        crypto.createHash("sha256").update(token).digest("hex"), user, "2999-01-01T00:00:00.000Z",
      ]);
    }
    const sql = async (strings, ...values) => {
      const query = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(query, values)).rows;
    };
    sql.transaction = (queries) => Promise.all(queries);
    let token = "alice-device-1";
    let prefetch = false;
    const auth = loadModule("lib/auth.ts", {
      "server-only": {},
      "node:crypto": crypto,
      react: { cache: (fn) => fn },
      "next/headers": {
        cookies: async () => ({
          get: () => token ? { value: token } : undefined,
          delete: () => { token = null; },
          set: (_name, value) => { token = value; },
        }),
        headers: async () => new Headers(prefetch ? { "next-router-prefetch": "1" } : {}),
      },
      "next/navigation": { redirect: () => { throw new Error("Not authenticated"); } },
      "@/lib/db": { getSql: () => sql },
    });
    const action = loadModule("app/actions/appearance.ts", {
      "next/cache": { revalidatePath: () => {} },
      "@/lib/auth": auth,
      "@/lib/entitlements": { getEntitlements: async () => ({ currentThemes: themes.siteThemes.map((theme) => theme.id) }) },
      "@/lib/db": { getSql: () => sql },
      "@/lib/site-themes": themes,
      "@/lib/membership-plans": loadModule("lib/membership-plans.ts"),
    });
    const currentTheme = loadModule("app/current-theme.tsx", {
      "react/jsx-runtime": jsxRuntime,
      "@/lib/auth": auth,
      "@/lib/entitlements": { getEntitlements: async () => ({ currentThemes: themes.siteThemes.map((theme) => theme.id) }) },
      "@/lib/site-themes": themes,
      "./theme-sync": { default: () => null },
    }).default;

    await db.exec("UPDATE users SET last_activity_at = clock_timestamp() - interval '31 days' WHERE id = 'alice'");
    const before = (await db.query("SELECT last_activity_at FROM users WHERE id = 'alice'")).rows[0].last_activity_at;
    prefetch = true;
    await auth.getCurrentUser();
    assert.equal((await db.query("SELECT last_activity_at FROM users WHERE id = 'alice'")).rows[0].last_activity_at.getTime(), before.getTime());
    prefetch = false;
    await auth.getCurrentUser();
    assert.ok((await db.query("SELECT last_activity_at FROM users WHERE id = 'alice'")).rows[0].last_activity_at > before);

    assert.ok((await action.saveSiteTheme({}, themeForm("lavender"))).success);
    token = "alice-device-2";
    assert.equal((await currentTheme()).props.theme, "lavender");
    token = "bob-device";
    assert.equal((await currentTheme()).props.theme, "classic");
    token = "alice-device-1";
    await db.exec("UPDATE users SET last_activity_at = clock_timestamp() - interval '31 days' WHERE id = 'alice'");
    await auth.deleteCurrentSession();
    assert.equal(token, null);
    assert.ok((await db.query("SELECT last_activity_at FROM users WHERE id = 'alice'")).rows[0].last_activity_at > before);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM sessions WHERE user_id = 'alice'")).rows[0].n, 1);
    await db.exec("UPDATE users SET last_activity_at = clock_timestamp() - interval '31 days' WHERE id = 'alice'");
    await auth.createSession("alice");
    assert.equal((await auth.getCurrentUser()).id, "alice");
    assert.equal((await currentTheme()).props.theme, "lavender");
    assert.ok((await db.query("SELECT last_activity_at FROM users WHERE id = 'alice'")).rows[0].last_activity_at > before);
    token = null;
    assert.equal((await currentTheme()).props.theme, "classic");
  } finally {
    await db.close();
  }
});
