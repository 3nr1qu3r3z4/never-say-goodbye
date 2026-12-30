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

function load(file, dependencies, env = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, process: { env },
    require: (name) => {
      if (name === "@/lib/tree-identity-errors") return load("lib\\tree-identity-errors.ts", {});
      if (name === "@/lib/locales/quota") return load("lib\\locales\\quota.ts", {});
      if (name === "@/lib/locales/content-management") return load("lib\\locales\\content-management.ts", {});
      if (name === "@/lib/locales/cannot-open-until") return load("lib\\locales\\cannot-open-until.ts", {});
      if (name === "@/lib/request-language") return { getGuestLanguage: async () => "en" };
      if (name === "@/lib/membership-quota" && !(name in dependencies)) {
        return load("lib\\membership-quota.ts", {
          "server-only": {}, "@/lib/membership-plans": load("lib\\membership-plans.ts", {}),
        });
      }
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

test("quota errors use the account language without changing recognition", () => {
  const { membershipQuotaError } = load("lib\\membership-quota.ts", {
    "server-only": {}, "@/lib/membership-plans": load("lib\\membership-plans.ts", {}),
  });
  const error = { code: "P0001", message: "NSG_MEMBERSHIP_QUOTA:photos" };
  assert.equal(membershipQuotaError(error), "This would exceed your plan's photo limit. Manage content or choose an eligible plan.");
  assert.equal(membershipQuotaError(error, "es"), "Esto superaría el límite de fotos de tu plan. Administra tu contenido o elige un plan disponible.");
  assert.equal(membershipQuotaError({ code: "P0001", message: "NSG_MEMBERSHIP_QUOTA:unknown" }, "es"), null);
});

test("family-only publication is gated and preserves beta access and saved drafts", {
  skip: process.env.MEMBERSHIP_TEST_PGLITE ? false : "Set MEMBERSHIP_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.MEMBERSHIP_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "038_membership_family_audience.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    for (const [id, membership, review] of [
      ["free", "free", "not-grandfathered"],
      ["plus", "legacy-plus", "not-grandfathered"],
      ["family", "family-legacy", "not-grandfathered"],
      ["forever", "legacy-forever", "not-grandfathered"],
      ["grandfathered", "free", "grandfathered"],
      ["unreviewed", "free", null],
      ["legacy", "tier-2", "not-grandfathered"],
      ["directed", "free", "not-grandfathered"],
      ["friend", "free", "not-grandfathered"],
    ]) {
      await db.query(`INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
        VALUES ($1, $2, 'hash', 'Test', 'User', 'Test', 'full-name', $3, '2026', '2026')`,
      [id, `${id}@example.test`, membership]);
      if (review) await db.query("INSERT INTO beta_access_reviews (user_id, status) VALUES ($1, $2)", [id, review]);
    }
    const sql = (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return { text, values, then: (resolve, reject) => db.query(text, values).then((result) => result.rows).then(resolve, reject) };
    };
    sql.transaction = (queries) => db.transaction(async (tx) => {
      const results = [];
      for (const query of queries) results.push((await tx.query(query.text, query.values)).rows);
      return results;
    });

    let viewer = "free";
    const env = { MEMBERSHIP_AUDIENCE_ENFORCEMENT_ENABLED: "true" };
    const actions = load("lib\\moment-actions.ts", {
      "node:crypto": { randomUUID },
      "@/lib/auth": { getCurrentUser: async () => ({ id: viewer, preferredLanguage: "en" }) },
      "@/lib/db": { getSql: () => sql },
      "@/lib/password": { hashSecret: async () => "hash" },
      "@/lib/profile-photo": { validatePhoto: (photo) => photo },
      "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
      "@/lib/personal-moments-enabled": { personalMomentSendingEnabled: () => false },
      "@/lib/time-capsule-schedule": { timeCapsuleDelayMinutes: () => null },
    }, env);
    const initial = load("lib\\moment-types.ts", {}).initialMomentDraft;
    const draft = { ...initial, title: "Test", story: "Memory", audience: "public" };
    const saved = await actions.saveMomentDraft("shared", "", draft);
    assert.ok(saved.draftId);
    for (viewer of ["free", "plus", "family", "forever"]) {
      const result = await actions.publishMoment("shared", "", draft);
      assert.match(result.error, /Family Only/);
    }
    viewer = "free";
    assert.match((await actions.publishMoment("shared", saved.draftId, draft)).error, /Family Only/);
    assert.equal((await actions.loadMomentDraft("shared")).draftId, saved.draftId);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM moments")).rows[0].n, 0);
    assert.equal((await actions.publishMoment("shared", saved.draftId, { ...draft, audience: "family" })).success, true);
    for (viewer of ["grandfathered", "unreviewed", "legacy"]) {
      assert.equal((await actions.publishMoment("shared", "", draft)).success, true, viewer);
    }
    await db.exec(`
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, relationship_type, status, created_at, updated_at)
      VALUES ('friend-connection', 'directed', 'friend', 'Friend', 'Close friend', 'close_friend', 'accepted', '2026', '2026');
      INSERT INTO moment_videos (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('directed-video', 'directed', 'directed-path', 'video.mp4', 'video/mp4', 1, 'ready');
      UPDATE users SET time_zone = 'UTC' WHERE id = 'directed';
    `);
    viewer = "directed";
    env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED = "true";
    const directedActions = load("lib\\moment-actions.ts", {
      "node:crypto": { randomUUID },
      "@/lib/auth": { getCurrentUser: async () => ({ id: viewer, timeZone: "UTC" }) },
      "@/lib/db": { getSql: () => sql },
      "@/lib/password": { hashSecret: async () => "hash" },
      "@/lib/profile-photo": { validatePhoto: (photo) => photo },
      "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => true },
      "@/lib/personal-moments-enabled": { personalMomentSendingEnabled: () => false },
      "@/lib/time-capsule-schedule": { timeCapsuleDelayMinutes: () => null },
    }, env);
    const delivered = await directedActions.publishMoment("cannot-open-until", "", {
      ...initial, title: "Future message", content: ["video"], videoUploadId: "directed-video",
      timeCapsuleRecipientKind: "current", timeCapsuleRecipientId: "friend", releaseDate: "2099-01-01",
    });
    assert.equal(delivered.success, true);
    const [delivery] = (await db.query(`
      SELECT s.intended_user_id, s.status, v.state FROM cannot_open_until_settings s
      JOIN moments m ON m.id = s.moment_id JOIN moment_videos v ON v.moment_id = m.id
      WHERE m.user_id = 'directed'
    `)).rows;
    assert.equal(delivery.intended_user_id, "friend");
    assert.equal(delivery.status, "active");
    assert.equal(delivery.state, "attached");
    viewer = "free";
    env.MEMBERSHIP_AUDIENCE_ENFORCEMENT_ENABLED = "false";
    assert.equal((await actions.publishMoment("shared", "", draft)).success, true);
    for (let i = 0; i < 8; i++) {
      await db.query(`INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
        VALUES ($1, 'free', 'shared', 'Story', 'Memory', 'family', '2026', '2026')`, [`story-${i}`]);
    }
    env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED = "true";
    const overLimit = await actions.saveMomentDraft("shared", "", { ...draft, title: "Over limit" });
    assert.match((await actions.publishMoment("shared", overLimit.draftId, draft)).error, /story limit/);
    assert.equal((await actions.loadMomentDraft("shared")).draftId, overLimit.draftId);
    await db.query("UPDATE moments SET archived_at = CURRENT_TIMESTAMP WHERE id = 'story-0'");
    assert.equal((await actions.publishMoment("shared", overLimit.draftId, draft)).success, true);
    const archive = load("app\\actions\\content-archive.ts", {
      "next/cache": { revalidatePath() {} },
      "@/lib/auth": { getCurrentUser: async () => ({ id: viewer, preferredLanguage: "en" }) },
      "@/lib/db": { getSql: () => sql },
    }, env);
    const restore = new FormData();
    restore.set("id", "story-0");
    restore.set("kind", "moment");
    restore.set("operation", "restore");
    assert.match((await archive.changeArchiveState({}, restore)).error, /story limit/);
    assert.notEqual((await db.query("SELECT archived_at FROM moments WHERE id = 'story-0'")).rows[0].archived_at, null);
    viewer = "grandfathered";
    assert.equal((await actions.publishMoment("shared", "", draft)).success, true);

    await db.exec(`
      INSERT INTO moments (id, user_id, kind, title, story, details_json, audience, created_at, updated_at)
      SELECT 'photo-' || n, 'free', 'shared', 'Photo', '', '{"photoData":"photo"}', 'family', '2026', '2026'
        FROM generate_series(1, 25) n;
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      SELECT 'media-' || n, 'free', 'shared', 'Media', '', 'family', '2026', '2026'
        FROM generate_series(1, 5) n;
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      SELECT 'audio-' || n, 'free', 'media-' || n, 'audio-path-' || n, 'a.mp3', 'audio/mpeg', 1, 'attached'
        FROM generate_series(1, 5) n;
      INSERT INTO moment_videos (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      SELECT 'video-' || n, 'free', 'media-' || n, 'video-path-' || n, 'v.mp4', 'video/mp4', 1, 'attached'
        FROM generate_series(1, 5) n;
      INSERT INTO moment_audio (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('new-audio', 'free', 'new-audio-path', 'a.mp3', 'audio/mpeg', 1, 'ready');
      INSERT INTO moment_videos (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('new-video', 'free', 'new-video-path', 'v.mp4', 'video/mp4', 1, 'ready');
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      VALUES ('capsule-1', 'free', 'cannot-open-until', 'One', '', 'private', '2026', '2026'),
        ('capsule-2', 'free', 'cannot-open-until', 'Two', '', 'private', '2026', '2026');
    `);
    viewer = "free";
    const empty = { ...draft, story: "", writtenMessage: "", audience: "family" };
    assert.match((await actions.publishMoment("shared", "", {
      ...empty, content: ["photo"], photoData: "photo",
    })).error, /photo limit/);
    assert.match((await actions.publishMoment("shared", "", {
      ...empty, content: ["voice"], audioUploadId: "new-audio",
    })).error, /audio Moment limit/);
    assert.match((await actions.publishMoment("shared", "", {
      ...empty, content: ["video"], videoUploadId: "new-video",
    })).error, /video limit/);
    assert.match((await actions.publishMoment("cannot-open-until", "", {
      ...empty, writtenMessage: "A message", releaseDate: "2099-01-01",
    })).error, /Cannot Open Until™ Moment limit/);
    assert.equal((await db.query("SELECT state FROM moment_audio WHERE id = 'new-audio'")).rows[0].state, "ready");
    assert.equal((await db.query("SELECT state FROM moment_videos WHERE id = 'new-video'")).rows[0].state, "ready");
    const capsule = load("app\\actions\\cannot-open-until.ts", {
      "node:crypto": { randomUUID },
      "next/cache": { revalidatePath() {} },
      "@/lib/auth": { getCurrentUser: async () => ({ id: viewer }) },
      "@/lib/db": { getSql: () => sql },
      "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => true },
      "@/lib/profile-photo": { validatePhoto: (photo) => photo },
    }, env);
    const edit = new FormData();
    for (const [key, value] of Object.entries({
      id: "capsule-1", version: "2026", title: "Capsule", story: "New story",
      photoAction: "keep", audioAction: "keep", videoAction: "keep",
    })) edit.set(key, value);
    assert.match((await capsule.saveTimeCapsuleContent({}, edit)).error, /story limit/);
    edit.set("story", "");
    edit.set("photoAction", "replace");
    edit.set("photoData", "photo");
    edit.set("photoName", "photo.png");
    assert.match((await capsule.saveTimeCapsuleContent({}, edit)).error, /photo limit/);
    edit.set("photoAction", "keep");
    edit.set("audioAction", "replace");
    edit.set("audioId", "new-audio");
    assert.match((await capsule.saveTimeCapsuleContent({}, edit)).error, /audio Moment limit/);
    edit.set("audioAction", "keep");
    edit.set("videoAction", "replace");
    edit.set("videoId", "new-video");
    assert.match((await capsule.saveTimeCapsuleContent({}, edit)).error, /video limit/);
    assert.equal((await db.query("SELECT story FROM moments WHERE id = 'capsule-1'")).rows[0].story, "");

    await db.exec(`
      UPDATE moments SET story = 'Existing story', details_json = '{"photoData":"old photo"}'
        WHERE id = 'capsule-2';
      UPDATE moment_audio SET moment_id = 'capsule-2' WHERE id = 'audio-1';
      UPDATE moment_videos SET moment_id = 'capsule-2' WHERE id = 'video-1';
    `);
    for (const [key, value] of Object.entries({
      id: "capsule-2", story: "Replacement story", photoAction: "replace", photoData: "replacement",
      audioAction: "replace", audioId: "new-audio", videoAction: "replace", videoId: "new-video",
    })) edit.set(key, value);
    assert.match((await capsule.saveTimeCapsuleContent({}, edit)).success, /saved/i);
    assert.equal((await db.query("SELECT story FROM moments WHERE id = 'capsule-2'")).rows[0].story, "Replacement story");

    await db.exec(`
      INSERT INTO moments (id, user_id, kind, title, story, details_json, audience, created_at, updated_at)
      SELECT 'plus-photo-' || n, 'plus', 'shared', 'Photo', 'Story', '{"photoData":"photo"}', 'family', '2026', '2026'
        FROM generate_series(1, 26) n;
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      SELECT plan || '-video-moment-' || n, plan, 'shared', 'Video', '', 'family', '2026', '2026'
      FROM (VALUES ('plus', 50), ('family', 250), ('forever', 1000)) AS plans(plan, maximum)
      CROSS JOIN LATERAL generate_series(1, maximum) n;
      INSERT INTO moment_videos (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      SELECT plan || '-video-' || n, plan, plan || '-video-moment-' || n, plan || '-video-path-' || n,
        'v.mp4', 'video/mp4', 1, 'attached'
      FROM (VALUES ('plus', 50), ('family', 250), ('forever', 1000)) AS plans(plan, maximum)
      CROSS JOIN LATERAL generate_series(1, maximum) n;
      INSERT INTO moment_videos (id, user_id, pathname, filename, content_type, size_bytes, state)
      SELECT plan || '-new-video', plan, plan || '-new-video-path', 'v.mp4', 'video/mp4', 1, 'ready'
      FROM (VALUES ('plus'), ('family'), ('forever')) AS plans(plan);
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      SELECT 'plus-audio-moment-' || n, 'plus', 'shared', 'Audio', '', 'family', '2026', '2026'
        FROM generate_series(1, 50) n;
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      SELECT 'plus-audio-' || n, 'plus', 'plus-audio-moment-' || n, 'plus-audio-path-' || n,
        'a.mp3', 'audio/mpeg', 1, 'attached' FROM generate_series(1, 50) n;
      INSERT INTO moment_audio (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('plus-new-audio', 'plus', 'plus-new-audio-path', 'a.mp3', 'audio/mpeg', 1, 'ready');
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      SELECT 'plus-capsule-' || n, 'plus', 'cannot-open-until', 'Capsule', '', 'private', '2026', '2026'
        FROM generate_series(1, 25) n;
    `);
    viewer = "plus";
    assert.equal((await actions.publishMoment("shared", "", {
      ...empty, story: "Unlimited story", content: ["photo"], photoData: "photo",
    })).success, true);
    assert.match((await actions.publishMoment("shared", "", {
      ...empty, content: ["voice"], audioUploadId: "plus-new-audio",
    })).error, /audio Moment limit/);
    assert.match((await actions.publishMoment("cannot-open-until", "", {
      ...empty, writtenMessage: "A message", releaseDate: "2099-01-01",
    })).error, /Cannot Open Until™ Moment limit/);
    for (viewer of ["plus", "family", "forever"]) {
      assert.match((await actions.publishMoment("shared", "", {
        ...empty, content: ["video"], videoUploadId: `${viewer}-new-video`,
      })).error, /video limit/, viewer);
    }
  } finally {
    await db.close();
  }
});

test("approved media limits enforce the exact boundary for every plan", {
  skip: process.env.MEMBERSHIP_TEST_PGLITE ? false : "Set MEMBERSHIP_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.MEMBERSHIP_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const policies = load("lib\\membership-quota.ts", {
      "server-only": {}, "@/lib/membership-plans": load("lib\\membership-plans.ts", {}),
    }).membershipQuotaPolicies();
    for (const [plan, photos, stories, audio, videos] of [
      ["free", 25, 10, 5, 5], ["legacy-plus", 500, 500, 50, 50],
      ["family-legacy", 2500, 2500, 250, 250], ["legacy-forever", 10000, 10000, 1000, 1000],
    ]) {
      await db.query(`INSERT INTO users (id,email,password_hash,first_name,last_name,display_name,display_style,membership,created_at,updated_at)
        VALUES ($1,$2,'hash','Test','User','Test','full-name',$1,'2026','2026')`, [plan, `${plan}@example.test`]);
      await db.query("INSERT INTO beta_access_reviews (user_id,status) VALUES ($1,'not-grandfathered')", [plan]);
      await db.query(`INSERT INTO moments (id,user_id,kind,title,story,details_json,audience,created_at,updated_at)
        SELECT $1 || '-m-' || n,$1,'shared','Test',CASE WHEN n <= $3 THEN 'Story' ELSE '' END,
          '{"photoData":"photo"}','family','2026','2026' FROM generate_series(1,$2::integer) n`, [plan, photos, stories]);
      for (const [table, amount, mime] of [["moment_audio", audio, "audio/mpeg"], ["moment_videos", videos, "video/mp4"]]) {
        await db.query(`INSERT INTO ${table} (id,user_id,moment_id,pathname,filename,content_type,size_bytes,state)
          SELECT $1 || '-${table}-' || n,$1,$1 || '-m-' || n,$1 || '-${table}-path-' || n,
            'test',$3,1,'attached' FROM generate_series(1,$2::integer) n`, [plan, amount, mime]);
      }
      const checks = [
        ["photos", "", "replace", "", ""], ["stories", "Story", "", "", ""],
        ["audioMoments", "", "", "replace", ""], ["videos", "", "", "", "replace"],
      ];
      const check = (args) => db.query(`SELECT enforce_membership_quota($1,$2::jsonb,'publish',NULL,'shared',$3,$4,$5,$6)`,
        [plan, policies, ...args]);
      for (const [feature, ...args] of checks) {
        await assert.rejects(check(args), new RegExp(`NSG_MEMBERSHIP_QUOTA:${feature}`), `${plan}: ${feature}`);
      }
      await db.query("UPDATE moments SET archived_at=CURRENT_TIMESTAMP WHERE id=$1", [`${plan}-m-1`]);
      for (const [, ...args] of checks) await check(args);
    }
  } finally {
    await db.close();
  }
});

