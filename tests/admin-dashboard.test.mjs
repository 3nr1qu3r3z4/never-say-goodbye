import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import crypto from "node:crypto";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies = {}, globals = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports, Response, console, ...globals,
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

test("admin deletion honors the safety flags and reports shared-rights review", async () => {
  const env = {};
  let requests = 0;
  const sql = async (strings) => {
    if (strings.join("").includes("SELECT id, username")) {
      return [{ id: "member", username: "member", membership: "legacy-forever", accountStatus: "active" }];
    }
    requests++;
    throw Object.assign(new Error("Review required"), { code: "NSG01" });
  };
  const actions = loadModule("app/actions/admin-users.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/admin": { requireFounder: async () => ({ id: "founder" }), isFounder: () => false },
    "@/lib/db": { getSql: () => sql },
    "@/lib/account-deletion-worker": { processAccountDeletions: async () => { throw new Error("unexpected worker"); } },
  }, { process: { env } });
  const form = new FormData();
  form.set("id", "member");
  form.set("action", "delete");
  form.set("confirm", "on");
  assert.match((await actions.adminUserAction({}, form)).error, /unavailable/);
  assert.equal(requests, 0);
  env.ACCOUNT_DELETION_ENABLED = "true";
  env.ACCOUNT_REMOVAL_RETENTION_ENABLED = "true";
  assert.match((await actions.adminUserAction({}, form)).error, /review of shared Honored Lives/);
  assert.equal(requests, 1);
});

test("founder authorization fails closed and guards data access", async () => {
  const env = {};
  let user = { id: "ordinary" };
  const admin = loadModule("lib/admin.ts", {
    "server-only": {},
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { requireUser: async () => user },
  }, { process: { env } });
  assert.equal(admin.isFounder(user), false);
  env.FOUNDER_USER_IDS = " founder-id, another-id ";
  assert.equal(admin.isFounder(user), false);
  await assert.rejects(admin.requireFounder(), /not found/);
  user = { id: "founder-id" };
  assert.equal(admin.isFounder(user), true);
  assert.equal((await admin.requireFounder()).id, "founder-id");

  let queries = 0;
  const data = loadModule("lib/admin-dashboard-data.ts", {
    "server-only": {},
    "@/lib/admin": { requireFounder: async () => { throw new Error("not found"); } },
    "@/lib/db": { getSql: () => { queries++; } },
    "@/lib/checkout-enabled": { isCheckoutEnabled: () => false },
  });
  await assert.rejects(data.getAdminDashboardData(), /not found/);
  assert.equal(queries, 0);
});

