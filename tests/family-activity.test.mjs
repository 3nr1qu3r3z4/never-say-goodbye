import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import * as crypto from "node:crypto";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function load(file, dependencies, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, Response, console, ...globals, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  return exports;
}

test("calendar occurrences use existing unread activity and remain scoped, deduplicated and read per viewer", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "056_family_calendar_feed_activity.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at, birth_date, share_birthday)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', '2026', '2026', '2000-03-10', true),
        ('member', 'member@example.test', 'hash', 'Member', 'Test', 'Member', 'full-name', 'free', '2026', '2026', NULL, false),
        ('other', 'other@example.test', 'hash', 'Other', 'Test', 'Other', 'full-name', 'free', '2026', '2026', NULL, false);
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'owner', 'Family', '2026', '2026'), ('other-tree', 'other', 'Other', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES
        ('tree', 'owner', 'owner', '2026'), ('tree', 'member', 'member', '2026'),
        ('other-tree', 'other', 'owner', '2026'), ('other-tree', 'owner', 'member', '2026');
      INSERT INTO family_calendar_events (id, tree_id, creator_user_id, title, event_date, repeats_yearly) VALUES
        ('reunion', 'tree', 'owner', 'Family Reunion', '2026-03-10', false),
        ('passing', 'tree', 'owner', 'Enrique Reza Sr. Passing Anniversary', '2000-03-10', true),
        ('meeting', 'tree', 'owner', 'First Day We Met', '2026-03-10', false),
        ('recovery', 'tree', 'owner', 'Recovery Day', '2026-03-10', false),
        ('tomorrow', 'tree', 'owner', 'Tomorrow', '2026-03-11', false),
        ('foreign', 'other-tree', 'other', 'Other family', '2026-03-10', false);
    `);
    const sql = async (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(text, values)).rows;
    };
    const calendar = load("lib/family-calendar.ts", {});
    const data = load("lib/family-calendar-data.ts", { "server-only": {}, "@/lib/db": { getSql: () => sql } });
    const treeData = load("lib/tree-milestones-data.ts", { "server-only": {}, "@/lib/db": { getSql: () => sql } });
    let now = "2026-03-10T12:00:00Z";
    class Clock extends Date {
      constructor(...args) { super(...(args.length ? args : [now])); }
    }
    const access = { cannotOpenUntilEnabled: () => false };
    const activity = load("lib/family-activity.ts", {
      "server-only": {}, "@/lib/db": { getSql: () => sql }, "@/lib/cannot-open-until": access,
      "@/lib/family-calendar": calendar, "@/lib/family-calendar-data": data, "@/lib/tree-milestones-data": treeData,
    }, { Date: Clock });
    let user = { id: "owner" };
    const auth = { getCurrentUser: async () => user, requireUser: async () => user };
    const actions = load("app/actions/family-activity.ts", {
      "next/cache": { revalidatePath() {} }, "@/lib/auth": auth, "@/lib/db": { getSql: () => sql },
      "@/lib/cannot-open-until": access, "@/lib/family-activity": activity,
    });
    const route = load("app/api/family-activity/route.ts", { "@/lib/auth": auth, "@/lib/family-activity": activity });
    const todays = await activity.getTodayFamilyCalendarEvents("owner");
    assert.equal(todays.length, 5, JSON.stringify(todays));
    const first = await (await route.GET()).json();
    assert.equal(first.count, 5);
    assert.deepEqual(first.activity.map((item) => item.message).sort(),
      ["Enrique Reza Sr. Passing Anniversary", "Family Reunion", "First Day We Met", "Owner Birthday", "Recovery Day"]);
    await db.exec(`
      UPDATE users SET preferred_language = 'es', memorial_date = '2020-04-04',
        share_memorial_date = true, share_anniversary = true WHERE id = 'owner';
      UPDATE users SET share_anniversary = true WHERE id = 'member';
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, birth_date, memorial_date, created_at, updated_at)
        VALUES ('relative', 'tree', 'owner', 'Relative', 'Family', '1980-04-04', '2020-04-04', '2026', '2026'),
               ('remembered', 'tree', 'owner', 'Remembered', 'Family', NULL, NULL, '2026', '2026');
      INSERT INTO honored_lives (id, family_placeholder_id, passing_date) VALUES ('honored', 'remembered', '2020-04-04');
      INSERT INTO future_moment_makers (id, owner_user_id, legacy_tree_id, name, relationship, expected_birth_date, created_at, updated_at)
        VALUES ('future', 'owner', 'tree', 'Future', 'Family', '2027-04-04', '2026', '2026');
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, anniversary_date, created_at, updated_at)
        VALUES ('pair', 'owner', 'member', 'Member', 'Family', 'accepted', '2000-04-04', '2026', '2026');
    `);
    const spanishCalendar = await data.getCalendarEvents("owner", "tree");
    const title = (id) => spanishCalendar.find((event) => event.id === id)?.title;
    assert.equal(title("birthday:owner"), "Cumpleaños de Owner");
    assert.equal(title("memorial:owner"), "Fecha conmemorativa de Owner");
    assert.equal(title("placeholder-birthday:relative"), "Cumpleaños de Relative");
    assert.equal(title("placeholder-memorial:relative"), "Fecha conmemorativa de Relative");
    assert.equal(title("honored-passing:remembered"), "Fecha de fallecimiento de Remembered");
    assert.equal(title("future:future"), "Nacimiento previsto de Future");
    assert.equal(title("anniversary:pair"), "Aniversario de Owner y Member");
    assert.equal(title("event:reunion"), "Family Reunion");
    const spanishFeed = await activity.getTodayFamilyCalendarEvents("owner");
    assert.equal(spanishFeed.find((event) => event.id === "birthday:owner").title, title("birthday:owner"));
    const spanishUnread = await activity.getUnreadFamilyFeedActivity("owner");
    assert.equal(spanishUnread.find((item) => item.eventId === "birthday:owner").message, title("birthday:owner"));
    assert.equal(spanishUnread.find((item) => item.eventId === "event:reunion").message, "Family Reunion");
    assert.equal(spanishUnread.length, first.count);
    await db.exec(`INSERT INTO family_tree_milestones
      (id, tree_id, user_id, kind, title, month, day, repeats_yearly)
      VALUES ('stored-milestone', 'tree', 'member', 'birthday', 'Birthday', 3, 10, true)`);
    const storedRows = await treeData.getTreeMilestones("owner", "tree");
    const stored = calendar.datedCalendarMilestones(storedRows)
      .find((event) => event.id === "tree-birthday:stored-milestone");
    const storedFeed = (await activity.getTodayFamilyCalendarEvents("owner"))
      .find((event) => event.id === stored.id);
    assert.equal(storedRows.find((item) => item.id === "stored-milestone").title, "Birthday");
    assert.equal(stored.title, "Cumpleaños de Member");
    assert.equal(storedFeed.title, stored.title);
    const storedUnread = (await activity.getUnreadFamilyFeedActivity("owner"))
      .find((item) => item.eventId === stored.id);
    assert.equal(storedUnread.message, stored.title);
    const englishStored = calendar.datedCalendarMilestones(await treeData.getTreeMilestones("member", "tree"))
      .find((event) => event.id === "tree-birthday:stored-milestone");
    assert.equal(englishStored.title, "Member Birthday");
    await db.query("DELETE FROM notifications WHERE id = $1", [storedUnread.id]);
    await db.exec("DELETE FROM family_tree_milestones WHERE id = 'stored-milestone'");
    const memberCalendar = await data.getCalendarEvents("member", "tree");
    assert.equal(memberCalendar.find((event) => event.id === "birthday:owner").title, "Owner Birthday");
    await db.exec("UPDATE users SET preferred_language = 'en' WHERE id = 'owner'");
    assert.equal((await activity.getUnreadFamilyFeedActivity("member")).length, 0);
    assert.deepEqual(Array.from((await activity.getUnreadFamilyFeedActivity("other")), (item) => item.message).sort(),
      ["Other family", "Owner Birthday"]);
    const repeated = await Promise.all([activity.getUnreadFamilyFeedActivity("owner"), activity.getUnreadFamilyFeedActivity("owner")]);
    assert.equal(repeated[0].length, 5);
    assert.equal(repeated[1].length, 5);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM notifications WHERE recipient_user_id = 'owner' AND type = 'family_calendar_event'")).rows[0].count, 5);
    const reunion = first.activity.find((item) => item.message === "Family Reunion");
    user = { id: "member" };
    await actions.markFamilyFeedActivityRead(reunion.id);
    user = { id: "owner" };
    await actions.markFamilyFeedActivityRead(reunion.id);
    assert.equal((await (await route.GET()).json()).count, 4);
    assert.ok((await activity.getTodayFamilyCalendarEvents("owner")).some((event) => event.title === "Family Reunion"));
    const annual = first.activity.find((item) => item.message === "Enrique Reza Sr. Passing Anniversary");
    await actions.markFamilyFeedActivityRead(annual.id);
    now = "2027-03-10T12:00:00Z";
    const nextYear = await (await route.GET()).json();
    assert.equal(nextYear.count, 2);
    assert.notEqual(nextYear.activity.find((item) => item.message === annual.message).id, annual.id);
    now = "2026-03-10T12:00:00Z";
    await db.exec("UPDATE users SET share_birthday = false WHERE id = 'owner'; DELETE FROM family_calendar_events WHERE id IN ('passing', 'meeting', 'recovery')");
    assert.deepEqual((await (await route.GET()).json()).activity.map((item) => item.message), ["Owner Birthday"]);
    now = "2026-03-11T00:00:00Z";
    assert.deepEqual((await (await route.GET()).json()).activity.map((item) => item.message), ["Tomorrow"]);
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'owner'");
    assert.equal((await (await route.GET()).json()).count, 0);
  } finally {
    await db.close();
  }
});

test("delivery activity is atomic, recipient-only, read at its native location, and revoked with access", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "042_cannot_open_until_activity.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, discoverability, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', 'searchable', '2026', '2026'
      FROM unnest(ARRAY['owner','recipient','other']) id;
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
      VALUES ('one', 'owner', 'cannot-open-until', 'Private title', 'SECRET STORY', 'private', '2026', '2026'),
        ('claim-moment', 'owner', 'cannot-open-until', 'Claim title', 'SECRET CLAIM', 'private', '2026', '2026'),
        ('rollback', 'owner', 'cannot-open-until', 'Rollback', 'SECRET', 'private', '2026', '2026');
      SELECT activate_recipient_time_capsule('owner', 'one', 'current', 'recipient', NULL, 'UTC', NULL, 60);
    `);
    const sql = async (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(text, values)).rows;
    };
    let user = { id: "recipient" }, enabled = true;
    const auth = { getCurrentUser: async () => user, requireUser: async () => {
      if (!user) throw new Error("Not authenticated");
      return user;
    } };
    const access = { cannotOpenUntilEnabled: () => enabled };
    const activity = load("lib/family-activity.ts", {
      "server-only": {}, "@/lib/cannot-open-until": access, "@/lib/db": { getSql: () => sql },
      "@/lib/family-calendar-data": {}, "@/lib/family-calendar": {}, "@/lib/tree-milestones-data": {},
    });

    const actions = load("app/actions/family-activity.ts", {
      "next/cache": { revalidatePath() {} }, "@/lib/auth": auth,
      "@/lib/cannot-open-until": access, "@/lib/db": { getSql: () => sql },
      "@/lib/family-activity": activity,
    });
    const route = load("app/api/family-activity/route.ts", {
      "@/lib/auth": auth, "@/lib/family-activity": activity,
    });
    const first = (await activity.getTimeCapsuleActivity("recipient"))[0];
    assert.ok(first.id);
    assert.equal(first.readAt, null);
    assert.equal(first.momentId, "one");
    assert.doesNotMatch(JSON.stringify(first), /SECRET|Private title/);
    assert.equal((await activity.getTimeCapsuleActivity("other")).length, 0);
    assert.equal((await (await route.GET()).json()).count, 1);
    await db.exec(`INSERT INTO notifications
      (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id, message, created_at, updated_at)
      VALUES ('connection', 'recipient', 'owner', 'connected_lives_request', 'connection', 'connection', 'Request', '2026', '2026')`);
    const lives = load("app/actions/connected-lives.ts", {
      "node:crypto": crypto, "next/cache": { revalidatePath() {} }, "@/lib/auth": auth,
      "@/lib/db": { getSql: () => sql }, "@/lib/connected-lives": {},
      "@/lib/locales/connected-lives-links": load("lib/locales/connected-lives-links.ts", {}),
    });
    await lives.markLivesNotificationViewed("connection");
    assert.equal((await db.query("SELECT read_at FROM notifications WHERE id = 'connection'")).rows[0].read_at, null);
    assert.equal((await activity.getTimeCapsuleActivity("recipient"))[0].readAt, null);
    user = { id: "other" };
    await actions.markTimeCapsuleActivityRead(first.id);
    assert.equal((await activity.getTimeCapsuleActivity("recipient"))[0].readAt, null);
    user = { id: "recipient" };
    enabled = false;
    assert.equal((await (await route.GET()).json()).count, 0);
    await assert.rejects(actions.markTimeCapsuleActivityRead(first.id), /access is unavailable/);
    enabled = true;
    await actions.markTimeCapsuleActivityRead(first.id);
    assert.ok((await activity.getTimeCapsuleActivity("recipient"))[0].readAt);
    assert.equal((await (await route.GET()).json()).count, 0);
    await db.exec("UPDATE cannot_open_until_settings SET updated_at = clock_timestamp() WHERE moment_id = 'one'");
    assert.ok((await activity.getTimeCapsuleActivity("recipient"))[0].readAt);

    await db.exec("UPDATE cannot_open_until_settings SET intended_user_id = 'other', recipient_user_id = 'other' WHERE moment_id = 'one'");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 0);
    assert.equal((await activity.getTimeCapsuleActivity("other")).length, 1);
    await db.exec("UPDATE cannot_open_until_settings SET intended_user_id = 'recipient', recipient_user_id = 'recipient' WHERE moment_id = 'one'");
    const reassigned = (await activity.getTimeCapsuleActivity("recipient"))[0];
    assert.notEqual(reassigned.id, first.id);
    await actions.markTimeCapsuleActivityRead(first.id);
    assert.equal((await activity.getTimeCapsuleActivity("recipient"))[0].readAt, null);
    await db.exec("UPDATE moments SET archived_at = clock_timestamp() WHERE id = 'one'");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 0);
    await actions.markTimeCapsuleActivityRead(reassigned.id);
    await db.exec("UPDATE moments SET archived_at = NULL WHERE id = 'one'");
    assert.equal((await activity.getTimeCapsuleActivity("recipient"))[0].readAt, null);

    await db.exec(`
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
        VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO future_moment_makers (id, owner_user_id, legacy_tree_id, name, relationship, created_at, updated_at)
        VALUES ('future', 'owner', 'tree', 'Future', 'Child', '2026', '2026');
      SELECT activate_recipient_time_capsule('owner', 'claim-moment', 'future', 'future', NULL, 'UTC', NULL, 60);
      SELECT create_time_capsule_claim('owner', 'claim-moment', 'claim', 'hash');
      UPDATE cannot_open_until_claims SET status = 'pending', claimant_user_id = 'recipient' WHERE id = 'claim';
    `);
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 1);
    await db.exec("SELECT decide_time_capsule_claim('owner', 'claim', true)");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 2);
    await db.exec("UPDATE cannot_open_until_claims SET status = 'revoked' WHERE id = 'claim'");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 1);
    await db.exec("BEGIN; SELECT activate_recipient_time_capsule('owner', 'rollback', 'current', 'recipient', NULL, 'UTC', NULL, 60); ROLLBACK;");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 1);
    await db.exec("UPDATE moments SET archived_at = clock_timestamp() WHERE id = 'rollback'; SELECT activate_recipient_time_capsule('owner', 'rollback', 'current', 'recipient', NULL, 'UTC', NULL, 60)");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 1);
    await db.exec("UPDATE moments SET archived_at = NULL WHERE id = 'rollback'");
    assert.equal((await activity.getTimeCapsuleActivity("recipient")).length, 2);
    user = null;
    assert.equal((await route.GET()).status, 401);
    await assert.rejects(actions.markTimeCapsuleActivityRead(reassigned.id), /Not authenticated/);
  } finally {
    await db.close();
  }
});

