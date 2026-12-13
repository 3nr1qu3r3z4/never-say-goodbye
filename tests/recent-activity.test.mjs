import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function load(file, dependencies = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  return exports;
}

const dashboardLocale = load("lib/locales/dashboard.ts");

test("activity timestamps show relative and account-local dates", () => {
  const { formatActivityTime } = load("lib/activity-time.ts");
  const now = Date.parse("2026-11-27T20:14:00Z");
  assert.equal(formatActivityTime("2026-11-27T20:12:00Z", "UTC", now), "2 minutes ago");
  assert.equal(formatActivityTime("2026-11-27T19:14:00Z", "UTC", now), "1 hour ago");
  assert.equal(formatActivityTime("2026-11-19T20:21:00Z", "America/New_York", now), "Nov 19, 2026 · 3:21 PM");
  assert.equal(formatActivityTime("2026-11-27T19:14:00Z", "UTC", Date.parse("2026-11-30T16:52:00Z")), "Nov 27, 2026 · 7:14 PM");
  assert.equal(formatActivityTime("invalid", "UTC", now), "Date unavailable");
  assert.equal(formatActivityTime("2026-11-27T20:12:00Z", "UTC", now, "es"), "hace 2 minutos");
  assert.equal(formatActivityTime("invalid", "UTC", now, "es"), "Fecha no disponible");
  assert.match(formatActivityTime("2026-11-19T20:21:00Z", "America/New_York", now, "es"), /19 nov 2026.*15:21/);
});

test("clear reports failure and refreshes only after success", async () => {
  let error = "", refreshes = 0, reject = true, operation;
  const component = load("app/dashboard/clear-recent-activity.tsx", {
    react: {
      useState: () => [error, (value) => { error = value; }],
      useTransition: () => [false, (callback) => { operation = callback(); }],
    },
    "react/jsx-runtime": {
      jsx: (type, props) => ({ type, props }),
      jsxs: (type, props) => ({ type, props }),
    },
    "next/navigation": { useRouter: () => ({ refresh: () => { refreshes++; } }) },
    "@/app/actions/recent-activity": { clearRecentActivity: async () => {
      if (reject) throw new Error("database unavailable");
    } },
    "@/lib/locales/dashboard": dashboardLocale,
  }).default;
  const items = [{ id: "moment-one", createdAt: "2026-01-01T00:00:00Z" }];
  component({ items, language: "en" }).props.children[0].props.onClick();
  await operation;
  assert.equal(refreshes, 0);
  assert.match(component({ items, language: "en" }).props.children[1].props.children, /Could not clear/);
  reject = false;
  component({ items, language: "en" }).props.children[0].props.onClick();
  await operation;
  assert.equal(refreshes, 1);
  assert.equal(error, "");
  assert.equal(component({ items: [], language: "en" }).props.children[0].props.disabled, true);
  reject = true;
  component({ items, language: "es" }).props.children[0].props.onClick();
  await operation;
  assert.match(component({ items, language: "es" }).props.children[1].props.children, /No se pudo borrar/);
});