test("dashboard displays requested controls and honestly identifies unavailable data", async () => {
  const counts = {
    users: 3, activeUsers: 2,
    foreverAccounts: 2, activeSubscriptions: 3, pendingOrders: 4,
  };
  let checkoutEnabled = false;
  let language = "en";
  let signups = [{ name: "New Member", email: "member@example.test", createdAt: "2026-01-02T00:00:00Z", complete: true }];
  const pageModule = loadModule("app/admin-dashboard/page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, href, ...props }) => React.createElement("a", { href, ...props }, children) },
    "@/lib/request-language": { getRequestLanguage: async () => language },
    "@/lib/locales/admin-dashboard": loadModule("lib/locales/admin-dashboard.ts"),
    "./period-stat": loadModule("app/admin-dashboard/period-stat.tsx", { react: React, "react/jsx-runtime": jsxRuntime }),
    "@/lib/admin-dashboard-data": { getAdminDashboardData: async () => ({
      counts, checkoutEnabled, signups, analyticsStatus: "disabled", visitors: null,
      signupTrackingSince: "2026-01-01 12:00:00 UTC",
      created: { today: 1, week: 2, month: 3 }, deleted: { today: 0, week: 1, month: 1 },
    }) },
  });
  const page = pageModule.default;
  let html = renderToStaticMarkup(await page());
  assert.doesNotMatch(html, /Current Profile Photos|First Moments Created|Connected Lives Established|Platform Activity/);
  assert.match(html, /Accounts Created/);
  assert.match(html, /Anonymous counting began 2026-01-01 12:00:00 UTC\. Earlier signups are not included/);
  assert.match(html, /Active Sessions Now<\/dt><dd[^>]*>2/);
  assert.match(html, /Total Accounts<\/dt><dd[^>]*>3/);
  assert.match(html, /Visitor analytics is disabled/);
  assert.match(html, /Accounts Deleted/);
  assert.match(html, /Service &amp; Complaint Requests/);
  assert.match(html, /Requests are currently handled by email/);
  assert.match(html, />Unavailable<\/dd>/);
  assert.match(html, /aria-pressed="true"[^>]*>Today<\/button>/);
  assert.match(html, /aria-pressed="false"[^>]*>This Week<\/button>/);
  assert.match(html, /action="\/admin-dashboard" method="get"/);
  assert.match(html, /href="\/admin-dashboard\/lifetime"/);
  assert.match(html, /Checkout Status<\/dt><dd[^>]*>Disabled/);
  assert.match(html, /Legacy Forever Accounts<\/dt><dd[^>]*>2/);
  assert.match(html, /Active Subscriptions<\/dt><dd[^>]*>3/);
  assert.match(html, /Pending Orders<\/dt><dd[^>]*>4/);
  assert.match(html, /member@example\.test/);
  assert.match(html, /2026-01-02/);
  checkoutEnabled = true;
  html = renderToStaticMarkup(await page());
  assert.match(html, /Checkout Status<\/dt><dd[^>]*>Enabled/);
  language = "es";
  html = renderToStaticMarkup(await page());
  assert.match(html, /Panel de administración/);
  assert.match(html, /Estado de compras<\/dt><dd[^>]*>Activadas/);
  assert.match(html, /02\/01\/2026/);
  assert.match(html, /New Member/);
  assert.doesNotMatch(html, /Admin Dashboard|Recent Signups/);
  const metadata = await pageModule.generateMetadata();
  assert.equal(metadata.title, "Panel de administración | Never Say Goodbye");
  assert.equal(metadata.openGraph.title, metadata.title);
  assert.equal(metadata.twitter.title, metadata.title);
  assert.equal(metadata.robots.index, false);
  signups = [];
  assert.match(renderToStaticMarkup(await page()), /Aún no hay usuarios registrados/);
});

test("period controls switch between their corresponding counts", () => {
  let selected = "today";
  const component = loadModule("app/admin-dashboard/period-stat.tsx", {
    react: { useState: () => [selected, (value) => { selected = value; }] },
    "react/jsx-runtime": jsxRuntime,
  });
  const props = {
    label: "Accounts", counts: { today: 1, week: 5, month: 9 }, language: "en",
    labels: { today: "Today", week: "This Week", month: "This Month", period: "Time period", unavailable: "Unavailable" },
  };
  const render = () => component.PeriodStat(props);
  const buttons = (tree) => tree.props.children[0].props.children[1].props.children;
  assert.equal(render().props.children[1].props.children, "1");
  buttons(render())[1].props.onClick();
  assert.equal(render().props.children[1].props.children, "5");
  assert.equal(buttons(render())[1].props["aria-pressed"], true);
  buttons(render())[2].props.onClick();
  assert.equal(render().props.children[1].props.children, "9");
  assert.equal(buttons(render())[2].props["aria-pressed"], true);
});

