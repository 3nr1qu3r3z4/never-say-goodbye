import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function load(file, dependencies, env = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, process: { env }, Error, Response, console, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  return exports;
}

test("Personal Moments list links the whole accessible sent or received card", async () => {
  const page = load("app\\personal-moments\\page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, href, className }) => React.createElement("a", { href, className }, children) },
    "@/lib/auth": { requireUser: async () => ({ id: "viewer" }) },
    "@/lib/personal-moments": { getPersonalMoments: async () => [
      { id: "sent", title: "Sent", isAuthor: true, recipientName: "Recipient" },
      { id: "received", title: "Received", isAuthor: false, authorName: "Author" },
    ] },
  });
  const html = renderToStaticMarkup(await page.default());
  assert.match(html, /<a href="\/personal-moments\/sent"[^>]*>[\s\S]*?Sent[\s\S]*?For Recipient<\/span><\/a>/);
  assert.match(html, /<a href="\/personal-moments\/received"[^>]*>[\s\S]*?Received[\s\S]*?From Author<\/span><\/a>/);
});

test("recipient options deduplicate people while retaining relationship-specific drafts", () => {
  const { personalRecipientOptions, choosePersonalRecipient } = load("lib\\personal-recipient-options.ts", {});
  const options = personalRecipientOptions({
    connections: [{ id: "both", name: "Both" }, { id: "connected", name: "Connected" }],
    family: [{ id: "both", name: "Both" }, { id: "family", name: "Family" }],
  });
  assert.deepEqual(Array.from(options, (option) => option.id), ["both", "connected", "family"]);
  assert.equal(choosePersonalRecipient(options, "both", {}).personalRecipientKind, "connection");
  assert.equal(choosePersonalRecipient(options, "family", {}).personalRecipientKind, "family");
  assert.equal(choosePersonalRecipient(options, "both", {
    personalRecipientId: "both", personalRecipientKind: "family",
  }).personalRecipientKind, "family");
  assert.equal(choosePersonalRecipient(options, "connected", {
    personalRecipientId: "connected", personalRecipientKind: "family",
  }).personalRecipientKind, "connection");
  assert.equal(choosePersonalRecipient(options, "unrelated", {}).personalRecipientId, "");
});

