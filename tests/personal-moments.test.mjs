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
  vm.runInNewContext(code, { exports, process: { env }, Buffer, Error, Request, Response, Headers, console, require: (name) => {
    if (name === "@/lib/locales/personal-list" && !(name in dependencies)) return load("lib\\locales\\personal-list.ts", {});
    if (name === "@/lib/locales/cannot-open-until" && !(name in dependencies)) return load("lib\\locales\\cannot-open-until.ts", {});
    if (name === "@/lib/request-language" && !(name in dependencies)) return { getRequestLanguage: async () => "en" };
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  return exports;
}

test("Personal Moments list links the whole accessible sent or received card", async () => {
  let language = "en";
  let moments = [
    { id: "sent", title: "Sent", isAuthor: true, recipientName: "Recipient" },
    { id: "received", title: "Received", isAuthor: false, authorName: "Author" },
  ];
  const page = load("app\\personal-moments\\page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, href, className }) => React.createElement("a", { href, className }, children) },
    "@/lib/auth": { requireUser: async () => ({ id: "viewer", preferredLanguage: language }) },
    "@/lib/personal-moments": { getPersonalMoments: async () => moments },
    "@/lib/request-language": { getRequestLanguage: async () => language },
    "@/lib/locales/personal-list": load("lib\\locales\\personal-list.ts", {}),
  });
  const html = renderToStaticMarkup(await page.default());
  assert.match(html, /<a href="\/personal-moments\/sent"[^>]*>[\s\S]*?Sent[\s\S]*?For Recipient<\/span><\/a>/);
  assert.match(html, /<a href="\/personal-moments\/received"[^>]*>[\s\S]*?Received[\s\S]*?From Author<\/span><\/a>/);
  language = "es";
  const spanish = renderToStaticMarkup(await page.default());
  assert.match(spanish, /Momentos personales/);
  assert.match(spanish, /Para Recipient/);
  assert.match(spanish, /De Author/);
  const metadata = await page.generateMetadata();
  assert.equal(metadata.openGraph.title, metadata.title);
  assert.equal(metadata.twitter.description, metadata.description);
  assert.match(metadata.title, /Momentos personales/);
  moments = [];
  assert.match(renderToStaticMarkup(await page.default()), /Aún no hay momentos personales/);
});

test("personal detail localizes media and metadata while preserving private content and access", async () => {
  let allowed = true;
  let isAuthor = false;
  let markedIds;
  const moment = { id: "m", title: "Original title", authorName: "Alex", recipientName: "Sam",
    story: "Original story", writtenMessage: "Original message", tags: "family",
    hasPhoto: true, hasVideo: true, hasAudio: true };
  const page = load("app\\personal-moments\\[id]\\page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { requireUser: async () => ({ id: "viewer", preferredLanguage: "es" }) },
    "@/lib/personal-moments": { getPersonalMoments: async () => allowed ? [{ ...moment, isAuthor }] : [] },
    "@/lib/family-activity": { getUnreadFamilyFeedActivity: async () => [{ id: "read", type: "personal_moment_received", entityId: "m" }] },
    "@/app/mark-family-activity-read": { default: ({ notificationIds }) => { markedIds = notificationIds; return null; } },
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
  });
  const props = { params: Promise.resolve({ id: "m" }) };
  const html = renderToStaticMarkup(await page.default(props));
  for (const text of ["Momentos personales", "De Alex", "Original story", "Original message", "Etiquetas: family",
    "Foto de Original title", "Video de Original title", "Audio de Original title",
    "Tu navegador no admite la reproducción de video."]) assert.ok(html.includes(text), text);
  assert.equal(markedIds[0], "read");
  isAuthor = true;
  assert.match(renderToStaticMarkup(await page.default(props)), /Para Sam/);
  assert.equal(markedIds.length, 0);
  const metadata = await page.generateMetadata();
  assert.match(metadata.title, /Momento personal/);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.title, metadata.title);
  assert.doesNotMatch(JSON.stringify(metadata), /Original/);
  allowed = false;
  await assert.rejects(page.default(props), /not found/);
});

