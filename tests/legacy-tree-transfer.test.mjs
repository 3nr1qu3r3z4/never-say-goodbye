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
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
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

test("transfer controls expose consent only to the owner and selected recipient", () => {
  const locale = load("lib/locales/tree-transfer.ts", {});
  const component = load("app/legacy-tree/tree-transfer.tsx", {
    react: React, "react/jsx-runtime": jsxRuntime, "@/lib/locales/tree-transfer": locale,
    "@/app/actions/tree-transfer": { proposeTreeTransfer() {}, acceptTreeTransfer() {}, cancelTreeTransfer() {} },
  }).default;
  const members = [{ id: "owner", displayName: "Owner" }, { id: "recipient", displayName: "Recipient" }];
  const transfer = { id: "offer", ownerId: "owner", ownerName: "Owner", recipientId: "recipient", recipientName: "Recipient" };
  const render = (userId, offer) => renderToStaticMarkup(React.createElement(component, {
    treeId: "tree", userId, ownerId: "owner", members, transfer: offer, language: "en",
  }));
  const owner = render("owner");
  assert.match(owner, /I authorize this member/);
  assert.match(owner, /<input type="checkbox" required="" name="confirm"/);
  assert.match(owner, /value="recipient"/);
  assert.doesNotMatch(owner, /<option value="owner"/);
  const recipient = render("recipient", transfer);
  assert.match(recipient, /I accept ownership/);
  assert.match(recipient, /I want to cancel this request/);
  assert.equal((recipient.match(/<input type="checkbox" required="" name="confirm"/g) ?? []).length, 2);
  assert.doesNotMatch(render("owner", transfer), /Accept ownership/);
  assert.equal(render("other", transfer), "");
});

test("transfer actions require consent and enforce participant authorization", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    for (const file of fs.readdirSync(path.join(root, "db", "migrations")).filter((name) => /^\d+_.+\.sql$/.test(name)).sort()) {
      await db.exec(read(path.join("db", "migrations", file)));
    }
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['owner', 'recipient', 'other']) id;
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at) VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES
        ('tree', 'owner', 'owner', '2026'), ('tree', 'recipient', 'member', '2026');
    `);
    let user = { id: "owner", preferredLanguage: "en" };
    const refreshed = [];
    const sql = (strings, ...values) => db.query(
      strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, ""), values,
    ).then((result) => result.rows);
    const actions = load("app/actions/tree-transfer.ts", {
      "next/cache": { revalidatePath: (value) => refreshed.push(value) },
      "@/lib/auth": { getCurrentUser: async () => user }, "@/lib/db": { getSql: () => sql },
      "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/locales/tree-transfer": load("lib/locales/tree-transfer.ts", {}),
    });
    const offer = (confirm) => form({ treeId: "tree", recipientId: "recipient", ...(confirm ? { confirm } : {}) });
    const respond = (id, confirm) => form({ transferId: id, ...(confirm ? { confirm } : {}) });
    await assert.rejects(db.query("DELETE FROM legacy_trees WHERE id = 'tree'"), /Transfer ownership/);
    assert.ok((await actions.proposeTreeTransfer({}, offer())).error);
    user = { id: "other", preferredLanguage: "en" };
    assert.ok((await actions.proposeTreeTransfer({}, offer("on"))).error);
    user = { id: "owner", preferredLanguage: "en" };
    assert.ok((await actions.proposeTreeTransfer({}, form({ treeId: "tree", recipientId: "other", confirm: "on" }))).error);
    assert.ok((await actions.proposeTreeTransfer({}, offer("on"))).success);
    await assert.rejects(db.query("DELETE FROM legacy_trees WHERE id = 'tree'"), /Transfer ownership/);
    let id = (await db.query("SELECT id FROM legacy_tree_ownership_transfers WHERE status = 'pending'")).rows[0].id;
    assert.ok(refreshed.includes("/legacy-tree"));
    assert.ok((await actions.cancelTreeTransfer({}, respond(id))).error);
    user = { id: "other", preferredLanguage: "en" };
    assert.ok((await actions.cancelTreeTransfer({}, respond(id, "on"))).error);
    assert.ok((await actions.acceptTreeTransfer({}, respond(id, "on"))).error);
    user = { id: "recipient", preferredLanguage: "en" };
    assert.ok((await actions.cancelTreeTransfer({}, respond(id, "on"))).success);
    assert.ok((await actions.acceptTreeTransfer({}, respond(id, "on"))).error);
    user = { id: "owner", preferredLanguage: "en" };
    assert.ok((await actions.proposeTreeTransfer({}, offer("on"))).success);
    id = (await db.query("SELECT id FROM legacy_tree_ownership_transfers WHERE status = 'pending'")).rows[0].id;
    assert.ok((await actions.acceptTreeTransfer({}, respond(id, "on"))).error);
    user = { id: "recipient", preferredLanguage: "en" };
    assert.ok((await actions.acceptTreeTransfer({}, respond(id))).error);
    assert.equal((await db.query("SELECT owner_user_id FROM legacy_trees WHERE id = 'tree'")).rows[0].owner_user_id, "owner");
    assert.ok((await actions.acceptTreeTransfer({}, respond(id, "on"))).success);
    assert.deepEqual((await db.query("SELECT owner_user_id, positioning_anchor_user_id FROM legacy_trees WHERE id = 'tree'")).rows[0],
      { owner_user_id: "recipient", positioning_anchor_user_id: "owner" });
    assert.ok((await actions.acceptTreeTransfer({}, respond(id, "on"))).error);
    user = null;
    assert.ok((await actions.proposeTreeTransfer({}, offer("on"))).error);
  } finally {
    await db.close();
  }
});