test("Future Moment Maker limits cover tree creation, publishing, restoration and exemptions", {
  skip: process.env.MEMBERSHIP_TEST_PGLITE ? false : "Set MEMBERSHIP_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.MEMBERSHIP_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', 'Test', 'User', id, 'full-name', membership, '2026', '2026'
      FROM (VALUES ('owner','free'), ('plus','legacy-plus'), ('family','family-legacy'),
        ('forever','legacy-forever'), ('beta','free'), ('legacy','tier-2'), ('unreviewed','free')) AS u(id,membership);
      INSERT INTO beta_access_reviews (user_id,status)
      SELECT id, CASE WHEN id='beta' THEN 'grandfathered' ELSE 'not-grandfathered' END
      FROM users WHERE id <> 'unreviewed';
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('tree', 'owner', 'owner', '2026');
      INSERT INTO future_moment_makers (id, owner_user_id, name, relationship, status, created_at, updated_at)
      SELECT owner || '-future-' || n, owner, 'Future', 'Child',
        CASE WHEN n = 1 THEN 'claimed' ELSE 'awaiting-claim' END, '2026', '2026'
      FROM (VALUES ('owner',2), ('plus',10), ('family',25), ('forever',30),
        ('beta',3), ('legacy',3), ('unreviewed',3)) AS plans(owner, amount)
      CROSS JOIN LATERAL generate_series(1, amount) n;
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
    const env = { MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED: "true" };
    let viewer = "owner";
    const common = { "@/lib/auth": { getCurrentUser: async () => ({ id: viewer, preferredLanguage: "en" }) }, "@/lib/db": { getSql: () => sql } };
    const tree = load("app\\actions\\family-tree.ts", {
      ...common, "node:crypto": { randomUUID }, "next/cache": { revalidatePath() {} },
      "next/navigation": { redirect() { throw new Error("unexpected redirect"); } },
    }, env);
    const archive = load("app\\actions\\content-archive.ts", { ...common, "next/cache": { revalidatePath() {} } }, env);
    const actions = load("lib\\moment-actions.ts", {
      ...common, "node:crypto": { randomUUID },
      "@/lib/password": { hashSecret: async () => "hash" },
      "@/lib/profile-photo": { validatePhoto: (photo) => photo },
      "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
      "@/lib/personal-moments-enabled": { personalMomentSendingEnabled: () => false },
      "@/lib/time-capsule-schedule": { timeCapsuleDelayMinutes: () => null },
    }, env);
    const form = new FormData();
    for (const [key, value] of Object.entries({ treeId: "tree", memberType: "future", relationship: "Child", name: "Future" })) form.set(key, value);
    assert.match((await tree.addFamilyMember({}, form)).success, /added/);
    assert.match((await tree.addFamilyMember({}, form)).error, /Future Moment Maker™ limit/);
    const draft = { ...load("lib\\moment-types.ts", {}).initialMomentDraft,
      title: "Future", story: "Memory", recipientName: "Future", relationship: "Child" };
    assert.match((await actions.publishMoment("future-moment-maker", "", draft)).error, /Future Moment Maker™ limit/);
    const archiveForm = new FormData();
    for (const [key, value] of Object.entries({ id: "owner-future-1", kind: "future", operation: "archive" })) archiveForm.set(key, value);
    assert.equal((await archive.changeArchiveState({}, archiveForm)).success, "Archived.");
    assert.equal((await actions.publishMoment("future-moment-maker", "", draft)).success, true);
    archiveForm.set("operation", "restore");
    assert.match((await archive.changeArchiveState({}, archiveForm)).error, /Future Moment Maker™ limit/);
    assert.notEqual((await db.query("SELECT archived_at FROM future_moment_makers WHERE id='owner-future-1'")).rows[0].archived_at, null);
    const policies = load("lib\\membership-quota.ts", {
      "server-only": {}, "@/lib/membership-plans": load("lib\\membership-plans.ts", {}),
    }).membershipQuotaPolicies();
    for (const id of ["plus", "family"]) {
      await assert.rejects(db.query("SELECT enforce_future_moment_maker_quota($1,$2::jsonb,'create',NULL)", [id, policies]), /NSG_MEMBERSHIP_QUOTA:futureMomentMakers/);
    }
    for (const id of ["forever", "beta", "legacy", "unreviewed"]) {
      await db.query("SELECT enforce_future_moment_maker_quota($1,$2::jsonb,'create',NULL)", [id, policies]);
    }
  } finally {
    await db.close();
  }
});