test("user management opens under the chosen account and pages, searches, and sorts the directory", () => {
  const state = [];
  let hook = 0;
  const component = loadModule("app/admin-dashboard/users/user-management-controls.tsx", {
    react: {
      Fragment: React.Fragment,
      useState: (initial) => {
        const index = hook++;
        if (!(index in state)) state[index] = initial;
        return [state[index], (value) => { state[index] = value; }];
      },
      useMemo: (calculate) => calculate(),
      useActionState: () => [{}, async () => {}, false],
    },
    "react/jsx-runtime": jsxRuntime,
    "@/app/actions/admin-users": { adminUserAction: async () => ({}) },
  }).default;
  const users = Array.from({ length: 125 }, (_, index) => {
    const number = index + 1;
    return {
      id: `id-${number}`, username: `user-${number}`, displayName: `Member ${number}`,
      email: `member-${number}@example.test`, createdAt: new Date(Date.UTC(2026, 0, number)).toISOString(),
      accountStatus: "active", restrictionState: null, membership: "legacy-forever",
    };
  });
  const render = () => { hook = 0; return component({ users, usage: {}, actions: [] }); };
  const findAll = (node, predicate) => {
    if (Array.isArray(node)) return node.flatMap((child) => findAll(child, predicate));
    if (!node || typeof node !== "object" || !node.props) return [];
    return [...(predicate(node) ? [node] : []), ...findAll(node.props.children, predicate)];
  };
  const button = (tree, label) => findAll(tree, (node) => node.type === "button" && node.props.children === label);
  const select = (tree, label) => findAll(tree, (node) => node.type === "select" && (
    label === "Accounts per page" ? node.props.value === state[2] : node.props["aria-label"] === label
  ))[0];
  let tree = render();
  let html = renderToStaticMarkup(tree);
  assert.match(html, /Showing 1–10 of 125 accounts/);
  assert.match(html, /Member 125/);
  assert.doesNotMatch(html, /Member 115</);
  button(tree, "Manage")[1].props.onClick();
  html = renderToStaticMarkup(render());
  assert.ok(html.indexOf("<strong>Member 124</strong>") < html.indexOf('aria-label="Manage Member 124"'));
  assert.ok(html.indexOf('aria-label="Manage Member 124"') < html.indexOf("<strong>Member 123</strong>"));
  assert.match(html, /name="id" value="id-124"/);

  tree = render();
  button(tree, "Manage")[2].props.onClick();
  html = renderToStaticMarkup(render());
  assert.match(html, /aria-label="Manage Member 123"/);
  assert.doesNotMatch(html, /aria-label="Manage Member 124"/);
  assert.match(html, /name="id" value="id-123"/);
  tree = render();
  button(tree, "Next")[0].props.onClick();
  tree = render();
  html = renderToStaticMarkup(tree);
  assert.match(html, /Showing 11–20 of 125 accounts/);
  assert.doesNotMatch(html, /aria-label="Manage Member 123"/);
  button(tree, "Previous")[0].props.onClick();
  tree = render();
  assert.match(renderToStaticMarkup(tree), /Showing 1–10 of 125 accounts/);
  select(tree, "Accounts per page").props.onChange({ target: { value: "50" } });
  tree = render();
  assert.match(renderToStaticMarkup(tree), /Showing 1–50 of 125 accounts/);
  select(tree, "Accounts per page").props.onChange({ target: { value: "100" } });
  tree = render();
  assert.match(renderToStaticMarkup(tree), /Showing 1–100 of 125 accounts/);

  const search = findAll(tree, (node) => node.type === "input" && node.props.placeholder?.startsWith("Search username"))[0];
  search.props.onChange({ target: { value: "member-1@example.test" } });
  tree = render();
  html = renderToStaticMarkup(tree);
  assert.match(html, /Showing 1–1 of 1 accounts/);
  assert.match(html, /<strong>Member 1<\/strong>/);
  search.props.onChange({ target: { value: "not-an-account" } });
  assert.match(renderToStaticMarkup(render()), /No accounts found/);
  search.props.onChange({ target: { value: "" } });
  tree = render();
  select(tree, "Sort accounts").props.onChange({ target: { value: "created-asc" } });
  html = renderToStaticMarkup(render());
  assert.ok(html.indexOf("<strong>Member 1</strong>") < html.indexOf("<strong>Member 2</strong>"));
  assert.doesNotMatch(html, /<strong>Member 125<\/strong>/);
});