test("family activity is per viewer, rechecks access, and clears only the viewed item", {
  skip: process.env.CANNOT_OPEN_TEST_PGLITE ? false : "Set CANNOT_OPEN_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CANNOT_OPEN_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "043_family_feed_activity.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, discoverability, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', 'searchable', '2026', '2026'
      FROM unnest(ARRAY['owner','member','outsider']) id;
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
        VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES
        ('tree', 'owner', '2026'), ('tree', 'member', '2026');
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
        VALUES ('old-request', 'outsider', 'member', 'Member', 'Family', 'pending', '2020', '2020');
      INSERT INTO notifications (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id, message, created_at, updated_at)
        VALUES ('old-activity', 'member', 'outsider', 'connected_lives_request', 'connected_lives', 'old-request', 'Old request', '2020-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z');
      INSERT INTO family_bulletins (id, tree_id, author_user_id, message) VALUES ('bulletin', 'tree', 'owner', 'Hello');
      INSERT INTO family_event_updates (id, tree_id, event_id, occurrence_date, author_user_id, message)
        VALUES ('update', 'tree', 'event:1', '2026-12-01', 'owner', 'Update');
      INSERT INTO moments (id, user_id, kind, title, story, audience, created_at, updated_at)
        VALUES ('shared', 'owner', 'shared', 'Family moment', 'secret', 'family', '2026', '2026');
    `);
    const sql = async (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(text, values)).rows;
    };
    const calendar = load("lib/family-calendar.ts", {});
    let eventExists = true;
    const access = { cannotOpenUntilEnabled: () => true };
    const activity = load("lib/family-activity.ts", {
      "server-only": {}, "@/lib/cannot-open-until": access, "@/lib/db": { getSql: () => sql },
      "@/lib/family-calendar-data": { getCalendarEvents: async () => eventExists
        ? [{ id: "event:1", date: "2026-12-01", repeatsYearly: false }] : [] },
      "@/lib/family-calendar": calendar, "@/lib/tree-milestones-data": { getTreeMilestones: async () => [] },
    });
    let user = { id: "member" };
    const actions = load("app/actions/family-activity.ts", {
      "next/cache": { revalidatePath() {} }, "@/lib/auth": { requireUser: async () => user },
      "@/lib/cannot-open-until": access, "@/lib/db": { getSql: () => sql },
      "@/lib/family-activity": activity,
    });
    let unread = await activity.getUnreadFamilyFeedActivity("member");
    assert.deepEqual([...unread.map((item) => item.type)].sort(), ["family_shout_out", "family_update", "shared_moment"]);
    assert.equal((await activity.getUnreadFamilyFeedActivity("owner")).length, 0);
    assert.equal((await activity.getUnreadFamilyFeedActivity("outsider")).length, 0);
    assert.doesNotMatch(JSON.stringify(unread), /secret|Family moment|Hello|Update/);
    const shoutout = unread.find((item) => item.type === "family_shout_out");
    assert.equal(shoutout.actorName, "owner");
    assert.equal(shoutout.actorNameIsFallback, false);
    await db.query("UPDATE notifications SET actor_user_id = NULL WHERE id = $1", [shoutout.id]);
    const unknownActor = (await activity.getUnreadFamilyFeedActivity("member")).find((item) => item.id === shoutout.id);
    assert.equal(unknownActor.actorName, "Someone");
    assert.equal(unknownActor.actorNameIsFallback, true);
    await db.query("UPDATE users SET display_name = 'Someone' WHERE id = 'owner'");
    await db.query("UPDATE notifications SET actor_user_id = 'owner' WHERE id = $1", [shoutout.id]);
    const namedSomeone = (await activity.getUnreadFamilyFeedActivity("member")).find((item) => item.id === shoutout.id);
    assert.equal(namedSomeone.actorName, "Someone");
    assert.equal(namedSomeone.actorNameIsFallback, false);
    await db.query("UPDATE users SET display_name = 'owner' WHERE id = 'owner'");
    user = { id: "outsider" };
    await actions.markFamilyFeedActivityRead(shoutout.id);
    assert.equal((await activity.getUnreadFamilyFeedActivity("member")).length, 3);
    user = { id: "member" };
    await actions.markFamilyFeedActivityRead(shoutout.id);
    assert.equal((await activity.getUnreadFamilyFeedActivity("member")).length, 2);
    eventExists = false;
    assert.equal((await activity.getUnreadFamilyFeedActivity("member")).length, 1);
    eventExists = true;
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'member'");
    assert.equal((await activity.getUnreadFamilyFeedActivity("member")).length, 0);
    await db.exec("INSERT INTO legacy_tree_members (tree_id, user_id, joined_at) VALUES ('tree', 'member', '2026')");
    assert.equal((await activity.getUnreadFamilyFeedActivity("member")).length, 2);
    await db.exec("UPDATE moments SET archived_at = clock_timestamp() WHERE id = 'shared'");
    assert.equal((await activity.getUnreadFamilyFeedActivity("member")).length, 1);
    await db.exec("UPDATE moments SET archived_at = NULL WHERE id = 'shared'");
    const shared = (await activity.getUnreadFamilyFeedActivity("member")).find((item) => item.type === "shared_moment");
    await actions.markFamilyFeedActivityRead(shared.id);
    assert.equal((await activity.getUnreadFamilyFeedActivity("member")).length, 1);
    const lives = load("app/actions/connected-lives.ts", {
      "node:crypto": crypto, "next/cache": { revalidatePath() {} },
      "@/lib/auth": { requireUser: async () => ({ ...user, displayName: user.id, preferredLanguage: "en" }) },
      "@/lib/db": { getSql: () => sql }, "@/lib/connected-lives": { isRelationshipType: () => true },
      "@/lib/locales/connected-lives-links": load("lib/locales/connected-lives-links.ts", {}),
    });
    user = { id: "owner" };
    assert.equal((await lives.sendConnectedLivesRequest("member")).status, "sent");
    const request = (await activity.getUnreadFamilyFeedActivity("member")).find((item) => item.type === "connected_lives_request");
    assert.ok(request);
    assert.equal((await activity.getUnreadFamilyFeedActivity("outsider")).length, 0);
    user = { id: "outsider" };
    await lives.markLivesNotificationViewed(request.id);
    assert.ok((await activity.getUnreadFamilyFeedActivity("member")).some((item) => item.id === request.id));
    user = { id: "member" };
    await lives.markLivesNotificationViewed(request.id);
    assert.ok(!(await activity.getUnreadFamilyFeedActivity("member")).some((item) => item.id === request.id));
    const form = new FormData();
    form.set("requestId", request.entityId);
    form.set("response", "accept");
    form.set("relationshipType", "family");
    assert.equal((await lives.respondToConnectedLivesRequest({}, form)).status, "connected");
    const acceptance = (await activity.getUnreadFamilyFeedActivity("owner")).find((item) => item.type === "connected_lives_accepted");
    assert.ok(acceptance);
    await db.query("UPDATE connected_lives SET status = 'declined' WHERE id = $1", [request.entityId]);
    assert.ok(!(await activity.getUnreadFamilyFeedActivity("owner")).some((item) => item.id === acceptance.id));
    user = { id: "owner" };
    assert.equal((await lives.sendConnectedLivesRequest("member")).status, "sent");
    user = { id: "member" };
    const newRequest = (await activity.getUnreadFamilyFeedActivity("member")).find((item) => item.type === "connected_lives_request");
    assert.ok(newRequest);
    assert.notEqual(newRequest.id, request.id);
    await lives.markLivesNotificationViewed(request.id);
    assert.ok((await activity.getUnreadFamilyFeedActivity("member")).some((item) => item.id === newRequest.id));
    form.set("response", "decline");
    assert.equal((await lives.respondToConnectedLivesRequest({}, form)).status, "none");
    assert.ok((await activity.getUnreadFamilyFeedActivity("owner")).some((item) => item.type === "connected_lives_declined"));
    assert.ok(!(await activity.getUnreadFamilyFeedActivity("outsider")).some((item) => item.type.startsWith("connected_lives_")));
  } finally {
    await db.close();
  }
});