test("signup enrolls new standard accounts independently of rollout flags", {
  skip: process.env.MEMBERSHIP_TEST_PGLITE ? false : "Set MEMBERSHIP_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.MEMBERSHIP_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const sql = (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return { text, values, then: (resolve, reject) => db.query(text, values).then((result) => result.rows).then(resolve, reject) };
    };
    sql.transaction = (queries) => db.transaction(async (tx) => {
      const results = [];
      for (const query of queries) results.push((await tx.query(query.text, query.values)).rows);
      return results;
    });
    const env = {};
    const actions = load("app\\actions\\auth.ts", {
      "node:crypto": { randomUUID },
      "next/navigation": { redirect: () => { throw new Error("redirect"); } },
      "@/lib/auth": { createSession: async () => {}, deleteCurrentSession: async () => {} },
      "@/lib/db": { getSql: () => sql },
      "@/lib/password": { hashSecret: async () => "hash", verifySecret: async () => false },
      "@/lib/site-analytics": { attributeSignup: async () => {} },
      "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => false },
      "@/lib/start-page": { getUserStartPage: async () => "/dashboard" },
      "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/connected-lives-invitations": {
        getConnectedLivesInvitationFromCookie: async () => null,
        linkConnectedLivesInvitationToUser: async () => ({ status: "none" }),
      },
      "@/lib/locales/connected-lives-invitation": load("lib\\locales\\connected-lives-invitation.ts", {}),
      "@/lib/locales/legacy-tree": load("lib\\locales\\legacy-tree.ts", {}),
      "@/lib/locales/auth": load("lib\\locales\\auth.ts", {}),
      "@/lib/account-validation": load("lib\\account-validation.ts", {}),
      "@/lib/family-calendar": load("lib\\family-calendar.ts", {}),
    }, env);
    async function signup(username, birthday = "") {
      const form = new FormData();
      for (const [key, value] of Object.entries({
        firstName: "Jane", lastName: "Doe", email: `${username}@example.test`, username,
        password: "password1", confirmPassword: "password1", displayStyle: "full-name",
        membership: "free", discoverability: "private", visibilityAcknowledgment: "on", terms: "on",
      })) form.set(key, value);
      form.set("birthDate", birthday);
      await assert.rejects(actions.signupAction({}, form), /redirect/);
    }
    await signup("beta_user", "2000-02-29");
    env.MEMBERSHIP_AUDIENCE_ENFORCEMENT_ENABLED = "true";
    await signup("launch_user");
    const rows = (await db.query(`
      SELECT u.username, r.status FROM users u LEFT JOIN beta_access_reviews r ON r.user_id = u.id
      ORDER BY u.username
    `)).rows;
    assert.deepEqual(rows.map(({ username, status }) => ({ username, status })), [
      { username: "beta_user", status: "not-grandfathered" },
      { username: "launch_user", status: "not-grandfathered" },
    ]);
    const birthdays = (await db.query(`SELECT username, birth_date::text AS birthday,
      share_birthday, share_birthday_year FROM users ORDER BY username`)).rows;
    assert.deepEqual(birthdays, [
      { username: "beta_user", birthday: "2000-02-29", share_birthday: true, share_birthday_year: false },
      { username: "launch_user", birthday: null, share_birthday: false, share_birthday_year: false },
    ]);
    const [owner] = (await db.query("SELECT id FROM users WHERE username = 'beta_user'")).rows;
    const [viewer] = (await db.query("SELECT id FROM users WHERE username = 'launch_user'")).rows;
    const [tree] = (await db.query("SELECT id FROM legacy_trees WHERE owner_user_id = $1", [owner.id])).rows;
    await db.query("INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ($1, $2, 'member', '2026')", [tree.id, viewer.id]);
    const calendar = load("lib\\family-calendar-data.ts", { "server-only": {}, "@/lib/db": { getSql: () => sql } });
    const ownBirthday = (await calendar.getCalendarEvents(owner.id, tree.id)).find((event) => event.id === `birthday:${owner.id}`);
    const familyBirthday = (await calendar.getCalendarEvents(viewer.id, tree.id)).find((event) => event.id === `birthday:${owner.id}`);
    assert.equal(ownBirthday.title, "Jane Doe Birthday");
    assert.equal(ownBirthday.date, "2000-02-29");
    assert.equal(familyBirthday.date, "--02-29");
  } finally {
    await db.close();
  }
});