test("the person selector preserves eligible saved recipients and shows a placeholder for unavailable selections", () => {
  const types = load("lib\\moment-types.ts", {});
  const noop = async () => ({});
  function render(recipientId, personalMediaEnabled = false) {
    let stateIndex = 0;
    const hooks = { ...React, useEffect() {}, useState(initial) {
      const index = stateIndex++;
      if (index === 0) return [{ ...types.initialMomentDraft, personalRecipientKind: "connection", personalRecipientId: recipientId }, () => {}];
      if (index === 17) return [{ connections: [{ id: "connected", name: "Connected" }], family: [{ id: "family", name: "Family" }] }, () => {}];
      return [initial, () => {}];
    } };
    const editor = load("app\\create-moment\\moment-editor.tsx", {
      "./inactivity-selection": { default: () => null },
      "@/lib/locales/inactivity-release": load("lib\\locales\\inactivity-release.ts", {}),
      "react/jsx-runtime": jsxRuntime, react: hooks,
      "@vercel/blob/client": { upload: noop }, "next/image": { default: () => null },
      "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
      "next/navigation": { useRouter: () => ({ push() {} }) },
      "@/lib/moment-actions": { loadMomentDraft: noop, getFamilyPlaceholders: noop, getTimeCapsuleRecipients: noop, getPersonalMomentRecipients: noop, publishMoment: noop, saveMomentDraft: noop },
      "@/app/actions/family-tree": { searchFamilyMomentMakers: noop },
      "@/lib/moment-types": types, "@/lib/prepare-moment-photo": { prepareMomentPhoto: noop },
      "@/lib/time-capsule-schedule": load("lib\\time-capsule-schedule.ts", {}),
      "@/lib/locales/moment-editor": load("lib\\locales\\moment-editor.ts", {}),
      "@/lib/personal-recipient-options": load("lib\\personal-recipient-options.ts", {}),
      "@/lib/moment-video-actions": {}, "@/lib/moment-video": {},
      "@/lib/moment-audio-actions": {}, "@/lib/moment-audio": {},
      "@/app/more-moments-options": { default: () => null },
    });
    return renderToStaticMarkup(React.createElement(editor.default, { kind: "personal", personalSendingEnabled: true, personalMediaEnabled }));
  }
  const eligible = render("connected");
  assert.match(eligible, /<option value="connected" selected="">Connected<\/option>/);
  assert.doesNotMatch(eligible, /id="moment-title" required="" disabled=""/);
  const unavailable = render("removed");
  assert.match(unavailable, /<option value="" selected="">Select a person<\/option>/);
  assert.match(unavailable, /id="moment-title" required="" disabled=""/);
  const mediaEnabled = render("connected", true);
  assert.doesNotMatch(mediaEnabled, /Photos, audio, and video are not available/);
  for (const label of ["Photo", "Video", "Audio"]) {
    assert.match(mediaEnabled, new RegExp(`<input type="checkbox" class="[^"]*"\\/><span[^>]*>[^<]*<\\/span>${label}`));
  }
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
      INSERT INTO moments (id, user_id, kind, title, story, audience, content_json, details_json, created_at, updated_at)
      VALUES ('before-migration', 'owner', 'personal', 'Existing', 'SECRET', 'private', '["written"]', '{}', '2026', '2026');
      SELECT deliver_personal_moment('owner', 'before-migration', 'connection', 'connected');
      INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES ('tree', 'connected', '2026');
      UPDATE connected_lives SET status = 'declined' WHERE id = 'connection';
    `);
    assert.equal((await db.query("SELECT personal_moment_recipient_has_access('before-migration', 'connected') AS allowed")).rows[0].allowed, false);
    const currentRelationships = fs.readFileSync(path.join(root, "db", "migrations", "049_personal_moment_current_relationships.sql"), "utf8");
    await db.exec(currentRelationships);
    await db.exec(currentRelationships);
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "050_personal_moment_media.sql"), "utf8"));
    const binding = fs.readFileSync(path.join(root, "db", "migrations", "052_personal_moment_relationship_binding.sql"), "utf8");
    await db.exec(binding);
    await db.exec(binding);
    assert.equal((await db.query("SELECT personal_moment_recipient_has_access('before-migration', 'connected') AS allowed")).rows[0].allowed, false);
    assert.equal((await db.query("SELECT personal_moment_recipient_has_access('before-migration', 'outsider') AS allowed")).rows[0].allowed, false);
    await db.exec(`INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('replacement', 'owner', 'connected', 'Connected', 'Family', 'accepted', '2026', '2026')`);
    assert.equal((await db.query("SELECT personal_moment_recipient_has_access('before-migration', 'connected') AS allowed")).rows[0].allowed, true);
    await db.exec("DELETE FROM connected_lives WHERE id = 'replacement'");
    await db.exec("UPDATE connected_lives SET status = 'accepted' WHERE id = 'connection'");
    assert.equal((await db.query("SELECT personal_moment_recipient_has_access('before-migration', 'connected') AS allowed")).rows[0].allowed, true);
    await db.exec(`
      DELETE FROM notifications WHERE related_entity_id = 'before-migration';
      DELETE FROM moments WHERE id = 'before-migration';
      UPDATE connected_lives SET status = 'accepted' WHERE id = 'connection';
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
    const env = { PERSONAL_MOMENT_SENDING_ENABLED: "false" };
    let user = { id: "owner" };
    const enabled = load("lib\\personal-moments-enabled.ts", { "server-only": {} }, env);
    const creator = load("lib\\moment-actions.ts", {
      "node:crypto": { randomUUID }, "@/lib/auth": { getCurrentUser: async () => user },
      "@/lib/db": { getSql: () => sql }, "@/lib/password": { hashSecret: async () => "hash" },
      "@/lib/profile-photo": { validatePhoto: (photo) => photo },
      "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
      "@/lib/personal-moments-enabled": enabled, "@/lib/time-capsule-schedule": { timeCapsuleDelayMinutes: () => null },
      "@/lib/membership-quota": {
        membershipQuotaError: () => null,
        membershipQuotaPolicies: () => "{}",
      },
      "@/lib/entitlements": {
        membershipQuotaEnforcementEnabled: () => env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED !== "false",
        membershipAudienceEnforcementEnabled: () => env.MEMBERSHIP_AUDIENCE_ENFORCEMENT_ENABLED !== "false",
      },
    }, env);
    const initial = load("lib\\moment-types.ts", {}).initialMomentDraft;
    const draft = { ...initial, title: "Private title", story: "PRIVATE STORY",
      personalRecipientKind: "connection", personalRecipientId: "connected" };
    assert.match((await creator.publishMoment("personal", "", draft)).error, /not available/);
    env.PERSONAL_MOMENT_PREVIEW_USER_IDS = "owner";
    env.PERSONAL_MOMENT_SENDING_ENABLED = "true";
    assert.equal(enabled.personalMomentSendingEnabled("owner"), true);
    assert.equal(enabled.personalMomentSendingEnabled("outsider"), true);
    const candidates = await creator.getPersonalMomentRecipients();
    assert.deepEqual([...candidates.connections.map((item) => item.id)], ["connected"]);
    assert.deepEqual([...candidates.family.map((item) => item.id)], ["connected", "family"]);
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'connected'");
    const saved = await creator.saveMomentDraft("personal", "", draft);
    assert.ok(saved.draftId);
    const savedPayload = (await db.query("SELECT payload_json FROM drafts WHERE id = $1", [saved.draftId])).rows[0].payload_json;
    await db.query("UPDATE drafts SET payload_json = $1 WHERE id = $2", [JSON.stringify({ ...draft, title: "Changed elsewhere" }), saved.draftId]);
    await assert.rejects(db.query("SELECT lock_personal_moment_draft('owner', $1, $2)", [saved.draftId, savedPayload]), /Personal draft changed/);
    await db.query("UPDATE drafts SET payload_json = $1 WHERE id = $2", [savedPayload, saved.draftId]);
    assert.match((await creator.publishMoment("personal", saved.draftId, { ...draft, personalRecipientId: "outsider" })).error, /no longer available/);
    assert.equal((await creator.loadMomentDraft("personal")).draftId, saved.draftId);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM moments WHERE id <> 'legacy'")).rows[0].n, 0);
    env.PERSONAL_MOMENT_MEDIA_ENABLED = "false";
    assert.match((await creator.publishMoment("personal", saved.draftId, { ...draft, content: ["photo"], photoData: "photo" })).error, /media sending is not available/);
    assert.match((await creator.publishMoment("personal", saved.draftId, { ...draft, accessCodeRequired: true, accessCode: "1234" })).error, /access codes or placeholders/);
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
      "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
      "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
      "next/navigation": { notFound: () => { throw new Error("not found"); } },
      "@/lib/auth": { requireUser: async () => user }, "@/lib/personal-moments": access,
      "@/lib/family-activity": activity,
      "@/app/mark-family-activity-read": { default: ({ notificationIds }) => { markedIds = notificationIds; return null; } },
    });
    user = { id: "connected", preferredLanguage: "en" };
    assert.equal((await (await feedRoute.GET()).json()).count, 1);
    const params = Promise.resolve({ id: recipientMoments[0].id });
    const html = renderToStaticMarkup(await page.default({ params }));
    assert.match(html, /PRIVATE STORY/);
    assert.equal(markedIds[0], unread[0].id);
    user = { id: "outsider", preferredLanguage: "en" };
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
    const familyDraft = await creator.saveMomentDraft("personal", "", { ...draft, personalRecipientKind: "family", personalRecipientId: "family" });
    const restoredFamilyDraft = await creator.loadMomentDraft("personal");
    assert.equal(restoredFamilyDraft.draft.personalRecipientId, "family");
    assert.equal((await creator.publishMoment("personal", familyDraft.draftId, restoredFamilyDraft.draft)).success, true);
    assert.equal((await access.getPersonalMoments("family")).length, 1);
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'family'");
    assert.equal((await access.getPersonalMoments("family")).length, 0);
    assert.equal((await activity.getUnreadFamilyFeedActivity("family")).length, 0);
    assert.match((await creator.publishMoment("personal", "", { ...draft, personalRecipientId: "family" })).error, /no longer available/);
    assert.equal((await creator.publishMoment("personal", "", draft)).success, true);
    assert.equal((await activity.getUnreadFamilyFeedActivity("connected")).length, 1);
    await db.exec("UPDATE connected_lives SET status = 'declined' WHERE id = 'connection'");
    assert.equal((await access.getPersonalMoments("connected")).length, 0);
    assert.equal((await activity.getUnreadFamilyFeedActivity("connected")).length, 0);
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'connected'");
    assert.equal((await access.getPersonalMoments("connected")).length, 0);
    assert.equal((await activity.getUnreadFamilyFeedActivity("connected")).length, 0);
    await db.exec("UPDATE connected_lives SET status = 'accepted' WHERE id = 'connection'");
    assert.equal((await access.getPersonalMoments("connected")).length, 2);
    assert.equal((await activity.getUnreadFamilyFeedActivity("connected")).length, 1);
    await db.exec(`
      INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES ('tree', 'connected', '2026');
      DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'connected';
    `);
    assert.equal((await access.getPersonalMoments("connected")).length, 2);
    const protectedDraft = await creator.saveMomentDraft("personal", "", { ...draft, accessCodeRequired: true, accessCode: "secret" });
    assert.match((await creator.publishMoment("personal", protectedDraft.draftId, draft)).error, /access code/);
    assert.match((await creator.saveMomentDraft("personal", protectedDraft.draftId, draft)).error, /protected draft/);
    assert.equal((await creator.loadMomentDraft("personal")).accessCodeSaved, true);
  } finally {
    await db.close();
  }
});

