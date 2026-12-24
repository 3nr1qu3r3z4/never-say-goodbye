import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import crypto from "node:crypto";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const packagePath = process.env.HONORED_LIVES_TEST_PGLITE;
if (!packagePath) throw new Error("HONORED_LIVES_TEST_PGLITE must point to a local PGlite installation.");
const { PGlite } = createRequire(import.meta.url)(packagePath);
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

function load(file, dependencies) {
  const source = ts.transpileModule(read(file), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(source, {
    exports, Date, Buffer, Response,
    require(name) {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

function form(values) {
  const result = new FormData();
  for (const [key, value] of Object.entries(values)) result.set(key, value);
  return result;
}

function momentActions(db, userId) {
  const sql = (strings, ...values) => db.query(
    strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, ""), values,
  ).then((result) => result.rows);
  sql.transaction = (queries) => Promise.all(queries);
  return load("lib/moment-actions.ts", {
    "node:crypto": crypto, "@/lib/auth": { getCurrentUser: async () => ({ id: userId }) },
    "@/lib/db": { getSql: () => sql }, "@/lib/password": {}, "@/lib/profile-photo": {},
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => true },
    "@/lib/personal-moments-enabled": {}, "@/lib/time-capsule-schedule": {}, "@/lib/membership-quota": {},
  });
}

test("grant controls disclose limited rights and require explicit consent", () => {
  const component = load("app/honored-lives/[id]/honored-life-grants.tsx", {
    react: React, "react/jsx-runtime": jsxRuntime,
    "@/app/actions/honored-life-grants": { grantHonoredLifeRights: async () => ({}), revokeHonoredLifeRights: async () => ({}) },
    "@/lib/locales/honored-life-grants": load("lib/locales/honored-life-grants.ts", {}),
  }).default;
  const html = renderToStaticMarkup(React.createElement(component, {
    lifeId: "life", grants: [{ id: "one", recipientName: "Recipient", permission: "view" }], language: "en",
  }));
  assert.match(html, /does not grant ownership, tree access, family notes/);
  assert.match(html, /View memorial/);
  assert.match(html, /View and edit memorial content/);
  assert.match(html, /I authorize these rights/);
  assert.match(html, /I want to revoke/);
  assert.equal((html.match(/required=""/g) ?? []).length, 3);
});

for (const mode of ["bootstrap", "upgrade"]) test(`explicit grants preserve only authorized memorial rights after ${mode}`, async () => {
  const db = new PGlite();
  try {
    const schema = read("db/schema.sql").replace(/\r\n/g, "\n");
    const migration = read("db/migrations/085_honored_life_explicit_grants.sql").replace(/\r\n/g, "\n");
    const marker = "\nBEGIN;\n\nALTER TABLE honored_lives ADD COLUMN IF NOT EXISTS contributor_display_name_snapshot";
    const split = schema.lastIndexOf(marker);
    assert.notEqual(split, -1);
    const end = schema.indexOf("\nBEGIN;\n\nALTER TABLE legacy_trees ADD COLUMN IF NOT EXISTS positioning_anchor_user_id", split);
    assert.notEqual(end, -1);
    assert.equal(schema.slice(split, end).trim(), migration.trim());
    await db.exec(mode === "bootstrap" ? schema : schema.slice(0, split));
    if (mode === "upgrade") {
      await db.exec("ALTER TABLE family_placeholders RENAME CONSTRAINT family_placeholders_created_by_user_id_fkey TO legacy_creator_fk");
      await db.exec(migration);
      await db.exec(migration);
      await db.exec(read("db/migrations/086_family_tree_ownership_transfers.sql"));
    }
    await db.exec(`
      INSERT INTO users (id, username, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'legacy-forever', '2026', '2026'
      FROM unnest(ARRAY['creator', 'viewer', 'editor', 'other']) id;
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'creator', 'Private Tree', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('tree', 'creator', 'owner', '2026');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, notes, created_at, updated_at)
      VALUES ('person', 'tree', 'creator', 'Person', 'Family', 'Private tree note', '2026', '2026');
      INSERT INTO honored_lives (id, family_placeholder_id, contributor_user_id, name, relationship, short_story, profile_photo_data)
      VALUES ('life', 'person', 'creator', 'Person', 'Family', 'Story', 'data:image/png;base64,iVBORw0KGgo=');
      INSERT INTO honored_lives (id, contributor_user_id, name, relationship, short_story, detached_notes, detached_notes_visible)
      VALUES ('detached', 'creator', 'Detached', 'Family', 'Story', 'Private detached note', TRUE);
      INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('session', 'creator', '2099-01-01', '2026');
    `);
    let user = { id: "creator", preferredLanguage: "en" };
    const sql = (strings, ...values) => db.query(
      strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, ""), values,
    ).then((result) => result.rows);
    const auth = { getCurrentUser: async () => user, requireUser: async () => user };
    const dbModule = { getSql: () => sql };
    const common = { "next/cache": { revalidatePath() {} }, "@/lib/auth": auth, "@/lib/db": dbModule,
      "@/lib/request-language": { getGuestLanguage: async () => "en", getRequestLanguage: async () => "en" } };
    const grants = load("app/actions/honored-life-grants.ts", {
      ...common, "@/lib/locales/honored-life-grants": load("lib/locales/honored-life-grants.ts", {}),
    });
    const grant = (username, permission = "view") => grants.grantHonoredLifeRights({}, form({
      lifeId: "life", username, permission, confirm: "on",
    }));
    assert.ok((await grants.grantHonoredLifeRights({}, form({ lifeId: "life", username: "viewer", permission: "view" }))).error);
    user = { id: "other", preferredLanguage: "en" };
    assert.ok((await grant("viewer")).error);
    user = { id: "creator", preferredLanguage: "en" };
    assert.ok((await grant("creator")).error);
    assert.ok((await grant("viewer")).success);
    assert.ok((await grant("viewer", "edit_content")).success);
    assert.ok((await grant("viewer")).success);
    assert.deepEqual((await db.query("SELECT permission, status FROM honored_life_grants WHERE recipient_user_id = 'viewer' ORDER BY granted_at")).rows,
      [{ permission: "view", status: "revoked" }, { permission: "edit_content", status: "revoked" }, { permission: "view", status: "active" }]);
    assert.ok((await grant("editor", "edit_content")).success);
    assert.ok((await grants.grantHonoredLifeRights({}, form({
      lifeId: "detached", username: "viewer", permission: "view", confirm: "on",
    }))).success);
    const [viewerGrant] = (await db.query("SELECT id::text AS id FROM honored_life_grants WHERE honored_life_id = 'life' AND recipient_user_id = 'viewer' AND status = 'active'")).rows;
    user = { id: "other", preferredLanguage: "en" };
    assert.ok((await grants.revokeHonoredLifeRights({}, form({ lifeId: "life", grantId: viewerGrant.id, confirm: "on" }))).error);

    const actions = load("app/actions/honored-lives.ts", {
      ...common, "node:crypto": crypto,
      "@/lib/family-calendar": load("lib/family-calendar.ts", {}),
      "@/lib/profile-photo": load("lib/profile-photo.ts", { "server-only": {} }),
      "@/lib/locales/honored-life-create": load("lib/locales/honored-life-create.ts", {}),
      "@/lib/locales/honored-life-detail": load("lib/locales/honored-life-detail.ts", {}),
      "@/lib/locales/profile-editor": load("lib/locales/profile-editor.ts", {}),
    });
    const edit = (extra = {}) => actions.updateHonoredLife({}, form({
      id: "life", name: "Person", relationship: "Family", story: "Edited", grantEdit: "on",
      photoData: "data:image/png;base64,iVBORw0KGgo=", ...extra,
    }));
    assert.ok((await edit()).error);
    user = { id: "viewer", preferredLanguage: "en" };
    assert.ok((await edit()).error);
    user = { id: "editor", preferredLanguage: "en" };
    assert.ok((await edit({ notes: "Forged" })).error);
    assert.ok((await edit({ relationshipTo: "owner" })).error);
    assert.ok((await edit({ showOnTree: "on" })).error);
    assert.ok((await edit()).success);
    assert.deepEqual((await db.query("SELECT short_story, show_on_tree FROM honored_lives WHERE id = 'life'")).rows[0],
      { short_story: "Edited", show_on_tree: true });

    const page = load("app/honored-lives/[id]/page.tsx", {
      "react/jsx-runtime": jsxRuntime, "next/link": { default: ({ children }) => children },
      "next/navigation": { notFound: () => { throw new Error("not found"); } },
      "@/lib/auth": auth, "@/lib/db": dbModule, "@/lib/request-language": common["@/lib/request-language"],
      "@/lib/locales/honored-life-detail": load("lib/locales/honored-life-detail.ts", {}),
      "./honored-life-editor": { default: ({ life }) => React.createElement("p", null,
        `${life.canEdit}:${life.canManagePosition}:${life.canEditNotes}:${life.contributorName}:${life.notes}`) },
      "./honored-life-grants": { default: () => React.createElement("p", null, "grant controls") },
    }).default;
    const render = async () => renderToStaticMarkup(await page({ params: Promise.resolve({ id: "life" }) }));
    assert.match(await render(), /true:false:false:creator/);
    user = { id: "viewer", preferredLanguage: "en" };
    assert.match(await render(), /false:false:false:creator/);
    assert.doesNotMatch(renderToStaticMarkup(await page({ params: Promise.resolve({ id: "detached" }) })), /Private detached note/);
    user = { id: "other", preferredLanguage: "en" };
    await assert.rejects(render, /not found/);
    const photos = load("lib/moments-for-us.ts", { "server-only": {}, "@/lib/db": dbModule });
    assert.equal(await photos.getHonoredLifePhoto("viewer", "life"), "data:image/png;base64,iVBORw0KGgo=");
    assert.equal(await photos.getHonoredLifePhoto("other", "life"), null);

    user = { id: "creator", preferredLanguage: "en" };
    assert.ok((await grants.revokeHonoredLifeRights({}, form({ lifeId: "life", grantId: viewerGrant.id, confirm: "on" }))).success);
    user = { id: "viewer", preferredLanguage: "en" };
    await assert.rejects(render, /not found/);
    user = { id: "creator", preferredLanguage: "en" };
    assert.ok((await grant("viewer")).success);

    const request = (await db.query("SELECT request_account_deletion('creator', 'session', 'hash') AS id")).rows[0].id;
    await db.query("UPDATE account_deletion_requests SET billing_closed_at = clock_timestamp() WHERE id = $1", [request]);
    assert.equal((await db.query("SELECT finalize_account_deletion($1) AS done", [request])).rows[0].done, true);
    assert.deepEqual((await db.query("SELECT contributor_user_id, contributor_display_name_snapshot, family_placeholder_id FROM honored_lives WHERE id = 'life'")).rows[0],
      { contributor_user_id: null, contributor_display_name_snapshot: "creator", family_placeholder_id: null });
    assert.equal((await db.query("SELECT count(*)::int AS n FROM honored_life_grants WHERE grantor_user_id IS NULL")).rows[0].n, 6);
    assert.deepEqual((await db.query("SELECT DISTINCT grantor_account_id FROM honored_life_grants")).rows,
      [{ grantor_account_id: "creator" }]);
    user = { id: "editor", preferredLanguage: "en" };
    assert.match(await render(), /true:false:false:creator/);
    assert.ok((await edit({ story: "After deletion" })).success);
    assert.ok((await grant("other")).error);
    user = { id: "viewer", preferredLanguage: "en" };
    assert.match(await render(), /false:false:false:creator/);
    assert.equal(await photos.getHonoredLifePhoto("viewer", "life"), "data:image/png;base64,iVBORw0KGgo=");
    assert.ok((await edit()).error);
    user = { id: "other", preferredLanguage: "en" };
    await assert.rejects(render, /not found/);
  } finally {
    await db.close();
  }
});

test("revoked grants retain their audit without preserving solely owned memorials", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db/schema.sql"));
    await db.exec(`
      INSERT INTO users (id, username, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['creator', 'recipient']) id;
      INSERT INTO honored_lives (id, contributor_user_id, name, relationship)
      VALUES ('life', 'creator', 'Person', 'Family');
      SELECT grant_honored_life_access('life', 'creator', 'recipient', 'view');
    `);
    const grantId = (await db.query("SELECT id FROM honored_life_grants")).rows[0].id;
    assert.equal((await db.query("SELECT revoke_honored_life_access($1, 'creator', 'life') AS revoked", [grantId])).rows[0].revoked, true);
    const request = (await db.query("SELECT request_admin_account_deletion('creator') AS id")).rows[0].id;
    await db.query("UPDATE account_deletion_requests SET billing_closed_at = clock_timestamp() WHERE id = $1", [request]);
    await db.query("SELECT finalize_account_deletion($1)", [request]);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM honored_lives WHERE id = 'life'")).rows[0].n, 0);
    assert.deepEqual((await db.query("SELECT honored_life_id, live_honored_life_id, grantor_user_id, status FROM honored_life_grants")).rows,
      [{ honored_life_id: "life", live_honored_life_id: null, grantor_user_id: null, status: "revoked" }]);
  } finally {
    await db.close();
  }
});