test("Forever reconciliation updates every incomplete account without changing timestamps", {
  skip: process.env.ADMIN_TEST_PGLITE ? false : "Set ADMIN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.ADMIN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE schema_migrations (version TEXT PRIMARY KEY);
      CREATE TABLE users (
        id TEXT PRIMARY KEY, membership TEXT NOT NULL,
        theme_access_grandfathered BOOLEAN NOT NULL DEFAULT FALSE, updated_at TEXT NOT NULL
      );
      CREATE TABLE lifetime_memberships (current_owner_user_id TEXT REFERENCES users(id));
      CREATE TABLE beta_access_reviews (
        user_id TEXT PRIMARY KEY REFERENCES users(id), status TEXT NOT NULL,
        reviewed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
      );
      INSERT INTO users VALUES
        ('free', 'free', FALSE, 'unchanged'),
        ('partial', 'legacy-forever', FALSE, 'unchanged'),
        ('forever', 'legacy-forever', TRUE, 'unchanged');
    `);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "079_admin_users_and_forever_reconciliation.sql"), "utf8");
    await db.exec(migration);
    assert.deepEqual((await db.query("SELECT id, membership, theme_access_grandfathered, updated_at FROM users ORDER BY id")).rows, [
      { id: "forever", membership: "legacy-forever", theme_access_grandfathered: true, updated_at: "unchanged" },
      { id: "free", membership: "legacy-forever", theme_access_grandfathered: true, updated_at: "unchanged" },
      { id: "partial", membership: "legacy-forever", theme_access_grandfathered: true, updated_at: "unchanged" },
    ]);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM lifetime_memberships")).rows[0].count, 3);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM beta_access_reviews WHERE status = 'grandfathered'")).rows[0].count, 3);
  } finally {
    await db.close();
  }
});

test("signup aggregates start at migration and survive deletion without counting failed transactions", {
  skip: process.env.ADMIN_TEST_PGLITE ? false : "Set ADMIN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.ADMIN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec("CREATE TABLE schema_migrations (version TEXT PRIMARY KEY); CREATE TABLE users (id TEXT PRIMARY KEY); INSERT INTO users VALUES ('existing');");
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "076_anonymous_signup_counts.sql"), "utf8");
    await db.exec(migration);
    const started = (await db.query("SELECT started_at::text FROM account_signup_tracking")).rows[0].started_at;
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM account_signup_daily")).rows[0].n, 0);
    await db.exec("INSERT INTO users VALUES ('new'), ('newer');");
    await assert.rejects(db.exec("INSERT INTO users VALUES ('new');"));
    await db.exec("BEGIN; INSERT INTO users VALUES ('rolled-back'); ROLLBACK;");
    await db.exec("DELETE FROM users WHERE id = 'new';");
    assert.equal((await db.query("SELECT SUM(signup_count)::int AS n FROM account_signup_daily")).rows[0].n, 2);
    await db.exec(migration);
    assert.equal((await db.query("SELECT started_at::text FROM account_signup_tracking")).rows[0].started_at, started);
    await db.exec("INSERT INTO users VALUES ('third');");
    assert.equal((await db.query("SELECT SUM(signup_count)::int AS n FROM account_signup_daily")).rows[0].n, 3);
  } finally {
    await db.close();
  }
});

test("dashboard counts, billing status, and analytics retention in PostgreSQL", {
  skip: process.env.ADMIN_TEST_PGLITE ? false : "Set ADMIN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.ADMIN_TEST_PGLITE);
  const db = new PGlite();
  const bootstrap = new PGlite();
  try {
    const migrations = fs.readdirSync(path.join(root, "db", "migrations"))
      .filter((file) => /^\d+_.+\.sql$/.test(file)).sort();
    for (const file of migrations) {
      await db.exec(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"));
    }
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "019_site_analytics.sql"), "utf8"));
    await bootstrap.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    for (const table of ["site_analytics_visitors", "site_analytics_visitor_days", "site_analytics_daily", "account_signup_tracking", "account_signup_daily"]) {
      const query = `SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`;
      assert.deepEqual((await db.query(query, [table])).rows, (await bootstrap.query(query, [table])).rows);
    }

    const sql = (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return db.query(text, values).then((result) => result.rows);
    };
    sql.transaction = (queries) => Promise.all(queries);
    const env = { SITE_ANALYTICS_ENABLED: "true", CRON_SECRET: "secret", NODE_ENV: "production" };
    const jar = new Map();
    const cookieStore = {
      get: (name) => jar.has(name) ? { value: jar.get(name) } : undefined,
      set: (name, value, options) => {
        assert.equal(options.httpOnly, true);
        assert.equal(options.secure, true);
        jar.set(name, value);
      },
    };
    const dependencies = {
      "server-only": {},
      "next/headers": { cookies: async () => cookieStore },
      "@/lib/db": { getSql: () => sql },
    };
    const analytics = loadModule("lib/site-analytics.ts", dependencies, { process: { env } });
    const route = loadModule("app/api/site-visit/route.ts", {
      "node:crypto": crypto, "next/headers": dependencies["next/headers"],
      "@/lib/db": dependencies["@/lib/db"], "@/lib/site-analytics": analytics,
    }, { process: { env } });
    const request = () => new Request("https://example.test/api/site-visit", {
      method: "POST", headers: { "X-NSG-Analytics": "1", "sec-fetch-site": "same-origin" },
    });
    assert.equal((await route.POST(new Request("https://example.test/api/site-visit", { method: "POST" }))).status, 403);
    assert.equal((await route.POST(request())).status, 204);
    assert.equal((await route.POST(request())).status, 204);
    assert.equal((await db.query("SELECT visits::int AS visits FROM site_analytics_daily")).rows[0].visits, 1);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM site_analytics_visitor_days")).rows[0].count, 1);
    await analytics.attributeSignup();
    jar.delete(analytics.visitCookieName);
    assert.equal((await route.POST(request())).status, 204);
    assert.equal((await db.query("SELECT visits::int AS visits FROM site_analytics_daily")).rows[0].visits, 2);

    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at, bio, profile_photo_data)
      VALUES ('one', 'one@example.test', 'hash', 'One', 'User', 'One', 'full-name', 'free', '2026-01-01', '2026-01-01', 'Biography', 'photo'),
             ('two', 'two@example.test', 'hash', 'Two', 'User', 'Two', 'full-name', 'legacy-forever', '2026-02-01', '2026-02-01', '  ', 'photo'),
             ('three', 'three@example.test', 'hash', 'Three', 'User', 'Three', 'full-name', 'free', '2025-01-01', '2025-01-01', '', NULL);
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'one', 'Tree', '2026-01-01', '2026-01-01');
      INSERT INTO legacy_tree_members (tree_id, user_id, joined_at)
      VALUES ('tree', 'one', '2026-01-01'), ('tree', 'two', '2026-01-01');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('placeholder', 'tree', 'one', 'Family', 'Family Member', '2026-01-01', '2026-01-01');
      INSERT INTO future_moment_makers (id, owner_user_id, name, relationship, archived_at, created_at, updated_at)
      VALUES ('future', 'one', 'Future', 'Family Member', CURRENT_TIMESTAMP, '2026-01-01', '2026-01-01');
      INSERT INTO moments (id, user_id, kind, title, archived_at, created_at, updated_at)
      VALUES ('moment', 'one', 'shared', 'Story', NULL, '2026-01-01', '2026-01-01'),
             ('archived', 'one', 'shared', 'Archived', CURRENT_TIMESTAMP, '2026-01-01', '2026-01-01'),
             ('another', 'two', 'shared', 'Another', NULL, '2026-01-01', '2026-01-01');
      INSERT INTO drafts (id, user_id, kind, payload_json, created_at, updated_at)
      VALUES ('draft', 'one', 'shared', '{}', '2026-01-01', '2026-01-01');
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'one', 'two', 'Two', 'Family', 'pending', '2026-01-01', '2026-01-01'),
             ('accepted', 'one', 'three', 'Three', 'Family', 'accepted', '2026-01-01', '2026-01-01'),
             ('duplicate', 'three', 'one', 'One', 'Family', 'accepted', '2026-01-01', '2026-01-01'),
             ('orphan-accepted', 'one', NULL, 'Deleted', 'Family', 'accepted', '2026-01-01', '2026-01-01'),
             ('orphan-pending', 'one', NULL, 'Deleted', 'Family', 'pending', '2026-01-01', '2026-01-01');
      INSERT INTO billing_orders (user_id, product_key, price_id, amount_cents, currency, billing_type, status, stripe_customer_id, initial_payment_verified_at, video_capacity)
      VALUES ('one', 'legacy-plus', 'price_plus', 499, 'usd', 'subscription', 'active', 'cus_one', CURRENT_TIMESTAMP, 0),
             ('two', 'family-legacy', 'price_family', 799, 'usd', 'subscription', 'past_due', 'cus_two', CURRENT_TIMESTAMP, 0),
             ('two', 'legacy-plus', 'price_plus', 499, 'usd', 'subscription', 'canceled', 'cus_two', CURRENT_TIMESTAMP, 0),
             ('one', 'more-moments-free', 'price_addon', 299, 'usd', 'one-time', 'pending', 'cus_one', NULL, 10);
      INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
      VALUES ('a', 'one', '2999-01-01T00:00:00.000Z', '2026-01-01'),
             ('b', 'one', '2999-01-01T00:00:00.000Z', '2026-01-01'),
             ('c', 'two', '2000-01-01T00:00:00.000Z', '2026-01-01');
      INSERT INTO account_signup_daily (signup_date, signup_count)
      VALUES ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 1, 4),
             ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 8, 5),
             ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 32, 6);
      INSERT INTO account_signup_daily (signup_date, signup_count)
      VALUES (date_trunc('week', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 1, 7)
      ON CONFLICT (signup_date) DO UPDATE SET signup_count = account_signup_daily.signup_count + EXCLUDED.signup_count;
      INSERT INTO account_signup_daily (signup_date, signup_count)
      VALUES (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 1, 11)
      ON CONFLICT (signup_date) DO UPDATE SET signup_count = account_signup_daily.signup_count + EXCLUDED.signup_count;
      INSERT INTO account_deletion_audit (request_id, requested_at, completed_at, media_jobs)
      VALUES ('00000000-0000-0000-0000-000000000001', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0),
             ('00000000-0000-0000-0000-000000000002', CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP - INTERVAL '1 day', 0),
             ('00000000-0000-0000-0000-000000000003', CURRENT_TIMESTAMP - INTERVAL '8 days', CURRENT_TIMESTAMP - INTERVAL '8 days', 0);
      INSERT INTO site_analytics_visitor_days (visitor_id, visit_date)
      SELECT visitor_id, (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 1 FROM site_analytics_visitors ORDER BY visitor_id LIMIT 1;
      INSERT INTO site_analytics_visitors (visitor_id) VALUES ('older');
      INSERT INTO site_analytics_visitor_days (visitor_id, visit_date)
      VALUES ('older', (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 8);
    `);
    const data = loadModule("lib/admin-dashboard-data.ts", {
      "server-only": {}, "@/lib/admin": { requireFounder: async () => ({ id: "one" }) },
      "@/lib/db": dependencies["@/lib/db"], "@/lib/checkout-enabled": { isCheckoutEnabled: () => false },
    }, { process: { env } });
    const result = await data.getAdminDashboardData();
    assert.equal(result.counts.users, 3);
    assert.equal(result.counts.activeUsers, 1);
    assert.equal(result.counts.foreverAccounts, 1);
    assert.equal(result.counts.activeSubscriptions, 1);
    assert.equal(result.counts.pendingOrders, 1);
    assert.equal(result.checkoutEnabled, false);
    assert.equal(result.signups[0].email, "two@example.test");
    assert.equal(result.signups[0].complete, false);
    assert.match(result.signupTrackingSince, /UTC$/);
    const [boundaries] = (await db.query(`
      SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 1 >= date_trunc('week', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS yesterday_week,
        (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 1 >= date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS yesterday_month,
        (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 8 >= date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS eight_month,
        date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 1 >= date_trunc('week', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS prior_month_in_week,
        date_trunc('week', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 1 >= date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS prior_week_in_month
    `)).rows;
    assert.equal(result.created.today, 3);
    assert.equal(result.created.week, 3 + (boundaries.yesterday_week ? 4 : 0) + (boundaries.prior_month_in_week ? 11 : 0));
    assert.equal(result.created.month, 3 + (boundaries.yesterday_month ? 4 : 0) + (boundaries.eight_month ? 5 : 0) + (boundaries.prior_week_in_month ? 7 : 0));
    assert.equal(result.deleted.today, 1);
    assert.equal(result.deleted.week, 1 + (boundaries.yesterday_week ? 1 : 0));
    assert.equal(result.deleted.month, 1 + (boundaries.yesterday_month ? 1 : 0) + (boundaries.eight_month ? 1 : 0));
    assert.equal(result.visitors.today, 1);
    assert.equal(result.visitors.week, 1);
    assert.equal(result.visitors.month, 1 + (boundaries.eight_month ? 1 : 0));
    await db.exec(`
      INSERT INTO site_analytics_visitors (visitor_id, last_seen_at, signup_at)
      VALUES ('old', CURRENT_TIMESTAMP - INTERVAL '91 days', CURRENT_TIMESTAMP - INTERVAL '91 days'),
             ('active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP - INTERVAL '91 days');
      INSERT INTO site_analytics_visitor_days (visitor_id, visit_date)
      VALUES ('old', (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 90);
    `);
    const cron = loadModule("app/api/cron/site-analytics/route.ts", {
      "next/server": { connection: async () => {} },
      "@/lib/db": dependencies["@/lib/db"],
    }, { process: { env } });
    assert.equal((await cron.GET(new Request("https://example.test/"))).status, 401);
    assert.equal((await cron.GET(new Request("https://example.test/", { headers: { authorization: "Bearer secret" } }))).status, 204);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM site_analytics_visitors WHERE visitor_id = 'old'")).rows[0].count, 0);
    assert.equal((await db.query("SELECT signup_at FROM site_analytics_visitors WHERE visitor_id = 'active'")).rows[0].signup_at, null);
    assert.equal((await db.query("SELECT visits::int AS visits FROM site_analytics_daily")).rows[0].visits, 2);

    env.SITE_ANALYTICS_ENABLED = "false";
    assert.equal((await data.getAdminDashboardData()).analyticsStatus, "disabled");
    assert.equal((await data.getAdminDashboardData()).visitors, null);
    env.SITE_ANALYTICS_ENABLED = "true";
    env.CRON_SECRET = "";
    assert.throws(() => analytics.siteAnalyticsEnabled(), /requires CRON_SECRET/);
    assert.equal((await data.getAdminDashboardData()).analyticsStatus, "misconfigured");
    assert.equal((await data.getAdminDashboardData()).visitors, null);
  } finally {
    await db.close();
    await bootstrap.close();
  }
});
