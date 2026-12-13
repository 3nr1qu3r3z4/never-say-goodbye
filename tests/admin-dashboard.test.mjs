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

test("dashboard displays health metrics without duplicate or visitor cards", async () => {
  const counts = {
    users: 3, completedProfiles: 1, profilePhotos: 2,
    pendingConnections: 1, acceptedConnections: 1, moments: 1, drafts: 0,
    futureMakers: 0, placeholders: 0, treeMembers: 3, membersWithMoments: 1,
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
    "@/lib/admin-dashboard-data": { getAdminDashboardData: async () => ({
      counts, checkoutEnabled, signups,
    }) },
  });
  const page = pageModule.default;
  let html = renderToStaticMarkup(await page());
  assert.doesNotMatch(html, /Unavailable|Visitor|Conversion|>Registered Users<\/dt>|>Completed Profiles<\/dt>|>Accepted Connections<\/dt>|>Moments Created<\/dt>/);
  assert.match(html, /Accounts Created<\/dt><dd[^>]*>3/);
  assert.match(html, /Current Profile Photos<\/dt><dd[^>]*>2/);
  assert.match(html, /First Moments Created<\/dt><dd[^>]*>1/);
  assert.match(html, /Connected Lives Established<\/dt><dd[^>]*>1/);
  assert.match(html, /Checkout Status<\/dt><dd[^>]*>Disabled/);
  assert.match(html, /Legacy Forever Accounts<\/dt><dd[^>]*>2/);
  assert.match(html, /Active Subscriptions<\/dt><dd[^>]*>3/);
  assert.match(html, /Pending Orders<\/dt><dd[^>]*>4/);
  assert.match(html, /Pending Connection Requests<\/dt><dd[^>]*>1/);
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

test("platform counts, billing status, and analytics retention in PostgreSQL", {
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
    for (const table of ["site_analytics_visitors", "site_analytics_visitor_days", "site_analytics_daily"]) {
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
    `);
    const data = loadModule("lib/admin-dashboard-data.ts", {
      "server-only": {}, "@/lib/admin": { requireFounder: async () => ({ id: "one" }) },
      "@/lib/db": dependencies["@/lib/db"], "@/lib/checkout-enabled": { isCheckoutEnabled: () => false },
    });
    const result = await data.getAdminDashboardData();
    assert.equal(result.counts.users, 3);
    assert.equal(result.counts.completedProfiles, 1);
    assert.equal(result.counts.profilePhotos, 2);
    assert.equal(result.counts.membersWithMoments, 2);
    assert.equal(result.counts.acceptedConnections, 1);
    assert.equal(result.counts.pendingConnections, 1);
    assert.equal(result.counts.moments, 3);
    assert.equal(result.counts.drafts, 1);
    assert.equal(result.counts.futureMakers, 1);
    assert.equal(result.counts.placeholders, 1);
    assert.equal(result.counts.treeMembers, 2);
    assert.equal(result.counts.foreverAccounts, 1);
    assert.equal(result.counts.activeSubscriptions, 1);
    assert.equal(result.counts.pendingOrders, 1);
    assert.equal(result.checkoutEnabled, false);
    assert.equal(result.signups[0].email, "two@example.test");
    assert.equal(result.signups[0].complete, false);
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
    assert.equal((await data.getAdminDashboardData()).counts.users, 3);
    env.SITE_ANALYTICS_ENABLED = "true";
    env.CRON_SECRET = "";
    assert.throws(() => analytics.siteAnalyticsEnabled(), /requires CRON_SECRET/);
    assert.equal((await data.getAdminDashboardData()).counts.users, 3);
  } finally {
    await db.close();
    await bootstrap.close();
  }
});