test("recipient deletion ends access without deleting the contributor's memorial", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db/schema.sql"));
    await db.exec(`
      INSERT INTO users (id, username, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['creator', 'recipient']) id;
      INSERT INTO honored_lives (id, contributor_user_id, name, relationship) VALUES ('life', 'creator', 'Person', 'Family');
      SELECT grant_honored_life_access('life', 'creator', 'recipient', 'edit_content');
    `);
    const request = (await db.query("SELECT request_admin_account_deletion('recipient') AS id")).rows[0].id;
    await db.query("UPDATE account_deletion_requests SET billing_closed_at = clock_timestamp() WHERE id = $1", [request]);
    await db.query("SELECT finalize_account_deletion($1)", [request]);
    assert.deepEqual((await db.query("SELECT contributor_user_id FROM honored_lives WHERE id = 'life'")).rows[0],
      { contributor_user_id: "creator" });
    assert.deepEqual((await db.query("SELECT recipient_account_id, recipient_user_id, status FROM honored_life_grants")).rows[0],
      { recipient_account_id: "recipient", recipient_user_id: null, status: "revoked" });
  } finally {
    await db.close();
  }
});

test("a granted memorial detaches safely from another person's tree", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db/schema.sql"));
    await db.exec(`
      INSERT INTO users (id, username, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['creator', 'owner', 'recipient']) id;
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'owner', 'Tree', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('tree', 'owner', 'owner', '2026'), ('tree', 'creator', 'admin', '2026');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('person', 'tree', 'owner', 'Person', 'Family', '2026', '2026'),
        ('living', 'tree', 'owner', 'Living', 'Family', '2026', '2026');
      INSERT INTO honored_lives (id, family_placeholder_id, contributor_user_id, name, relationship)
      VALUES ('life', 'person', 'creator', 'Person', 'Family');
      INSERT INTO moments (id, user_id, kind, title, created_at, updated_at)
      VALUES ('capsule', 'owner', 'cannot-open-until', 'Test', '2026', '2026');
      SELECT grant_honored_life_access('life', 'creator', 'recipient', 'view');
    `);
    const request = (await db.query("SELECT request_admin_account_deletion('creator') AS id")).rows[0].id;
    await db.query("UPDATE account_deletion_requests SET billing_closed_at = clock_timestamp() WHERE id = $1", [request]);
    await db.query("SELECT finalize_account_deletion($1)", [request]);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM family_placeholders WHERE id = 'person' AND legacy_tree_id = 'tree'")).rows[0].n, 1);
    assert.deepEqual((await db.query("SELECT family_placeholder_id, contributor_display_name_snapshot FROM honored_lives WHERE id = 'life'")).rows[0],
      { family_placeholder_id: null, contributor_display_name_snapshot: "creator" });
    assert.equal((await db.query("SELECT count(*)::int AS n FROM honored_life_grants WHERE recipient_user_id = 'recipient' AND status = 'active'")).rows[0].n, 1);
    const moments = momentActions(db, "owner");
    assert.deepEqual(Array.from((await moments.getTimeCapsuleRecipients()).placeholders, (row) => row.id), ["living"]);
    await assert.rejects(db.query(
      "SELECT activate_recipient_time_capsule('owner', 'capsule', 'placeholder', 'person', '2099-01-01', 'UTC', '12:00', NULL)",
    ), /Recipient is unavailable/);
    await db.query("SELECT activate_recipient_time_capsule('owner', 'capsule', 'placeholder', 'living', '2099-01-01', 'UTC', '12:00', NULL)");
  } finally {
    await db.close();
  }
});