test("clear acknowledges only the submitted activity for the viewer", {
  skip: process.env.CONNECTED_LIVES_TEST_PGLITE ? false : "Set CONNECTED_LIVES_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CONNECTED_LIVES_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "051_recent_activity_acknowledgments.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM schema_migrations WHERE version = '051_recent_activity_acknowledgments'")).rows[0].count, 1);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'
      FROM unnest(ARRAY['owner','recipient','other']) id;
      INSERT INTO moments (id, user_id, kind, title, created_at, updated_at)
      SELECT 'm' || n, 'owner', 'personal', 'Moment ' || n,
        '2026-01-0' || n || 'T00:00:00Z', '2026-01-0' || n || 'T00:00:00Z'
      FROM generate_series(1, 6) n;
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at, accepted_at)
      VALUES ('connection', 'owner', 'recipient', 'Recipient', 'Family', 'accepted',
        '2026-01-01T00:00:00Z', '2026-01-07T00:00:00Z', '2026-01-07T00:00:00Z');
      INSERT INTO notifications (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id, message, created_at, updated_at)
      VALUES ('feed', 'owner', 'recipient', 'family_shout_out', 'family_bulletin', 'bulletin', 'Family message', '2026-01-07T00:00:00Z', '2026-01-07T00:00:00Z'),
        ('personal', 'owner', 'recipient', 'personal_moment_received', 'moment', 'personal', 'Personal message', '2026-01-07T00:00:00Z', '2026-01-07T00:00:00Z'),
        ('lives', 'owner', 'recipient', 'connected_lives_accepted', 'connected_lives', 'connection', 'Connection accepted', '2026-01-07T00:00:00Z', '2026-01-07T00:00:00Z');
    `);
    const sql = async (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(text, values)).rows;
    };
    sql.transaction = (queries) => Promise.all(queries);
    const dashboard = load("lib/account-data.ts", {
      "server-only": {}, "@/lib/db": { getSql: () => sql }, "@/lib/locales/dashboard": dashboardLocale,
    });
    let user = { id: "owner" };
    let revalidations = 0;
    const action = load("app/actions/recent-activity.ts", {
      "next/cache": { revalidatePath: () => { revalidations++; } },
      "@/lib/auth": { requireUser: async () => { if (!user) throw new Error("Not authenticated"); return user; } },
      "@/lib/db": { getSql: () => sql },
    });
    const get = async (id, preferredLanguage = "en") => (await dashboard.getDashboardData({ id, preferredLanguage })).recentActivity;
    const visible = await get("owner");
    assert.deepEqual(Array.from(visible, (item) => item.id),
      ["connection-connection", "moment-m6", "moment-m5", "moment-m4", "moment-m3"]);
    assert.equal(Date.parse(visible[0].createdAt), Date.parse("2026-01-07T00:00:00Z"));
    const spanish = await get("owner", "es");
    assert.equal(spanish[0].action, "Conectado");
    assert.equal(spanish[0].detail, "recipient a Connected Lives™");
    assert.equal(spanish[1].action, "Creado");
    assert.equal(spanish[1].detail, "Moment 6");
    assert.equal((await get("recipient"))[0].id, "connection-connection");

    await db.exec(`INSERT INTO moments (id, user_id, kind, title, created_at, updated_at)
      VALUES ('new', 'owner', 'shared', 'New', '2026-01-08T00:00:00Z', '2026-01-08T00:00:00Z')`);
    const notifications = (await db.query("SELECT * FROM notifications ORDER BY id")).rows;
    await action.clearRecentActivity(visible);
    assert.equal(revalidations, 1);
    assert.deepEqual(Array.from(await get("owner"), (item) => item.id), ["moment-new", "moment-m2", "moment-m1"]);
    assert.equal((await get("recipient"))[0].id, "connection-connection");
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM moments")).rows[0].count, 7);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM connected_lives")).rows[0].count, 1);
    assert.deepEqual((await db.query("SELECT * FROM notifications ORDER BY id")).rows, notifications);
    await action.clearRecentActivity(visible);

    await db.exec(`INSERT INTO moments (id, user_id, kind, title, created_at, updated_at)
      VALUES ('after-clear', 'owner', 'personal', 'After clear', '2026-01-09T00:00:00Z', '2026-01-09T00:00:00Z')`);
    assert.equal((await get("owner"))[0].id, "moment-after-clear");

    user = { id: "other" };
    await assert.rejects(action.clearRecentActivity(visible), /Recent activity changed/);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM recent_activity_acknowledgments WHERE user_id = 'other'")).rows[0].count, 0);
    user = { id: "owner" };
    const current = await get("owner");
    await assert.rejects(action.clearRecentActivity([current[0], visible[0], { id: "moment-foreign", createdAt: current[0].createdAt }]), /Recent activity changed/);
    assert.equal((await get("owner"))[0].id, "moment-after-clear");
    await assert.rejects(action.clearRecentActivity([current[0], current[0]]), /Invalid recent activity/);

    await db.exec("UPDATE connected_lives SET accepted_at = '2026-01-10T00:00:00Z' WHERE id = 'connection'");
    assert.equal((await get("owner"))[0].id, "connection-connection");
    user = null;
    await assert.rejects(action.clearRecentActivity(current), /Not authenticated/);
  } finally {
    await db.close();
  }
});