test("private media delivery, playback, draft preservation and revocation", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "049_personal_moment_current_relationships.sql"), "utf8"));
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "050_personal_moment_media.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    const binding = fs.readFileSync(path.join(root, "db", "migrations", "052_personal_moment_relationship_binding.sql"), "utf8");
    await db.exec(binding);
    await db.exec(binding);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['owner','recipient','outsider']) id;
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'owner', 'recipient', 'Recipient', 'Family', 'accepted', '2026', '2026');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at) VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES ('tree', 'owner', '2026'), ('tree', 'recipient', '2026');
      INSERT INTO moment_audio (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('audio', 'owner', 'audio/private.mp3', 'audio.mp3', 'audio/mpeg', 10, 'ready'),
             ('audio-only', 'owner', 'audio/only.mp3', 'audio.mp3', 'audio/mpeg', 10, 'ready'),
             ('other-audio', 'outsider', 'audio/other.mp3', 'audio.mp3', 'audio/mpeg', 10, 'ready');
      INSERT INTO moment_videos (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('video', 'owner', 'video/private.mp4', 'video.mp4', 'video/mp4', 10, 'ready'),
             ('video-only', 'owner', 'video/only.mp4', 'video.mp4', 'video/mp4', 10, 'ready');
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
    const env = {
      PERSONAL_MOMENT_SENDING_ENABLED: "false",
      PERSONAL_MOMENT_MEDIA_ENABLED: "false",
      PERSONAL_MOMENT_PREVIEW_USER_IDS: "owner",
    };
    env.PERSONAL_MOMENT_SENDING_ENABLED = "true";
    let user = { id: "owner" };
    const enabled = load("lib\\personal-moments-enabled.ts", { "server-only": {} }, env);
    const photoValidator = load("lib\\profile-photo.ts", { "server-only": {} });
    const creator = load("lib\\moment-actions.ts", {
      "node:crypto": { randomUUID }, "@/lib/auth": { getCurrentUser: async () => user },
      "@/lib/db": { getSql: () => sql }, "@/lib/password": { hashSecret: async () => "hash" },
      "@/lib/profile-photo": photoValidator, "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
      "@/lib/personal-moments-enabled": enabled, "@/lib/time-capsule-schedule": { timeCapsuleDelayMinutes: () => null },
      "@/lib/membership-quota": {
        membershipQuotaError: () => null,
        membershipQuotaPolicies: () => "{}",
      },
      "@/lib/entitlements": {
        membershipQuotaEnforcementEnabled: () => env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED !== "false",
        membershipAudienceEnforcementEnabled: () => env.MEMBERSHIP_AUDIENCE_ENFORCEMENT_ENABLED !== "false",
      },
    }, env);
    const initial = load("lib\\moment-types.ts", {}).initialMomentDraft;
    const photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
    const draft = { ...initial, title: "Private media", personalRecipientId: "recipient",
      content: ["photo", "voice", "video"], photoData: photo, audioUploadId: "audio", videoUploadId: "video" };
    assert.equal(enabled.personalMomentMediaEnabled("owner"), false);
    assert.match((await creator.publishMoment("personal", "", draft)).error, /media sending is not available/);
    const saved = await creator.saveMomentDraft("personal", "", draft);
    const restored = await creator.loadMomentDraft("personal");
    assert.equal(restored.draft.videoUploadId, "video");
    assert.equal(restored.draft.audioUploadId, "audio");
    env.PERSONAL_MOMENT_SENDING_ENABLED = "true";
    env.PERSONAL_MOMENT_MEDIA_ENABLED = "true";
    assert.equal(enabled.personalMomentMediaEnabled("owner"), true);
    assert.equal(enabled.personalMomentMediaEnabled("outsider"), true);
    assert.match((await creator.publishMoment("personal", saved.draftId, { ...draft, audioUploadId: "other-audio" })).error, /no longer available/);
    assert.equal((await creator.loadMomentDraft("personal")).draftId, saved.draftId);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM moments")).rows[0].n, 0);
    await db.exec(`CREATE FUNCTION reject_media_notification() RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'Notification unavailable'; END $$;
      CREATE TRIGGER reject_media_notification BEFORE INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION reject_media_notification();`);
    await assert.rejects(creator.publishMoment("personal", saved.draftId, restored.draft), /Notification unavailable/);
    assert.equal((await db.query("SELECT state FROM moment_audio WHERE id = 'audio'")).rows[0].state, "ready");
    assert.equal((await db.query("SELECT state FROM moment_videos WHERE id = 'video'")).rows[0].state, "ready");
    assert.equal((await creator.loadMomentDraft("personal")).draftId, saved.draftId);
    await db.exec("DROP TRIGGER reject_media_notification ON notifications; DROP FUNCTION reject_media_notification()");
    assert.equal((await creator.publishMoment("personal", saved.draftId, restored.draft)).success, true);
    const [moment] = (await db.query("SELECT id FROM moments WHERE title = 'Private media'")).rows;
    assert.equal((await db.query("SELECT relationship_id FROM personal_moment_recipients WHERE moment_id = $1", [moment.id])).rows[0].relationship_id, "connection");
    assert.equal((await db.query("SELECT state FROM moment_audio WHERE id = 'audio'")).rows[0].state, "attached");
    assert.equal((await db.query("SELECT state FROM moment_videos WHERE id = 'video'")).rows[0].state, "attached");
    for (const item of [
      { title: "Photo only", content: ["photo"], photoData: photo },
      { title: "Audio only", content: ["voice"], audioUploadId: "audio-only" },
      { title: "Video only", content: ["video"], videoUploadId: "video-only" },
    ]) {
      assert.equal((await creator.publishMoment("personal", "", { ...initial, personalRecipientId: "recipient", ...item })).success, true);
    }

    const access = load("lib\\personal-moments.ts", { "server-only": {}, "@/lib/db": { getSql: () => sql } });
    const activity = load("lib\\family-activity.ts", {
      "server-only": {}, "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
      "@/lib/db": { getSql: () => sql }, "@/lib/family-calendar-data": {},
      "@/lib/family-calendar": {}, "@/lib/tree-milestones-data": {},
    });
    assert.equal((await access.getPersonalMoments("recipient")).length, 4);
    assert.equal((await access.getPersonalMoments("outsider")).length, 0);
    assert.equal((await access.getAccessiblePersonalMoment("recipient", moment.id)).photoData, null);
    assert.equal((await access.getAccessiblePersonalMoment("recipient", moment.id, true)).photoData, photo);
    assert.doesNotMatch(JSON.stringify(await activity.getUnreadFamilyFeedActivity("recipient")), /Private media|data:image/);

    let blobReads = 0;
    const stream = load("lib\\moment-media-stream.ts", {
      "@vercel/blob": { get: async (_pathname, options) => {
        blobReads++;
        const range = options.headers?.Range;
        return { statusCode: 200, headers: new Headers(range ? { "content-range": `bytes ${range.slice(6)}/10` } : {}),
          stream: new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([1, 2, 3, 4])); controller.close(); } }) };
      } },
    });
    const routeDeps = {
      "@/lib/auth": { getCurrentUser: async () => user },
      "@/lib/moment-access": { getAccessibleMoment: async () => null },
      "@/lib/cannot-open-until": { getAccessibleTimeCapsule: async () => null },
      "@/lib/personal-moments": access, "@/lib/db": { getSql: () => sql },
      "@/lib/moment-media-stream": stream, "@/lib/profile-photo": photoValidator,
    };
    const routes = Object.fromEntries(["photo", "audio", "video"].map((kind) =>
      [kind, load(`app\\api\\moments\\[id]\\${kind}\\route.ts`, routeDeps)]));
    const fetch = (kind, range = "", id = moment.id) => routes[kind].GET(new Request("https://example.test/media", {
      headers: range ? { Range: range } : {},
    }), { params: Promise.resolve({ id }) });
    let markedIds;
    const page = load("app\\personal-moments\\[id]\\page.tsx", {
      "react/jsx-runtime": jsxRuntime, "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
      "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
      "next/navigation": { notFound: () => { throw new Error("not found"); } },
      "@/lib/auth": { requireUser: async () => user }, "@/lib/personal-moments": access,
      "@/lib/family-activity": activity, "@/app/mark-family-activity-read": { default: ({ notificationIds }) => { markedIds = notificationIds; return null; } },
    });
    user = { id: "recipient", preferredLanguage: "en" };
    const html = renderToStaticMarkup(await page.default({ params: Promise.resolve({ id: moment.id }) }));
    for (const kind of ["photo", "audio", "video"]) assert.match(html, new RegExp(`/api/moments/${moment.id}/${kind}`));
    assert.equal(markedIds.length, 1);
    const actions = load("app\\actions\\family-activity.ts", {
      "next/cache": { revalidatePath() {} }, "@/lib/auth": { requireUser: async () => user },
      "@/lib/cannot-open-until": {}, "@/lib/db": { getSql: () => sql }, "@/lib/family-activity": activity,
    });
    await actions.markFamilyFeedActivityRead(markedIds[0]);
    assert.equal((await activity.getUnreadFamilyFeedActivity("recipient")).length, 3);
    const photoResponse = await fetch("photo");
    assert.equal(photoResponse.status, 200);
    assert.equal(photoResponse.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(Buffer.from(await photoResponse.arrayBuffer()), Buffer.from(photo.split(",")[1], "base64"));
    for (const kind of ["audio", "video"]) {
      const part = await fetch(kind, "bytes=2-5");
      assert.equal(part.status, 206);
      assert.equal(part.headers.get("content-range"), "bytes 2-5/10");
      assert.equal(part.headers.get("cache-control"), "private, no-store");
    }
    user = { id: "outsider" };
    await assert.rejects(page.default({ params: Promise.resolve({ id: moment.id }) }), /not found/);
    for (const kind of ["photo", "audio", "video"]) {
      const denied = await fetch(kind);
      assert.equal(denied.status, 404);
      assert.equal(denied.headers.get("cache-control"), "private, no-store");
    }
    user = null;
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind)).status, 404);
    assert.equal(blobReads, 2);
    user = { id: "recipient" };
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'recipient'");
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind)).status, 200);
    await db.exec("INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES ('tree', 'recipient', '2026')");
    await db.exec("UPDATE connected_lives SET status = 'declined' WHERE id = 'connection'");
    await db.exec(`INSERT INTO connected_lives
      (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('other-connection', 'owner', 'recipient', 'Recipient', 'Family', 'accepted', '2026', '2026')`);
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind)).status, 404);
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'recipient'");
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind)).status, 404);
    await assert.rejects(page.default({ params: Promise.resolve({ id: moment.id }) }), /not found/);
    const readsBeforeDeniedRanges = blobReads;
    for (const kind of ["audio", "video"]) assert.equal((await fetch(kind, "bytes=2-5")).status, 404);
    assert.equal(blobReads, readsBeforeDeniedRanges);
    assert.equal((await activity.getUnreadFamilyFeedActivity("recipient")).length, 0);
    user = { id: "owner" };
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind)).status, 200);
    await db.exec("UPDATE connected_lives SET status = 'accepted' WHERE id = 'connection'");
    user = { id: "recipient", preferredLanguage: "en" };
    env.PERSONAL_MOMENT_MEDIA_ENABLED = "false";
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind)).status, 200);
    assert.match(renderToStaticMarkup(await page.default({ params: Promise.resolve({ id: moment.id }) })), /Private media/);
    assert.equal((await activity.getUnreadFamilyFeedActivity("recipient")).length, 3);
    await db.query("UPDATE moments SET archived_at = CURRENT_TIMESTAMP WHERE id = $1", [moment.id]);
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind)).status, 404);

    await db.exec(`
      INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES ('tree', 'recipient', '2026');
      INSERT INTO moment_audio (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('family-audio', 'owner', 'audio/family.mp3', 'audio.mp3', 'audio/mpeg', 10, 'ready');
      INSERT INTO moment_videos (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('family-video', 'owner', 'video/family.mp4', 'video.mp4', 'video/mp4', 10, 'ready');
    `);
    user = { id: "owner" };
    env.PERSONAL_MOMENT_MEDIA_ENABLED = "true";
    assert.equal((await creator.publishMoment("personal", "", {
      ...draft, title: "Family media", personalRecipientKind: "family",
      audioUploadId: "family-audio", videoUploadId: "family-video",
    })).success, true);
    const [familyMoment] = (await db.query("SELECT id FROM moments WHERE title = 'Family media'")).rows;
    const [bindingRow] = (await db.query("SELECT relationship_kind, relationship_id FROM personal_moment_recipients WHERE moment_id = $1", [familyMoment.id])).rows;
    assert.equal(bindingRow.relationship_kind, "family");
    assert.equal(bindingRow.relationship_id, "tree");
    user = { id: "recipient" };
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind, "", familyMoment.id)).status, 200);
    assert.equal((await activity.getUnreadFamilyFeedActivity("recipient")).some((item) => item.entityId === familyMoment.id), true);
    await db.exec(`
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('other-tree', 'owner', 'Other', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, joined_at)
      VALUES ('other-tree', 'owner', '2026'), ('other-tree', 'recipient', '2026');
      DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'recipient';
    `);
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind, "", familyMoment.id)).status, 404);
    await assert.rejects(page.default({ params: Promise.resolve({ id: familyMoment.id }) }), /not found/);
    assert.equal((await activity.getUnreadFamilyFeedActivity("recipient")).some((item) => item.entityId === familyMoment.id), false);
    const [familyNotification] = (await db.query("SELECT id FROM notifications WHERE related_entity_id = $1", [familyMoment.id])).rows;
    await actions.markFamilyFeedActivityRead(familyNotification.id);
    await db.exec("INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES ('tree', 'recipient', '2026')");
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind, "", familyMoment.id)).status, 200);
    assert.equal((await activity.getUnreadFamilyFeedActivity("recipient")).some((item) => item.entityId === familyMoment.id), true);
    user = { id: "outsider" };
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind, "", familyMoment.id)).status, 404);
    user = null;
    for (const kind of ["photo", "audio", "video"]) assert.equal((await fetch(kind, "", familyMoment.id)).status, 404);
  } finally {
    await db.close();
  }
});