test("deletion preserves another person's tree entry created by the grantor", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db/schema.sql"));
    await db.exec(`
      INSERT INTO users (id, username, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['creator', 'owner', 'recipient']) id;
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at) VALUES ('tree', 'owner', 'Tree', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('tree', 'owner', 'owner', '2026'), ('tree', 'creator', 'admin', '2026');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('person', 'tree', 'creator', 'Person', 'Family', '2026', '2026');
      INSERT INTO honored_lives (id, family_placeholder_id, contributor_user_id, name, relationship)
      VALUES ('life', 'person', 'creator', 'Person', 'Family');
      SELECT grant_honored_life_access('life', 'creator', 'recipient', 'view');
    `);
    const request = (await db.query("SELECT request_admin_account_deletion('creator') AS id")).rows[0].id;
    await db.query("UPDATE account_deletion_requests SET billing_closed_at = clock_timestamp() WHERE id = $1", [request]);
    assert.equal((await db.query("SELECT finalize_account_deletion($1) AS done", [request])).rows[0].done, true);
    assert.deepEqual((await db.query("SELECT legacy_tree_id, created_by_user_id, detached_honored_life FROM family_placeholders WHERE id = 'person'")).rows[0],
      { legacy_tree_id: "tree", created_by_user_id: null, detached_honored_life: true });
    assert.deepEqual((await db.query("SELECT family_placeholder_id, contributor_display_name_snapshot FROM honored_lives WHERE id = 'life'")).rows[0],
      { family_placeholder_id: null, contributor_display_name_snapshot: "creator" });
    assert.equal((await db.query("SELECT count(*)::int AS n FROM honored_life_grants WHERE recipient_user_id = 'recipient' AND status = 'active'")).rows[0].n, 1);
    const moments = momentActions(db, "owner");
    assert.equal((await moments.getFamilyPlaceholders())[0].id, "person");
    assert.equal((await moments.getTimeCapsuleRecipients()).placeholders.length, 0);
  } finally {
    await db.close();
  }
});

test("a grant does not transfer ownership of a shared tree on creator deletion", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db/schema.sql"));
    await db.exec(`
      INSERT INTO users (id, username, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['creator', 'member', 'recipient']) id;
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at) VALUES ('tree', 'creator', 'Tree', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('tree', 'creator', 'owner', '2026'), ('tree', 'member', 'member', '2026');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('person', 'tree', 'creator', 'Person', 'Family', '2026', '2026');
      INSERT INTO honored_lives (id, family_placeholder_id, contributor_user_id, name, relationship)
      VALUES ('life', 'person', 'creator', 'Person', 'Family');
      SELECT grant_honored_life_access('life', 'creator', 'recipient', 'view');
    `);
    await assert.rejects(db.query("SELECT request_admin_account_deletion('creator')"), /Transfer ownership/);
    assert.equal((await db.query("SELECT owner_user_id FROM legacy_trees WHERE id = 'tree'")).rows[0].owner_user_id, "creator");
    assert.equal((await db.query("SELECT status FROM honored_life_grants WHERE honored_life_id = 'life'")).rows[0].status, "active");
  } finally {
    await db.close();
  }
});
