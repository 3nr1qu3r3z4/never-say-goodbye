import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function load(file, dependencies) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, {
    exports,
    require(name) {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

test("matching is limited to accepted connections and the creator's own attached records", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE users (id TEXT PRIMARY KEY, first_name TEXT, middle_name TEXT, last_name TEXT, display_name TEXT, account_status TEXT);
      CREATE TABLE legacy_trees (id TEXT PRIMARY KEY, name TEXT);
      CREATE TABLE legacy_tree_members (tree_id TEXT, user_id TEXT);
      CREATE TABLE family_placeholders (id TEXT PRIMARY KEY, created_by_user_id TEXT, legacy_tree_id TEXT,
        name TEXT, anonymized_tree_member BOOLEAN DEFAULT FALSE, claimed_at TIMESTAMPTZ);
      CREATE TABLE connected_lives (id TEXT PRIMARY KEY, owner_user_id TEXT, connected_user_id TEXT, status TEXT);
      CREATE TABLE connected_lives_placeholder_decisions (
        actor_user_id TEXT, connection_id TEXT, decision TEXT, PRIMARY KEY (actor_user_id, connection_id)
      );
      INSERT INTO users VALUES
        ('creator','Creator',NULL,'Person','Creator','active'),
        ('john','John',NULL,'Doe','Nickname','active'),
        ('pending','Jane',NULL,'Doe','Jane Doe','active'),
        ('other','Other',NULL,'Person','Other','active');
      INSERT INTO legacy_trees VALUES ('tree','Our Tree'), ('private-tree','Other Tree');
      INSERT INTO legacy_tree_members VALUES ('tree','creator'), ('private-tree','other');
      INSERT INTO family_placeholders (id,created_by_user_id,legacy_tree_id,name) VALUES
        ('one','creator','tree','John Doe'), ('two','creator','tree','  JOHN   DOE '),
        ('other-person','other','private-tree','John Doe'), ('pending-person','creator','tree','Jane Doe');
      INSERT INTO connected_lives VALUES
        ('accepted','creator','john','accepted'), ('waiting','creator','pending','pending');
    `);
    const sql = (strings, ...values) => db.query(strings.reduce(
      (query, part, index) => query + part + (index < values.length ? `$${index + 1}` : ""), "",
    ), values).then((result) => result.rows);
    const dbModule = { getSql: () => sql };
    const find = load("lib/connected-lives-placeholder-matches.ts", { "server-only": {}, "@/lib/db": dbModule }).findConnectedLivesPlaceholderMatches;
    assert.equal((await find("creator")).length, 0);
    await db.exec("UPDATE users SET display_name = 'John Doe' WHERE id = 'john'");
    const matches = await find("creator");
    assert.equal(matches.length, 1);
    assert.equal(matches[0].connectionId, "accepted");
    assert.deepEqual(Array.from(matches[0].placeholders, (person) => person.id).sort(), ["one", "two"]);
    assert.equal((await find("other")).length, 0);
    await db.exec("UPDATE connected_lives SET status = 'accepted' WHERE id = 'waiting'");
    assert.deepEqual(Array.from(await find("creator"), (match) => match.connectionId).sort(), ["accepted", "waiting"]);

    let actor = { id: "other", preferredLanguage: "en" };
    const { keepConnectedLivesPlaceholder } = load("app/actions/connected-lives-placeholder.ts", {
      "next/cache": { revalidatePath() {} }, "@/lib/auth": { requireUser: async () => actor }, "@/lib/db": dbModule,
    });
    const form = new FormData();
    form.set("connectionId", "accepted");
    assert.ok((await keepConnectedLivesPlaceholder({}, form)).error);
    actor = { id: "creator", preferredLanguage: "en" };
    assert.equal((await keepConnectedLivesPlaceholder({}, form)).success, true);
    assert.deepEqual(Array.from(await find("creator"), (match) => match.connectionId), ["waiting"]);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM family_placeholders WHERE legacy_tree_id = 'tree'")).rows[0].n, 3);
    assert.equal((await db.query("SELECT status FROM connected_lives WHERE id = 'accepted'")).rows[0].status, "accepted");
  } finally {
    await db.close();
  }
});

test("multiple matches require a selection and confirmation before replacement", () => {
  const state = [];
  let index = 0;
  const actions = { keepConnectedLivesPlaceholder() {}, replaceConnectedLivesPlaceholder() {} };
  const Component = load("app/connected-lives/placeholder-matches.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: {
      useActionState: () => [{}, () => {}, false],
      useState(initial) {
        const key = index++;
        if (!(key in state)) state[key] = initial;
        return [state[key], (value) => { state[key] = value; }];
      },
    },
    "@/app/actions/connected-lives-placeholder": actions,
  }).default;
  const match = {
    connectionId: "connection", memberName: "John Doe",
    placeholders: [{ id: "one", name: "John Doe", treeName: "Tree A" }, { id: "two", name: "John Doe", treeName: "Tree B" }],
  };
  const Wrapper = Component({ matches: [match], language: "en" });
  let child = React.Children.toArray(Wrapper.props.children)[0];
  const render = () => { index = 0; return child.type(child.props); };
  const nodes = (node) => !React.isValidElement(node) ? [] : [node, ...React.Children.toArray(node.props.children).flatMap(nodes)];
  const text = (node) => typeof node === "string" || typeof node === "number" ? String(node) :
    !React.isValidElement(node) ? "" : React.Children.toArray(node.props.children).map(text).join("");
  const button = (label) => {
    const result = nodes(render()).find((node) => node.type === "button" && text(node).includes(label));
    assert.ok(result, `Missing ${label}`);
    return result;
  };
  assert.ok(button("Keep Both"));
  button("Replace Placeholder").props.onClick();
  assert.equal(button("Continue").props.disabled, true);
  const radios = nodes(render()).filter((node) => node.type === "input" && node.props.type === "radio");
  assert.equal(radios.length, 2);
  radios[1].props.onChange();
  button("Continue").props.onClick();
  assert.match(text(render()), /Tree B will be replaced by John Doe/);
  assert.equal(nodes(render()).find((node) => node.type === "input" && node.props.name === "placeholderId").props.value, "two");
  assert.ok(button("Confirm Replacement"));
  state.length = 0;
  child = React.Children.toArray(Component({ matches: [{ ...match, placeholders: [match.placeholders[0]] }], language: "en" }).props.children)[0];
  button("Replace Placeholder").props.onClick();
  assert.ok(button("Confirm Replacement"));
  assert.equal(nodes(render()).filter((node) => node.type === "input" && node.props.type === "radio").length, 0);
});

test("replacement passes the authenticated session and reports safety blockers", async () => {
  let status = "member_not_in_tree";
  let sessionHash = "session-hash";
  let values;
  const { replaceConnectedLivesPlaceholder } = load("app/actions/connected-lives-placeholder.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/auth": { requireUser: async () => ({ id: "creator", preferredLanguage: "en" }), getCurrentSessionHash: async () => sessionHash },
    "@/lib/db": { getSql: () => async (_strings, ...params) => {
      values = params;
      return [{ status }];
    } },
  });
  const form = new FormData();
  form.set("connectionId", "connection");
  form.set("placeholderId", "placeholder");
  assert.match((await replaceConnectedLivesPlaceholder({}, form)).error, /privacy.*No changes were made/);
  assert.deepEqual(values, ["creator", "session-hash", "connection", "placeholder"]);
  status = "content_visibility_conflict";
  assert.match((await replaceConnectedLivesPlaceholder({}, form)).error, /content or permissions.*No changes were made/);
  status = "replaced";
  assert.equal((await replaceConnectedLivesPlaceholder({}, form)).success, true);
  sessionHash = null;
  values = null;
  assert.ok((await replaceConnectedLivesPlaceholder({}, form)).error);
  assert.equal(values, null);
});
