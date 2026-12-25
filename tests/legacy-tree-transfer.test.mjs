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

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const packagePath = process.env.ENTITLEMENTS_TEST_PGLITE;
if (!packagePath) throw new Error("ENTITLEMENTS_TEST_PGLITE must point to a local PGlite installation.");
const { PGlite } = createRequire(import.meta.url)(packagePath);
const read = (file) => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");

function load(file, dependencies) {
  const code = ts.transpileModule(read(file), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require(name) {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  return exports;
}

function form(values) {
  const result = new FormData();
  for (const [key, value] of Object.entries(values)) result.set(key, value);
  return result;
}

test("owner and recipient controls require their explicit confirmations", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db/schema.sql"));
    await db.exec(`
      INSERT INTO users (id, username, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['owner', 'recipient', 'other']) id;
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at) VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES
        ('tree', 'owner', 'owner', '2026'), ('tree', 'recipient', 'member', '2026');
    `);
    let user = { id: "owner", preferredLanguage: "en" };
    const sql = (strings, ...values) => db.query(
      strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, ""), values,
    ).then((result) => result.rows);
    const locale = load("lib/locales/tree-transfer.ts", {});
    const actions = load("app/actions/tree-transfer.ts", {
      "next/cache": { revalidatePath() {} }, "@/lib/auth": { getCurrentUser: async () => user },
      "@/lib/db": { getSql: () => sql }, "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/locales/tree-transfer": locale,
    });
    const component = load("app/legacy-tree/tree-transfer.tsx", {
      react: React, "react/jsx-runtime": jsxRuntime, "@/app/actions/tree-transfer": actions,
      "@/lib/locales/tree-transfer": locale,
    }).default;
    const members = [{ id: "owner", displayName: "Owner" }, { id: "recipient", displayName: "Recipient" }];
    const ownerHtml = renderToStaticMarkup(React.createElement(component, {
      treeId: "tree", userId: "owner", ownerId: "owner", members, language: "en",
    }));
    assert.match(ownerHtml, /I authorize this member/);
    assert.match(ownerHtml, /<input type="checkbox" required="" name="confirm"/);
    assert.ok((await actions.proposeTreeTransfer({}, form({ treeId: "tree", recipientId: "recipient" }))).error);
    user = { id: "other", preferredLanguage: "en" };
    assert.ok((await actions.proposeTreeTransfer({}, form({ treeId: "tree", recipientId: "recipient", confirm: "on" }))).error);
    user = { id: "owner", preferredLanguage: "en" };
    assert.ok((await actions.proposeTreeTransfer({}, form({ treeId: "tree", recipientId: "recipient", confirm: "on" }))).success);
    const id = (await db.query("SELECT id FROM legacy_tree_ownership_transfers")).rows[0].id;
    const transfer = { id, ownerId: "owner", ownerName: "Owner", recipientId: "recipient", recipientName: "Recipient" };
    const incoming = renderToStaticMarkup(React.createElement(component, {
      treeId: "tree", userId: "recipient", ownerId: "owner", members, transfer, language: "en",
    }));
    assert.match(incoming, /I accept ownership/);
    assert.match(incoming, /Accept ownership/);
    assert.equal(renderToStaticMarkup(React.createElement(component, {
      treeId: "tree", userId: "other", ownerId: "owner", members, transfer, language: "en",
    })), "");
    user = { id: "recipient", preferredLanguage: "en" };
    assert.ok((await actions.acceptTreeTransfer({}, form({ transferId: id }))).error);
    user = { id: "other", preferredLanguage: "en" };
    assert.ok((await actions.acceptTreeTransfer({}, form({ transferId: id, confirm: "on" }))).error);
    user = { id: "recipient", preferredLanguage: "en" };
    assert.ok((await actions.acceptTreeTransfer({}, form({ transferId: id, confirm: "on" }))).success);
  } finally {
    await db.close();
  }
});

