import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const configured = process.env.MEMBERSHIP_TEST_POSTGRES && process.env.MEMBERSHIP_TEST_PG;

function load(file, dependencies) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, process: { env: {
      MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED: "true", MEMBERSHIP_THEME_ENFORCEMENT_ENABLED: "true",
    } },
    require: (name) => {
      if (name === "@/lib/locales/quota") return load("lib\\locales\\quota.ts", {});
      if (name === "@/lib/locales/content-management") return load("lib\\locales\\content-management.ts", {});
      if (name === "@/lib/locales/cannot-open-until") return load("lib\\locales\\cannot-open-until.ts", {});
      if (name === "@/lib/request-language") return { getGuestLanguage: async () => "en" };
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

function database(client) {
  let pauseAfterGuard;
  const sql = (strings, ...values) => {
    const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
    return { text, values, then: (resolve, reject) => client.query(text, values).then((result) => result.rows).then(resolve, reject) };
  };
  sql.transaction = async (queries) => {
    await client.query("BEGIN");
    try {
      const results = [];
      for (const query of queries) {
        results.push(await query);
        if (pauseAfterGuard && query.text.includes("enforce_membership_quota")) {
          const pause = pauseAfterGuard;
          pauseAfterGuard = null;
          pause.reached();
          await pause.release;
        }
      }
      await client.query("COMMIT");
      return results;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  };
  sql.pauseGuard = () => {
    let reached, release;
    const waiting = new Promise((resolve) => { reached = resolve; });
    const resume = new Promise((resolve) => { release = resolve; });
    pauseAfterGuard = { reached, release: resume };
    return { waiting, release };
  };
  return sql;
}

async function waitForLock(reader, blocked, blocker) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const { rows } = await reader.query("SELECT $2::int = ANY(pg_blocking_pids($1::int)) AS blocked", [blocked, blocker]);
    if (rows[0].blocked) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Expected operation did not block on the first transaction");
}

test("membership writes serialize against competing publication, restoration, edits and plan changes", {
  skip: configured ? false : "Set MEMBERSHIP_TEST_POSTGRES and MEMBERSHIP_TEST_PG for isolated PostgreSQL.",
  timeout: 60_000,
}, async () => {
  const { Client } = createRequire(import.meta.url)(process.env.MEMBERSHIP_TEST_PG);
  const clients = Array.from({ length: 3 }, () => new Client({ connectionString: process.env.MEMBERSHIP_TEST_POSTGRES }));
  const [a, b, read] = clients;
  const schema = `membership_test_${randomUUID().replaceAll("-", "")}`;
  await Promise.all(clients.map((client) => client.connect()));
  try {
    await a.query(`CREATE SCHEMA "${schema}"`);
    await Promise.all(clients.map((client) => client.query(`SET search_path TO "${schema}"`)));
    await a.query(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await a.query(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', 'Test', 'User', id, 'full-name',
        CASE WHEN id IN ('downgrade', 'theme-downgrade') THEN 'legacy-plus' ELSE 'free' END, '2026', '2026'
      FROM unnest(ARRAY['publish', 'restore', 'edit', 'downgrade', 'rollback', 'photo', 'audio', 'video', 'capsules', 'theme-downgrade']) AS id;
      INSERT INTO beta_access_reviews (user_id, status)
      SELECT id, 'not-grandfathered' FROM users;
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      SELECT id || '-story-' || n, id, 'shared', 'Story', 'Existing', 'family', '2026', '2026'
      FROM unnest(ARRAY['publish', 'restore', 'edit', 'rollback']) AS id
      CROSS JOIN generate_series(1, 9) n;
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      SELECT 'downgrade-story-' || n, 'downgrade', 'shared', 'Story', 'Existing', 'family', '2026', '2026'
      FROM generate_series(1, 10) n;
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at, archived_at)
      VALUES ('archived', 'restore', 'shared', 'Story', 'Archived', 'family', '2026', '2026', CURRENT_TIMESTAMP);
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      VALUES ('capsule', 'edit', 'cannot-open-until', 'Capsule', '', 'private', '2026', '2026');
      INSERT INTO moments (id, user_id, kind, title, story, details_json, audience, created_at, updated_at)
      SELECT 'photo-' || n, 'photo', 'shared', 'Photo', '', '{"photoData":"photo"}', 'family', '2026', '2026'
      FROM generate_series(1, 24) n;
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      SELECT kind || '-moment-' || n, kind, 'shared', 'Media', '', 'family', '2026', '2026'
      FROM unnest(ARRAY['audio', 'video']) AS kind CROSS JOIN generate_series(1, 4) n;
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      SELECT 'audio-' || n, 'audio', 'audio-moment-' || n, 'audio-path-' || n, 'a.mp3', 'audio/mpeg', 1, 'attached'
      FROM generate_series(1, 4) n;
      INSERT INTO moment_videos (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      SELECT 'video-' || n, 'video', 'video-moment-' || n, 'video-path-' || n, 'v.mp4', 'video/mp4', 1, 'attached'
      FROM generate_series(1, 4) n;
      INSERT INTO moment_audio (id, user_id, pathname, filename, content_type, size_bytes, state)
      SELECT 'ready-audio-' || n, 'audio', 'ready-audio-path-' || n, 'a.mp3', 'audio/mpeg', 1, 'ready'
      FROM generate_series(1, 2) n;
      INSERT INTO moment_videos (id, user_id, pathname, filename, content_type, size_bytes, state)
      SELECT 'ready-video-' || n, 'video', 'ready-video-path-' || n, 'v.mp4', 'video/mp4', 1, 'ready'
      FROM generate_series(1, 2) n;
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      VALUES ('existing-capsule', 'capsules', 'cannot-open-until', 'Capsule', '', 'private', '2026', '2026');
    `);
    const plans = load("lib\\membership-plans.ts", {});
    const quota = load("lib\\membership-quota.ts", {
      "server-only": {}, "@/lib/membership-plans": plans,
    });
    const initial = load("lib\\moment-types.ts", {}).initialMomentDraft;
    const sqlA = database(a), sqlB = database(b);
    function actions(sql, userId) {
      const common = {
        "@/lib/auth": { getCurrentUser: async () => ({ id: userId, preferredLanguage: "en" }) },
        "@/lib/db": { getSql: () => sql },
        "@/lib/membership-quota": quota,
      };
      return {
        publish: load("lib\\moment-actions.ts", {
          ...common, "node:crypto": { randomUUID },
          "@/lib/password": { hashSecret: async () => "hash" },
          "@/lib/profile-photo": { validatePhoto: (value) => value },
          "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
          "@/lib/personal-moments-enabled": { personalMomentSendingEnabled: () => false },
          "@/lib/time-capsule-schedule": { timeCapsuleDelayMinutes: () => null },
        }).publishMoment,
        restore: load("app\\actions\\content-archive.ts", {
          ...common, "next/cache": { revalidatePath() {} },
        }).changeArchiveState,
        edit: load("app\\actions\\cannot-open-until.ts", {
          ...common, "node:crypto": { randomUUID },
          "next/cache": { revalidatePath() {} },
          "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => true },
          "@/lib/profile-photo": { validatePhoto: (value) => value },
        }).saveTimeCapsuleContent,
      };
    }
    const draft = { ...initial, title: "New story", story: "Memory", audience: "family" };
    async function compete(first, second) {
      const pause = sqlA.pauseGuard();
      const firstResult = first();
      await pause.waiting;
      const secondResult = second();
      try {
        await waitForLock(read, b.processID, a.processID);
      } finally {
        pause.release();
      }
      return Promise.all([firstResult, secondResult]);
    }
    let results = await compete(
      () => actions(sqlA, "publish").publish("shared", "", draft),
      () => actions(sqlB, "publish").publish("shared", "", draft),
    );
    assert.equal(results[0].success, true);
    assert.match(results[1].error, /story limit/);

    for (const [owner, kind, firstDraft, secondDraft, limit] of [
      ["photo", "shared",
        { ...draft, story: "", content: ["photo"], photoData: "photo" },
        { ...draft, story: "", content: ["photo"], photoData: "photo" }, /photo limit/],
      ["audio", "shared",
        { ...draft, story: "", content: ["voice"], audioUploadId: "ready-audio-1" },
        { ...draft, story: "", content: ["voice"], audioUploadId: "ready-audio-2" }, /audio Moment limit/],
      ["video", "shared",
        { ...draft, story: "", content: ["video"], videoUploadId: "ready-video-1" },
        { ...draft, story: "", content: ["video"], videoUploadId: "ready-video-2" }, /video limit/],
      ["capsules", "cannot-open-until",
        { ...draft, story: "", writtenMessage: "Message", releaseDate: "2099-01-01" },
        { ...draft, story: "", writtenMessage: "Message", releaseDate: "2099-01-01" }, /Cannot Open Until™ Moment limit/],
    ]) {
      results = await compete(
        () => actions(sqlA, owner).publish(kind, "", firstDraft),
        () => actions(sqlB, owner).publish(kind, "", secondDraft),
      );
      assert.equal(results[0].success, true, owner);
      assert.match(results[1].error, limit, owner);
    }

    const restoreForm = new FormData();
    for (const [key, value] of Object.entries({ id: "archived", kind: "moment", operation: "restore" })) restoreForm.set(key, value);
    results = await compete(
      () => actions(sqlA, "restore").restore({}, restoreForm),
      () => actions(sqlB, "restore").publish("shared", "", draft),
    );
    assert.match(results[0].success, /Restored/);
    assert.match(results[1].error, /story limit/);

    const editForm = new FormData();
    for (const [key, value] of Object.entries({
      id: "capsule", version: "2026", title: "Capsule", story: "New story",
      photoAction: "keep", audioAction: "keep", videoAction: "keep",
    })) editForm.set(key, value);
    results = await compete(
      () => actions(sqlA, "edit").edit({}, editForm),
      () => actions(sqlB, "edit").publish("shared", "", draft),
    );
    assert.match(results[0].success, /saved/i);
    assert.match(results[1].error, /story limit/);

    await a.query("BEGIN");
    await a.query("UPDATE users SET membership = 'free' WHERE id = 'downgrade'");
    const downgraded = actions(sqlB, "downgrade").publish("shared", "", draft);
    try {
      await waitForLock(read, b.processID, a.processID);
    } finally {
      await a.query("COMMIT");
    }
    assert.match((await downgraded).error, /story limit/);

    const appearance = load("app\\actions\\appearance.ts", {
      "next/cache": { revalidatePath() {} },
      "@/lib/auth": { requireUser: async () => ({ id: "theme-downgrade" }) },
      "@/lib/db": { getSql: () => sqlB },
      "@/lib/site-themes": load("lib\\site-themes.ts", {}),
      "@/lib/membership-plans": plans,
    });
    const themeForm = new FormData();
    themeForm.set("theme", "ocean");
    await a.query("BEGIN");
    await a.query("UPDATE users SET membership = 'free' WHERE id = 'theme-downgrade'");
    const themeRace = appearance.saveSiteTheme({}, themeForm);
    try {
      await waitForLock(read, b.processID, a.processID);
    } finally {
      await a.query("COMMIT");
    }
    assert.match((await themeRace).error, /not available/);
    assert.equal((await read.query("SELECT site_theme FROM users WHERE id = 'theme-downgrade'")).rows[0].site_theme, "classic");

    await a.query("BEGIN");
    await a.query("SELECT enforce_membership_quota($1, $2::jsonb, 'publish', NULL, 'shared', 'Story', 'keep', 'keep', 'keep')",
      ["rollback", quota.membershipQuotaPolicies()]);
    await a.query("INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at) VALUES ('rolled-back', 'rollback', 'shared', 'Story', 'Story', 'family', '2026', '2026')");
    const afterRollback = actions(sqlB, "rollback").publish("shared", "", draft);
    try {
      await waitForLock(read, b.processID, a.processID);
    } finally {
      await a.query("ROLLBACK");
    }
    assert.equal((await afterRollback).success, true);
    for (const owner of ["publish", "restore", "edit", "downgrade", "rollback"]) {
      const { rows } = await read.query("SELECT COUNT(*)::int AS count FROM moments WHERE user_id = $1 AND archived_at IS NULL AND story ~ '[^[:space:]]'", [owner]);
      assert.equal(rows[0].count, 10, owner);
    }
    assert.equal((await read.query("SELECT COUNT(*)::int AS count FROM moments WHERE user_id = 'photo' AND details_json::jsonb ->> 'photoData' <> ''")).rows[0].count, 25);
    assert.equal((await read.query("SELECT COUNT(*)::int AS count FROM moment_audio WHERE user_id = 'audio' AND state = 'attached'")).rows[0].count, 5);
    assert.equal((await read.query("SELECT COUNT(*)::int AS count FROM moment_videos WHERE user_id = 'video' AND state = 'attached'")).rows[0].count, 5);
    assert.equal((await read.query("SELECT COUNT(*)::int AS count FROM moments WHERE user_id = 'capsules' AND kind = 'cannot-open-until'")).rows[0].count, 2);
  } finally {
    await a.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await Promise.all(clients.map((client) => client.end()));
  }
});