test("personal delivery enforces eligibility, privacy, atomicity and native read state", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const [constraint] = (await db.query("SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conname = 'notifications_type_check'")).rows;
    assert.match(constraint.definition, /personal_moment_received/);
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "043_family_feed_activity.sql"), "utf8"));
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "045_personal_moment_recipients.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['owner','connected','family','outsider']) id;
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'owner', 'connected', 'Connected', 'Family', 'accepted', '2026', '2026');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at) VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES ('tree', 'owner', '2026'), ('tree', 'family', '2026');
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      VALUES ('legacy', 'owner', 'personal', 'Old', 'OLD SECRET', 'private', '2026', '2026');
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
    const env = {};
    let user = { id: "owner" };
    const enabled = load("lib\\personal-moments-enabled.ts", { "server-only": {} }, env);
    const creator = load("lib\\moment-actions.ts", {
      "node:crypto": { randomUUID }, "@/lib/auth": { getCurrentUser: async () => user },
      "@/lib/db": { getSql: () => sql }, "@/lib/password": { hashSecret: async () => "hash" },
      "@/lib/profile-photo": { validatePhoto: (photo) => photo },
      "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
      "@/lib/personal-moments-enabled": enabled, "@/lib/time-capsule-schedule": { timeCapsuleDelayMinutes: () => null },
      "@/lib/membership-quota": { membershipQuotaError: () => null },
    }, env);
    const initial = load("lib\\moment-types.ts", {}).initialMomentDraft;
    const draft = { ...initial, title: "Private title", story: "PRIVATE STORY",
      personalRecipientKind: "connection", personalRecipientId: "connected" };
    assert.match((await creator.publishMoment("personal", "", draft)).error, /not available/);
    env.PERSONAL_MOMENT_PREVIEW_USER_IDS = "owner";
    assert.equal(enabled.personalMomentSendingEnabled("owner"), true);
    assert.equal(enabled.personalMomentSendingEnabled("outsider"), false);
    const candidates = await creator.getPersonalMomentRecipients();
    assert.deepEqual([...candidates.connections.map((item) => item.id)], ["connected"]);
    assert.deepEqual([...candidates.family.map((item) => item.id)], ["family"]);
    const saved = await creator.saveMomentDraft("personal", "", draft);
    assert.ok(saved.draftId);
    const savedPayload = (await db.query("SELECT payload_json FROM drafts WHERE id = $1", [saved.draftId])).rows[0].payload_json;
    await db.query("UPDATE drafts SET payload_json = $1 WHERE id = $2", [JSON.stringify({ ...draft, title: "Changed elsewhere" }), saved.draftId]);
    await assert.rejects(db.query("SELECT lock_personal_moment_draft('owner', $1, $2)", [saved.draftId, savedPayload]), /Personal draft changed/);
    await db.query("UPDATE drafts SET payload_json = $1 WHERE id = $2", [savedPayload, saved.draftId]);
    assert.match((await creator.publishMoment("personal", saved.draftId, { ...draft, personalRecipientId: "outsider" })).error, /no longer available/);
    assert.equal((await creator.loadMomentDraft("personal")).draftId, saved.draftId);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM moments WHERE id <> 'legacy'")).rows[0].n, 0);
    assert.match((await creator.publishMoment("personal", saved.draftId, { ...draft, content: ["photo"], photoData: "photo" })).error, /written content/);
    assert.match((await creator.publishMoment("personal", saved.draftId, { ...draft, accessCodeRequired: true, accessCode: "1234" })).error, /written content/);
    await db.exec(`CREATE FUNCTION reject_personal_notification() RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN IF NEW.type = 'personal_moment_received' THEN RAISE EXCEPTION 'Notification unavailable'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER reject_personal_notification BEFORE INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION reject_personal_notification();`);
    await assert.rejects(creator.publishMoment("personal", saved.draftId, draft), /Notification unavailable/);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM moments WHERE id <> 'legacy'")).rows[0].n, 0);
    assert.equal((await creator.loadMomentDraft("personal")).draftId, saved.draftId);
    await db.exec("DROP TRIGGER reject_personal_notification ON notifications; DROP FUNCTION reject_personal_notification()");
    assert.equal((await creator.publishMoment("personal", saved.draftId, draft)).success, true);
    assert.equal((await creator.loadMomentDraft("personal")).draft, null);
    const access = load("lib\\personal-moments.ts", { "server-only": {}, "@/lib/db": { getSql: () => sql } });
    const activity = load("lib\\family-activity.ts", {
      "server-only": {}, "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
      "@/lib/db": { getSql: () => sql }, "@/lib/family-calendar-data": {},
      "@/lib/family-calendar": {}, "@/lib/tree-milestones-data": {},
    });
    const actions = load("app\\actions\\family-activity.ts", {
      "next/cache": { revalidatePath() {} }, "@/lib/auth": { requireUser: async () => user },
      "@/lib/cannot-open-until": {}, "@/lib/db": { getSql: () => sql }, "@/lib/family-activity": activity,
    });
    const feedRoute = load("app\\api\\family-activity\\route.ts", {
      "@/lib/auth": { getCurrentUser: async () => user }, "@/lib/family-activity": activity,
    });
    const recipientMoments = await access.getPersonalMoments("connected");
    assert.equal(recipientMoments.length, 1);
    assert.equal(recipientMoments[0].story, "PRIVATE STORY");
    assert.equal((await access.getPersonalMoments("outsider")).length, 0);
    assert.equal((await access.getPersonalMoments("owner")).length, 1);
    const unread = await activity.getUnreadFamilyFeedActivity("connected");
    assert.equal(unread.length, 1);
    assert.equal(unread[0].type, "personal_moment_received");
    assert.doesNotMatch(JSON.stringify(unread), /PRIVATE STORY|Private title/);
    assert.equal((await activity.getUnreadFamilyFeedActivity("outsider")).length, 0);
    let markedIds;
    const page = load("app\\personal-moments\\[id]\\page.tsx", {
      "react/jsx-runtime": jsxRuntime,
      "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
      "next/navigation": { notFound: () => { throw new Error("not found"); } },
      "@/lib/auth": { requireUser: async () => user }, "@/lib/personal-moments": access,
      "@/lib/family-activity": activity,
      "@/app/mark-family-activity-read": { default: ({ notificationIds }) => { markedIds = notificationIds; return null; } },
    });
    user = { id: "connected" };
    assert.equal((await (await feedRoute.GET()).json()).count, 1);
    const params = Promise.resolve({ id: recipientMoments[0].id });
    const html = renderToStaticMarkup(await page.default({ params }));
    assert.match(html, /PRIVATE STORY/);
    assert.equal(markedIds[0], unread[0].id);
    user = { id: "outsider" };
    await assert.rejects(page.default({ params }), /not found/);
    await actions.markFamilyFeedActivityRead(unread[0].id);
    assert.equal((await activity.getUnreadFamilyFeedActivity("connected")).length, 1);
    await db.exec("INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES ('tree', 'connected', '2026')");
    await db.exec("UPDATE connected_lives SET status = 'declined' WHERE id = 'connection'");
    assert.equal((await access.getPersonalMoments("connected")).length, 0);
    assert.equal((await activity.getUnreadFamilyFeedActivity("connected")).length, 0);
    user = { id: "connected" };
    await actions.markFamilyFeedActivityRead(unread[0].id);
    await db.exec("UPDATE connected_lives SET status = 'accepted' WHERE id = 'connection'");
    assert.equal((await activity.getUnreadFamilyFeedActivity("connected")).length, 1);
    await actions.markFamilyFeedActivityRead(unread[0].id);
    assert.equal((await activity.getUnreadFamilyFeedActivity("connected")).length, 0);
    assert.equal((await (await feedRoute.GET()).json()).count, 0);
    assert.equal((await access.getPersonalMoments("connected")).length, 1);
    user = { id: "owner" };
    assert.equal((await creator.publishMoment("personal", "", { ...draft, personalRecipientKind: "family", personalRecipientId: "family" })).success, true);
    assert.equal((await access.getPersonalMoments("family")).length, 1);
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'family'");
    assert.equal((await access.getPersonalMoments("family")).length, 0);
    assert.equal((await activity.getUnreadFamilyFeedActivity("family")).length, 0);
    const protectedDraft = await creator.saveMomentDraft("personal", "", { ...draft, accessCodeRequired: true, accessCode: "secret" });
    assert.match((await creator.publishMoment("personal", protectedDraft.draftId, draft)).error, /access code/);
    assert.match((await creator.saveMomentDraft("personal", protectedDraft.draftId, draft)).error, /protected draft/);
    assert.equal((await creator.loadMomentDraft("personal")).accessCodeSaved, true);
  } finally {
    await db.close();
  }
});