for (const mode of ["bootstrap", "upgrade"]) test(`explicit accepted ownership survives account deletion after ${mode}`, async () => {
  const db = new PGlite();
  try {
    const schema = read("db/schema.sql");
    const migration = read("db/migrations/086_family_tree_ownership_transfers.sql");
    const marker = "\nBEGIN;\n\nALTER TABLE legacy_trees ADD COLUMN IF NOT EXISTS positioning_anchor_user_id";
    const split = schema.lastIndexOf(marker);
    assert.notEqual(split, -1);
    assert.ok(schema.slice(split).trimStart().startsWith(migration.trim()));
    await db.exec(mode === "bootstrap" ? schema : schema.slice(0, split));
    if (mode === "upgrade") {
      await db.exec(migration);
      await db.exec(migration);
    }
    await db.exec(`
      INSERT INTO users (id, username, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'legacy-forever', '2026', '2026'
      FROM unnest(ARRAY['owner', 'recipient', 'other', 'outsider']) id;
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at) VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES
        ('tree', 'owner', 'owner', '2026'), ('tree', 'recipient', 'member', '2026'), ('tree', 'other', 'member', '2026');
      UPDATE legacy_tree_members SET line_partner_type = 'member', line_partner_id = 'owner'
        WHERE tree_id = 'tree' AND user_id = 'other';
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('granted-person', 'tree', 'owner', 'Granted', 'Family', '2026', '2026'),
        ('sole-person', 'tree', 'owner', 'Sole', 'Family', '2026', '2026'),
        ('other-person', 'tree', 'owner', 'Other', 'Family', '2026', '2026');
      INSERT INTO honored_lives (id, family_placeholder_id, contributor_user_id, name, relationship)
      VALUES ('granted', 'granted-person', 'owner', 'Granted', 'Family'),
        ('sole', 'sole-person', 'owner', 'Sole', 'Family'),
        ('other-life', 'other-person', 'other', 'Other', 'Family');
      INSERT INTO future_moment_makers (id, owner_user_id, legacy_tree_id, name, relationship, status, created_at, updated_at)
      VALUES ('future', 'owner', 'tree', 'Future member', 'Child', 'claimed', '2026', '2026');
      INSERT INTO cannot_open_until_recipient_bindings (recipient_kind, recipient_id, user_id)
      VALUES ('future', 'future', 'other');
      SELECT grant_honored_life_access('granted', 'owner', 'recipient', 'view');
    `);
    await assert.rejects(db.query("SELECT request_admin_account_deletion('owner')"), /Transfer ownership/);
    assert.equal((await db.query("SELECT propose_legacy_tree_transfer('tree','other','recipient') AS id")).rows[0].id, null);
    assert.equal((await db.query("SELECT propose_legacy_tree_transfer('tree','owner','outsider') AS id")).rows[0].id, null);
    const id = (await db.query("SELECT propose_legacy_tree_transfer('tree','owner','recipient') AS id")).rows[0].id;
    assert.ok(id);
    assert.equal((await db.query("SELECT propose_legacy_tree_transfer('tree','owner','other') AS id")).rows[0].id, null);
    assert.equal((await db.query("SELECT accept_legacy_tree_transfer($1,'other') AS ok", [id])).rows[0].ok, false);
    await assert.rejects(db.query("SELECT request_admin_account_deletion('owner')"), /Transfer ownership/);
    assert.equal((await db.query("SELECT accept_legacy_tree_transfer($1,'recipient') AS ok", [id])).rows[0].ok, true);
    assert.equal((await db.query("SELECT accept_legacy_tree_transfer($1,'recipient') AS ok", [id])).rows[0].ok, false);
    assert.deepEqual((await db.query("SELECT owner_user_id, positioning_anchor_user_id FROM legacy_trees WHERE id = 'tree'")).rows[0],
      { owner_user_id: "recipient", positioning_anchor_user_id: "owner" });
    assert.deepEqual((await db.query("SELECT user_id, role FROM legacy_tree_members WHERE user_id IN ('owner','recipient') ORDER BY user_id")).rows,
      [{ user_id: "owner", role: "member" }, { user_id: "recipient", role: "owner" }]);
    const request = (await db.query("SELECT request_admin_account_deletion('owner') AS id")).rows[0].id;
    await db.query("UPDATE account_deletion_requests SET billing_closed_at = clock_timestamp() WHERE id = $1", [request]);
    assert.equal((await db.query("SELECT finalize_account_deletion($1) AS ok", [request])).rows[0].ok, true);
    const retainedTree = (await db.query("SELECT owner_user_id, positioning_anchor_user_id, positioning_anchor_placeholder_id FROM legacy_trees WHERE id = 'tree'")).rows[0];
    assert.equal(retainedTree.owner_user_id, "recipient");
    assert.equal(retainedTree.positioning_anchor_user_id, null);
    assert.ok(retainedTree.positioning_anchor_placeholder_id);
    assert.deepEqual((await db.query("SELECT name, created_by_user_id, anonymized_tree_member FROM family_placeholders WHERE id = $1", [retainedTree.positioning_anchor_placeholder_id])).rows[0],
      { name: "Former family member", created_by_user_id: null, anonymized_tree_member: true });
    assert.deepEqual((await db.query("SELECT line_partner_type, line_partner_id FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'other'")).rows[0],
      { line_partner_type: "placeholder", line_partner_id: retainedTree.positioning_anchor_placeholder_id });
    await assert.rejects(db.query("DELETE FROM family_placeholders WHERE id = $1", [retainedTree.positioning_anchor_placeholder_id]), /positioning reference/);
    await db.exec("INSERT INTO moments (id, user_id, kind, title, created_at, updated_at) VALUES ('capsule', 'recipient', 'cannot-open-until', 'Test', '2026', '2026')");
    await assert.rejects(db.query(
      "SELECT activate_recipient_time_capsule('recipient', 'capsule', 'placeholder', $1, '2099-01-01', 'UTC', '12:00', NULL)",
      [retainedTree.positioning_anchor_placeholder_id],
    ), /Recipient is unavailable/);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM family_placeholders WHERE id IN ('granted-person','sole-person','other-person') AND created_by_user_id IS NULL")).rows[0].n, 3);
    assert.deepEqual((await db.query("SELECT id, contributor_user_id, contributor_display_name_snapshot, family_placeholder_id FROM honored_lives ORDER BY id")).rows,
      [{ id: "granted", contributor_user_id: null, contributor_display_name_snapshot: "owner", family_placeholder_id: null },
        { id: "other-life", contributor_user_id: "other", contributor_display_name_snapshot: null, family_placeholder_id: "other-person" }]);
    assert.equal((await db.query("SELECT status FROM honored_life_grants WHERE honored_life_id = 'granted'")).rows[0].status, "active");
    assert.deepEqual((await db.query("SELECT owner_user_id, legacy_tree_id, status FROM future_moment_makers WHERE id = 'future'")).rows[0],
      { owner_user_id: null, legacy_tree_id: "tree", status: "claimed" });
    assert.equal((await db.query("SELECT user_id FROM cannot_open_until_recipient_bindings WHERE recipient_kind = 'future' AND recipient_id = 'future'")).rows[0].user_id, "other");
    const transfer = (await db.query("SELECT tree_id, original_owner_account_id, new_owner_account_id, original_owner_user_id, new_owner_user_id, authorization_method, authorized_at IS NOT NULL AS authorized, accepted_at IS NOT NULL AS accepted, status FROM legacy_tree_ownership_transfers WHERE id = $1", [id])).rows[0];
    assert.deepEqual(transfer, { tree_id: "tree", original_owner_account_id: "owner", new_owner_account_id: "recipient",
      original_owner_user_id: null, new_owner_user_id: "recipient", authorization_method: "authenticated_confirmation",
      authorized: true, accepted: true, status: "accepted" });
    assert.equal((await db.query("SELECT membership FROM users WHERE id = 'recipient'")).rows[0].membership, "legacy-forever");
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'other'");
    const finalRequest = (await db.query("SELECT request_admin_account_deletion('recipient') AS id")).rows[0].id;
    await db.query("UPDATE account_deletion_requests SET billing_closed_at = clock_timestamp() WHERE id = $1", [finalRequest]);
    await db.query("SELECT finalize_account_deletion($1)", [finalRequest]);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM legacy_trees WHERE id = 'tree'")).rows[0].n, 0);
    assert.equal((await db.query("SELECT user_id FROM cannot_open_until_recipient_bindings WHERE recipient_kind = 'future' AND recipient_id = 'future'")).rows[0].user_id, "other");
  } finally {
    await db.close();
  }
});

test("pending transfers can be cancelled and unshared trees can be deleted", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("db/schema.sql"));
    await db.exec(`
      INSERT INTO users (id, username, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['owner', 'recipient', 'other']) id;
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('shared', 'owner', 'Shared', '2026', '2026'), ('sole', 'other', 'Sole', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('shared', 'owner', 'owner', '2026'), ('shared', 'recipient', 'member', '2026'), ('sole', 'other', 'owner', '2026');
    `);
    const id = (await db.query("SELECT propose_legacy_tree_transfer('shared','owner','recipient') AS id")).rows[0].id;
    assert.equal((await db.query("SELECT cancel_legacy_tree_transfer($1,'other') AS ok", [id])).rows[0].ok, false);
    assert.equal((await db.query("SELECT cancel_legacy_tree_transfer($1,'recipient') AS ok", [id])).rows[0].ok, true);
    assert.equal((await db.query("SELECT accept_legacy_tree_transfer($1,'recipient') AS ok", [id])).rows[0].ok, false);
    const request = (await db.query("SELECT request_admin_account_deletion('other') AS id")).rows[0].id;
    await db.query("UPDATE account_deletion_requests SET billing_closed_at = clock_timestamp() WHERE id = $1", [request]);
    await db.query("SELECT finalize_account_deletion($1)", [request]);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM legacy_trees WHERE id = 'sole'")).rows[0].n, 0);
    assert.equal((await db.query("SELECT owner_user_id FROM legacy_trees WHERE id = 'shared'")).rows[0].owner_user_id, "owner");
  } finally {
    await db.close();
  }
});
