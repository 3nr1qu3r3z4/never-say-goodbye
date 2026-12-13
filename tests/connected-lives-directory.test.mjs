import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies = {}, globals = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports, Date, ...globals,
    require: (name) => {
      if (name === "@/lib/locales/connected-lives-links") return loadModule("lib/locales/connected-lives-links.ts");
      if (name === "@/lib/locales/connected-lives-invitation") return loadModule("lib/locales/connected-lives-invitation.ts");
      if (name === "./invitation-manager") return dependencies[name] ?? { default: () => null };
      if (name === "@/lib/request-language") return dependencies[name] ?? { getRequestLanguage: async () => "en" };
      if (name === "@/app/family-feed" && !(name in dependencies)) return {
        default: () => React.createElement("button", null, "Family Feed™"),
        FamilyFeedLink: ({ treeId, bulletinId, className, label }) => React.createElement("a", {
          href: `/family-calendar?tree=${encodeURIComponent(treeId)}#bulletin-${encodeURIComponent(bulletinId)}`, className,
        }, label),
      };
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const relationships = loadModule("lib/connected-lives.ts");
const directory = loadModule("lib/connected-lives-directory.ts", {
  "@/lib/connected-lives": relationships,
});

test("relationship editor requires confirmation before removing a connection", () => {
  const editor = loadModule("app/connected-lives/relationship-editor.tsx", {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "@/app/actions/connected-lives": {
      updateConnectedLivesRelationship: async () => ({}),
      removeConnectedLife: async () => ({}),
    },
    "./relationship-options": { default: () => null },
  }).default;
  const html = renderToStaticMarkup(React.createElement(editor, {
    connectionId: "connection", relationshipType: "family",
  }));
  assert.match(html, /Edit relationship[\s\S]*Remove Connection[\s\S]*<dialog/);
  assert.match(html, /Existing memories and accounts will remain preserved\. Only the Connected Lives™ relationship will be removed\./);
  assert.match(html, /<dialog[\s\S]*name="connectionId" value="connection"[\s\S]*Cancel[\s\S]*Remove Connection/);
});

test("Connected Lives request, relationship, and tag controls localize in Spanish", () => {
  const options = loadModule("app/connected-lives/relationship-options.tsx", {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "@/lib/connected-lives": relationships,
  }).default;
  const optionHtml = renderToStaticMarkup(React.createElement(options, { language: "es" }));
  assert.match(optionHtml, /¿Qué relación tienes con esta persona\?/);
  assert.match(optionHtml, /Madre o padre/);
  assert.match(optionHtml, /Ambas personas pueden editar esta relación/);

  const actions = {
    updateConnectedLivesRelationship: async () => ({}), removeConnectedLife: async () => ({}),
    respondToConnectedLivesRequest: async () => ({}), addConnectedLifeTag: async () => ({}),
    removeConnectedLifeTag: async () => ({}),
  };
  const response = loadModule("app/connected-lives/connection-response.tsx", {
    react: React, "react/jsx-runtime": jsxRuntime, "@/app/actions/connected-lives": actions,
    "next/error": { catchError: () => ({ children }) => children },
    "./relationship-options": { default: () => null },
  }).default;
  const responseHtml = renderToStaticMarkup(React.createElement(response, { requestId: "request", language: "es" }));
  assert.match(responseHtml, /Aceptar/);
  assert.match(responseHtml, /Rechazar/);

  const editor = loadModule("app/connected-lives/relationship-editor.tsx", {
    react: React, "react/jsx-runtime": jsxRuntime, "@/app/actions/connected-lives": actions,
    "./relationship-options": { default: () => null },
  }).default;
  const editorHtml = renderToStaticMarkup(React.createElement(editor, {
    connectionId: "connection", relationshipType: "family", language: "es",
  }));
  assert.match(editorHtml, /Editar relación/);
  assert.match(editorHtml, /¿Eliminar conexión\?/);
  assert.match(editorHtml, /Los recuerdos y las cuentas existentes se conservarán/);

  const tags = loadModule("app/connected-lives/shared-tags.tsx", {
    react: React, "react/jsx-runtime": jsxRuntime, "@/app/actions/connected-lives": actions,
  }).default;
  const tagsHtml = renderToStaticMarkup(React.createElement(tags, {
    connectionId: "connection", personId: "person", viewerId: "viewer", name: "Ana",
    personTags: [], ownTags: [], language: "es",
  }));
  assert.match(tagsHtml, /Administrar etiquetas compartidas/);
  assert.match(tagsHtml, /Etiquetas sobre Ana/);
  assert.match(tagsHtml, /Añadir etiqueta/);
});

test("relationship validation is group-wide, localized, and clears on selection", () => {
  for (const [language, message] of [
    ["en", "Choose how you know this person."],
    ["es", "Indica qué relación tienes con esta persona."],
  ]) {
    let invalid = false;
    const jsx = (type, props) => ({ type, props });
    const options = loadModule("app/connected-lives/relationship-options.tsx", {
      react: { useId: () => "error-id", useState: () => [invalid, (value) => { invalid = value; }] },
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "@/lib/connected-lives": relationships,
    }).default;
    let tree = options({ language });
    tree.props.onInvalid();
    tree = options({ language });
    const children = tree.props.children;
    assert.equal(children.find((child) => child?.props?.role === "alert").props.children, message);
    const radios = children[1].props.children.map((label) => label.props.children[0]);
    assert.ok(radios.every((radio) => radio.props.required && radio.props["aria-describedby"] === "error-id"));
    assert.ok(radios.every((radio) => !radio.props.onInvalid && !radio.props.onChange));
    tree.props.onChange();
    tree = options({ language });
    assert.equal(tree.props.children.some((child) => child?.props?.role === "alert"), false);
    assert.ok(tree.props.children[1].props.children.every((label) => !label.props.children[0].props["aria-describedby"]));
  }
});

test("removal dialog opens and cancels without submitting, and cannot close while pending", () => {
  const refs = [{ current: null }, { current: null }];
  let refIndex = 0, pending = false, calls = 0, opened = false, focused = false;
  refs[0].current = { showModal: () => { opened = true; }, close: () => { opened = false; } };
  refs[1].current = { focus: () => { focused = true; } };
  const jsx = (type, props) => ({ type, props });
  const editor = loadModule("app/connected-lives/relationship-editor.tsx", {
    react: {
      useActionState: (action) => [{}, action, action === remove && pending],
      useId: () => "id",
      useRef: () => refs[refIndex++],
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "@/app/actions/connected-lives": { updateConnectedLivesRelationship: () => {}, removeConnectedLife: remove },
    "./relationship-options": { default: () => null },
  }).default;
  function remove() { calls++; }
  const find = (node, predicate) => {
    if (!node || typeof node !== "object") return undefined;
    if (predicate(node)) return node;
    for (const child of [node.props?.children].flat(Infinity)) {
      const found = find(child, predicate);
      if (found) return found;
    }
  };
  const render = () => { refIndex = 0; return editor({ connectionId: "connection", relationshipType: "family" }); };
  let tree = render();
  find(tree, (node) => node.type === "button" && node.props.onClick && node.props.children === "Remove Connection").props.onClick();
  assert.equal(opened, true);
  find(tree, (node) => node.type === "button" && node.props.children === "Cancel").props.onClick();
  assert.equal(opened, false);
  assert.equal(calls, 0);
  const dialog = find(tree, (node) => node.type === "dialog");
  dialog.props.onClose();
  assert.equal(focused, true);
  pending = true;
  tree = render();
  let prevented = false;
  find(tree, (node) => node.type === "dialog").props.onCancel({ preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(find(tree, (node) => node.type === "button" && node.props.children === "Cancel").props.disabled, true);
});

test("directional relationships are reciprocal and legacy relationships are unchanged", () => {
  assert.equal(relationships.relationshipForViewer("parent", "bob", "alice"), "parent");
  assert.equal(relationships.relationshipForViewer("parent", "bob", "bob"), "child");
  assert.equal(relationships.relationshipForViewer("child", "alice", "alice"), "parent");
  assert.equal(relationships.relationshipForViewer("family", null, "alice"), "family");
});

for (const setup of ["migrations", "bootstrap schema"]) {
test(`removing a connection preserves delivered memories and rejects outsiders (${setup})`, {
  skip: process.env.CONNECTED_LIVES_TEST_PGLITE ? false : "Set CONNECTED_LIVES_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CONNECTED_LIVES_TEST_PGLITE);
  const db = new PGlite();
  try {
    if (setup === "bootstrap schema") {
      await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    } else {
      for (const file of fs.readdirSync(path.join(root, "db", "migrations")).filter((name) => /^\d+_.+\.sql$/.test(name) && name < "055_").sort()) {
        await db.exec(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"));
      }
      const migration = fs.readFileSync(path.join(root, "db", "migrations", "055_remove_connected_life.sql"), "utf8");
      await db.exec(migration);
      await db.exec(migration);
    }
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['alice','bob','outsider']) id;
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'alice', 'bob', 'Bob', 'Connected Life', 'accepted', '2026', '2026'),
             ('other', 'alice', 'outsider', 'Other', 'Connected Life', 'accepted', '2026', '2026'),
             ('pending', 'bob', 'outsider', 'Other', 'Connected Life', 'pending', '2026', '2026');
      INSERT INTO connected_lives_person_tags (id, connection_id, subject_user_id, label)
      VALUES ('tag', 'connection', 'bob', 'Friend');
      INSERT INTO family_relationship_milestones (id, connection_id, title, event_date)
      VALUES ('milestone', 'connection', 'A day', '2020-01-01');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'alice', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('tree', 'alice', 'owner', '2026'), ('tree', 'bob', 'member', '2026');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('placeholder', 'tree', 'alice', 'Loved one', 'Family', '2026', '2026');
      INSERT INTO honored_lives (id, family_placeholder_id, contributor_user_id, short_story)
      VALUES ('honor', 'placeholder', 'alice', 'Memorial');
      INSERT INTO moments (id, user_id, kind, title, story, audience, content_json, created_at, updated_at)
      VALUES ('personal-a', 'alice', 'personal', 'A', 'Memory A', 'private', '["written"]', '2026', '2026'),
             ('personal-b', 'bob', 'personal', 'B', 'Memory B', 'private', '["written"]', '2026', '2026'),
             ('personal-other', 'alice', 'personal', 'Other', 'Other memory', 'private', '["written"]', '2026', '2026'),
             ('personal-family', 'alice', 'personal', 'Family', 'Family memory', 'private', '["written"]', '2026', '2026'),
             ('personal-legacy', 'alice', 'personal', 'Legacy', 'Legacy memory', 'private', '["written"]', '2026', '2026'),
             ('personal-stale', 'alice', 'personal', 'Stale', 'Stale memory', 'private', '["written"]', '2026', '2026'),
             ('shared', 'alice', 'shared', 'Shared', 'Shared memory', 'connections', '["written"]', '2026', '2026'),
             ('capsule', 'alice', 'cannot-open-until', 'Capsule', 'Preserved', 'private', '["written"]', '2026', '2026'),
             ('capsule-legacy', 'alice', 'cannot-open-until', 'Legacy capsule', 'Preserved', 'private', '["written"]', '2026', '2026');
      SELECT deliver_personal_moment('alice', 'personal-a', 'connection', 'bob');
      SELECT deliver_personal_moment('bob', 'personal-b', 'connection', 'alice');
      SELECT deliver_personal_moment('alice', 'personal-other', 'connection', 'outsider');
      SELECT deliver_personal_moment('alice', 'personal-family', 'family', 'bob');
      INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind, relationship_id)
      VALUES ('personal-legacy', 'bob', 'connection', NULL), ('personal-stale', 'bob', 'connection', 'old-connection');
      INSERT INTO cannot_open_until_settings
        (moment_id, status, recipient_kind, intended_user_id, recipient_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
      VALUES ('capsule', 'active', 'current', 'bob', 'bob', 'connection', '2099-01-01', 'UTC', '2099-01-01', clock_timestamp()),
             ('capsule-legacy', 'active', 'current', 'bob', 'bob', NULL, '2020-01-01', 'UTC', '2020-01-01', clock_timestamp());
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
    let userId = "outsider";
    const actions = loadModule("app/actions/connected-lives.ts", {
      "node:crypto": { randomUUID: () => crypto.randomUUID() },
      "next/cache": { revalidatePath: () => {} },
      "@/lib/auth": { requireUser: async () => ({ id: userId, displayName: userId, preferredLanguage: "en" }) },
      "@/lib/db": { getSql: () => sql },
      "@/lib/connected-lives": relationships,
    });
    assert.ok((await actions.removeConnectedLife({}, form({ connectionId: "connection" }))).error);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM connected_lives WHERE id = 'connection'")).rows[0].count, 1);
    userId = "bob";
    assert.ok((await actions.removeConnectedLife({}, form({ connectionId: "pending" }))).error);
    assert.equal((await actions.removeConnectedLife({}, form({ connectionId: "connection" }))).status, "none");
    assert.ok((await actions.removeConnectedLife({}, form({ connectionId: "connection" }))).error);
    const result = await db.query(`SELECT
      (SELECT count(*)::int FROM users) AS users,
      (SELECT count(*)::int FROM connected_lives WHERE id = 'connection') AS connection,
      (SELECT count(*)::int FROM connected_lives WHERE id = 'other') AS other_connection,
      (SELECT count(*)::int FROM connected_lives_person_tags WHERE id = 'tag') AS tags,
      (SELECT count(*)::int FROM family_relationship_milestones WHERE id = 'milestone' AND connection_id IS NULL) AS milestone,
      (SELECT count(*)::int FROM legacy_tree_members WHERE tree_id = 'tree') AS tree_members,
      (SELECT count(*)::int FROM honored_lives WHERE id = 'honor' AND short_story = 'Memorial') AS memorials,
      (SELECT count(*)::int FROM moments) AS moments,
      (SELECT count(*)::int FROM cannot_open_until_settings WHERE moment_id IN ('capsule', 'capsule-legacy')
        AND recipient_user_id = 'bob' AND intended_user_id = 'bob' AND connection_id IS NULL) AS capsule`);
    assert.deepEqual(result.rows[0], { users: 3, connection: 0, other_connection: 1, tags: 0, milestone: 1, tree_members: 2, memorials: 1, moments: 9, capsule: 2 });
    const access = await db.query(`SELECT
      personal_moment_recipient_has_access('personal-a', 'bob') AS a,
      personal_moment_recipient_has_access('personal-b', 'alice') AS b,
      personal_moment_recipient_has_access('personal-a', 'outsider') AS unauthorized,
      personal_moment_recipient_has_access('personal-other', 'outsider') AS other,
      personal_moment_recipient_has_access('personal-family', 'bob') AS family,
      personal_moment_recipient_has_access('personal-legacy', 'bob') AS legacy,
      personal_moment_recipient_has_access('personal-stale', 'bob') AS stale`);
    assert.deepEqual(access.rows[0], { a: true, b: true, unauthorized: false, other: true, family: true, legacy: true, stale: false });
    const bindings = (await db.query("SELECT moment_id, relationship_id, preserved_after_connection_removal FROM personal_moment_recipients ORDER BY moment_id")).rows;
    assert.deepEqual(bindings.map((row) => [row.moment_id, row.relationship_id, row.preserved_after_connection_removal]), [
      ["personal-a", null, true], ["personal-b", null, true], ["personal-family", "tree", false],
      ["personal-legacy", null, true], ["personal-other", "other", false], ["personal-stale", "old-connection", false],
    ]);
    const capsules = loadModule("lib/cannot-open-until.ts", {
      "server-only": {},
      "@/lib/db": { getSql: () => sql },
    }, { process: { env: { CANNOT_OPEN_UNTIL_ENABLED: "true" } } });
    assert.equal((await capsules.getReceivedTimeCapsules("bob")).length, 2);
    assert.equal(await capsules.getAccessibleTimeCapsule("bob", "capsule"), null);
    assert.equal((await capsules.getAccessibleTimeCapsule("bob", "capsule-legacy")).story, "Preserved");
    assert.equal(await capsules.getAccessibleTimeCapsule("outsider", "capsule-legacy"), null);
    userId = "alice";
    assert.equal((await actions.sendConnectedLivesRequest("bob")).status, "sent");
    const newConnection = (await db.query("SELECT id FROM connected_lives WHERE owner_user_id = 'alice' AND connected_user_id = 'bob'")).rows[0].id;
    userId = "bob";
    assert.equal((await actions.respondToConnectedLivesRequest({}, form({ requestId: newConnection, response: "accept", relationshipType: "family" }))).status, "connected");
    assert.equal((await db.query("SELECT count(*)::int AS count FROM connected_lives_person_tags WHERE connection_id = $1", [newConnection])).rows[0].count, 0);
    userId = "alice";
    assert.equal((await actions.removeConnectedLife({}, form({ connectionId: newConnection }))).status, "none");
    assert.equal((await db.query("SELECT personal_moment_recipient_has_access('personal-a', 'bob') AS allowed")).rows[0].allowed, true);
    await db.exec("DELETE FROM users WHERE id = 'bob'");
    const deleted = await db.query("SELECT recipient_user_id, intended_user_id FROM cannot_open_until_settings WHERE moment_id = 'capsule'");
    assert.deepEqual(deleted.rows[0], { recipient_user_id: null, intended_user_id: null });
  } finally {
    await db.close();
  }
});
}

test("directory searches and combines relationship and tag filters; sorts unknown dates last", () => {
  const people = [
    { id: "1", displayName: "Zoe", relationshipType: "parent", personTags: [{ label: "Veteran" }], acceptedAt: "2025-01-01T00:00:00Z" },
    { id: "2", displayName: "Amy", relationshipType: "close_friend", personTags: [{ label: "Teacher" }], acceptedAt: null },
    { id: "3", displayName: "Bob", relationshipType: "spouse_partner", personTags: [{ label: "Veteran" }], acceptedAt: "2026-01-01T00:00:00Z" },
    { id: "4", displayName: "Cara", relationshipType: "future_category", personTags: [{ label: "All" }], acceptedAt: "2024-01-01T00:00:00Z" },
  ];
  const ids = (search, relationship, tag, sort) =>
    Array.from(directory.filterConnections(people, search, relationship, tag, sort), (item) => item.id);
  assert.deepEqual(ids("veter", "family-group", "tag:veteran", "az"), ["3", "1"]);
  assert.deepEqual(ids("", "type:close_friend", "all", "az"), ["2"]);
  assert.deepEqual(ids("", "type:future_category", "all", "az"), ["4"]);
  assert.deepEqual(ids("", "all", "tag:all", "az"), ["4"]);
  assert.deepEqual(ids("", "all", "all", "recent"), ["3", "1", "4", "2"]);
  assert.deepEqual(ids("", "all", "all", "oldest"), ["4", "1", "3", "2"]);
  assert.deepEqual(ids("", "all", "all", "za"), ["1", "4", "3", "2"]);
});

test("directory toggles between grid and compact list without losing filters or profile privacy", () => {
  const states = [];
  let stateIndex = 0;
  let controls = [];
  const react = {
    useState(initial) {
      const index = stateIndex++;
      if (!(index in states)) states[index] = initial;
      return [states[index], (value) => { states[index] = value; }];
    },
    useMemo: (calculate) => calculate(),
  };
  const capture = (factory) => (type, props, key) => {
    if (type === "button" || type === "input" || type === "select") controls.push({ elementType: type, ...props });
    return factory(type, props, key);
  };
  const component = loadModule("app/connected-lives/directory.tsx", {
    "react/jsx-runtime": { ...jsxRuntime, jsx: capture(jsxRuntime.jsx), jsxs: capture(jsxRuntime.jsxs) },
    react,
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children) },
    "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
    "@/lib/connected-lives": relationships,
    "@/lib/connected-lives-directory": directory,
    "./relationship-editor": { default: () => React.createElement("span", null, "Edit relationship") },
    "./shared-tags": { default: () => React.createElement("span", null, "Manage Shared Tags") },
  }).default;
  const connections = [
    { id: "z", personId: "person/z", displayName: "Zoe", relationshipType: "parent",
      acceptedAt: "2025-01-02T00:00:00Z", profilePhoto: "data:image/png;base64,abc",
      profileVisible: true, birthYear: null, personTags: [{ id: "tag", label: "Veteran" }], ownTags: [] },
    { id: "a", personId: "hidden", displayName: "Amy", relationshipType: "close_friend",
      acceptedAt: null, profilePhoto: null, profileVisible: false, birthYear: null, personTags: [], ownTags: [] },
  ];
  const render = (language = "en") => {
    stateIndex = 0;
    controls = [];
    return renderToStaticMarkup(React.createElement(component, { connections, viewerId: "viewer", language }));
  };
  const toggle = (name) => controls.find((control) => control.elementType === "button" && control.children === name);
  let html = render();
  assert.equal(toggle("Grid")["aria-pressed"], true);
  assert.equal(toggle("List")["aria-pressed"], false);
  assert.match(html, /Edit relationship/);
  assert.match(html, /Manage Shared Tags/);
  assert.ok(html.indexOf("Amy") < html.indexOf("Zoe"));
  toggle("List").onClick();
  html = render();
  assert.equal(toggle("Grid")["aria-pressed"], false);
  assert.equal(toggle("List")["aria-pressed"], true);
  assert.match(html, /src="data:image\/png;base64,abc"/);
  assert.match(html, /Veteran/);
  assert.match(html, /Connected January 2, 2025/);
  assert.match(html, /Connected Date Unavailable/);
  assert.match(html, /href="\/moment-maker\/person%2Fz"/);
  assert.doesNotMatch(html, /href="\/moment-maker\/hidden"/);
  assert.doesNotMatch(html, /Edit relationship|Manage Shared Tags/);
  controls.find((control) => control.elementType === "input" && control.type === "checkbox")
    .onChange({ target: { checked: true } });
  html = render();
  assert.match(html, /All Connections/);
  assert.match(html, /Sorting applies within each relationship group/);
  assert.match(html, /Parent/);
  assert.match(html, /Friend/);
  controls.find((control) => control.elementType === "input" && control.placeholder === "Name or tag")
    .onChange({ target: { value: "Veteran" } });
  html = render();
  assert.match(html, /Zoe/);
  assert.doesNotMatch(html, /Amy/);
  toggle("Grid").onClick();
  html = render();
  assert.match(html, /Zoe/);
  assert.doesNotMatch(html, /Amy/);
  assert.match(html, /Edit relationship/);
  states[0] = "";
  const spanish = render("es");
  assert.match(spanish, /Directorio de Connected Lives/);
  assert.match(spanish, /Buscar conexiones/);
  assert.match(spanish, /Madre o padre/);
  assert.match(spanish, /Conectados desde el 2 de enero de 2025/);
  states[0] = "no match";
  assert.match(render("es"), /Ninguna conexión coincide con estos filtros/);
});

function loadYourMoments(react = React, runtime = jsxRuntime) {
  return loadModule("app/dashboard/your-moments.tsx", {
    react,
    "react/jsx-runtime": runtime,
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children) },
    "@/app/moments/moment-card": { default: ({ moment }) => React.createElement("li", { "data-moment": moment.id }, moment.title) },
    "@/lib/locales/dashboard": loadModule("lib/locales/dashboard.ts"),
    "@/lib/locales/dashboard-links": loadModule("lib/locales/dashboard-links.ts"),
  }).default;
}

test("Your Moments searches all supplied owned moments, switches views, and restores the full list", () => {
  for (const language of ["en", "es"]) {
    const states = [];
    let stateIndex = 0;
    let controls = [];
    const capture = (factory) => (type, props, key) => {
      if (type === "button" || type === "input") controls.push({ elementType: type, ...props });
      return factory(type, props, key);
    };
    const component = loadYourMoments({
      useId: () => "moment-search",
      useMemo: (calculate) => calculate(),
      useState(initial) {
        const index = stateIndex++;
        if (!(index in states)) states[index] = initial;
        return [states[index], (value) => { states[index] = value; }];
      },
    }, { ...jsxRuntime, jsx: capture(jsxRuntime.jsx), jsxs: capture(jsxRuntime.jsxs) });
    const text = loadModule("lib/locales/dashboard.ts").dashboardMessages[language];
    const moments = [
      { id: "title", title: "Summer Picnic", story: "", tags: "", writtenMessage: null },
      { id: "story", title: "A story", story: "We remember SUMMER PICNIC together", tags: "", writtenMessage: null },
      { id: "tags", title: "Some tags", story: "", tags: "summer picnic, cousins", writtenMessage: null },
      { id: "message", title: "A message", story: "", tags: "", writtenMessage: "Summer picnic memory" },
      { id: "literal", title: "100%_real", story: "", tags: "", writtenMessage: null },
      { id: "split", title: "Summer", story: "picnic in a separate field", tags: "", writtenMessage: null },
      { id: "older", title: "Old memory", story: "", tags: "", writtenMessage: "Older sunset story" },
    ];
    const render = (items = moments) => {
      stateIndex = 0;
      controls = [];
      return renderToStaticMarkup(React.createElement(component, { moments: items, language }));
    };
    const button = (label) => controls.find((control) => control.elementType === "button" && control.children === label);
    const search = (value) => {
      controls.find((control) => control.elementType === "input").onChange({ target: { value } });
      return render();
    };
    let html = render();
    assert.equal((html.match(/data-moment=/g) ?? []).length, 7);
    assert.match(html, /lg:grid-cols-2/);
    assert.doesNotMatch(html, /<input|Clear|Borrar/);
    button(text.list).onClick();
    assert.match(render(), /<ul class="mt-5 space-y-3"/);
    button(text.grid).onClick();
    render();
    button(text.search).onClick();
    html = render();
    assert.match(html, /aria-expanded="true" aria-controls="moment-search"/);
    assert.ok(html.includes(text.searchPlaceholder));
    html = search(" SUMMER PICNIC ");
    assert.equal((html.match(/data-moment=/g) ?? []).length, 4);
    assert.match(html, /<ul class="mt-5 space-y-3"/);
    assert.ok(html.includes(text.momentResults(4)));
    assert.doesNotMatch(html, /data-moment="split"/);
    button(text.grid).onClick();
    html = render();
    assert.match(html, /lg:grid-cols-2/);
    assert.equal((html.match(/data-moment=/g) ?? []).length, 4);
    html = search("older sunset");
    assert.equal((html.match(/data-moment=/g) ?? []).length, 1);
    assert.match(html, /data-moment="older"/);
    html = search("%_");
    assert.equal((html.match(/data-moment=/g) ?? []).length, 1);
    assert.match(html, /data-moment="literal"/);
    html = search("no match");
    assert.equal((html.match(/data-moment=/g) ?? []).length, 0);
    assert.ok(html.includes(text.noMatchingMoments));
    html = search("   ");
    assert.equal((html.match(/data-moment=/g) ?? []).length, 7);
    search("summer picnic");
    button(text.search).onClick();
    html = render();
    assert.doesNotMatch(html, /<input/);
    assert.equal((html.match(/data-moment=/g) ?? []).length, 7);
    assert.ok(render([]).includes(text.noShared.replace(/'/g, "&#x27;")));
  }
});

function loadDashboard(data, founder = false, familyActivity = [], bulletins = [], preview = {}) {
  const page = loadModule("app/dashboard/page.tsx", {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: (props) => React.createElement("a", { ...props, prefetch: undefined }) },
    "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
    "@/lib/auth": { requireUser: async () => {
      if (preview.unauthenticated) throw new Error("Not authenticated");
      return { id: "owner", firstName: "Owner", preferredLanguage: preview.language ?? "en" };
    } },
    "@/lib/admin": { isFounder: () => founder },
    "@/lib/locales/dashboard-links": loadModule("lib/locales/dashboard-links.ts"),
    "@/lib/locales/dashboard": loadModule("lib/locales/dashboard.ts"),
    "@/lib/request-language": { getRequestLanguage: async () => preview.language ?? "en" },
    "@/lib/account-data": { getDashboardData: async () => data },
    "@/lib/birthday-reminder": { shouldRemindAboutBirthday: async () => Boolean(preview.birthdayReminder) },
    "@/app/actions/birthday-reminder": { dismissBirthdayReminder: async () => {} },
    "@/lib/moment-access": { getOwnMoments: async (id) => {
      assert.equal(id, "owner");
      return preview.ownMoments ?? [];
    }, getRecentFamilyActivity: async (id) => {
      assert.equal(id, "owner");
      return familyActivity;
    } },
    "@/lib/family-activity": {
      getTimeCapsuleActivity: async () => preview.timeCapsules ?? [],
      getUnreadFamilyFeedActivity: async () => preview.unreadActivity ?? [],
    },
    "@/lib/personal-moments": { getPersonalMoments: async () => preview.personalMoments ?? [] },
    "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => Boolean(preview.momentsForUsEnabled) },
    "@/lib/family-calendar-data": {
      getFamilyBulletins: async () => bulletins,
    },
    "@/lib/my-legacy-data": {
      getLegacyProfile: async (id) => { assert.equal(id, "owner"); return preview.profile ?? { displayName: "Owner", bio: "", profilePhoto: null, discoverability: "private" }; },
      getLegacyConnections: async (id) => { assert.equal(id, "owner"); return preview.connections ?? []; },
    },
    "@/lib/successor": {
      canManageSuccessor: async () => Boolean(preview.successorEnabled),
      getOwnSuccessor: async () => preview.successor ?? null,
      hasTransferredSuccessor: async () => false,
    },
    "./your-moments": { default: loadYourMoments() },
    "@/lib/frequent-visits": { frequentVisitsEnabled: () => false },
    "@/lib/activity-time": loadModule("lib/activity-time.ts"),
    "./clear-recent-activity": loadModule("app/dashboard/clear-recent-activity.tsx", {
      react: React, "react/jsx-runtime": jsxRuntime,
      "next/navigation": { useRouter: () => ({ refresh() {} }) },
      "@/app/actions/recent-activity": { clearRecentActivity: async () => {} },
      "@/lib/locales/dashboard": loadModule("lib/locales/dashboard.ts"),
    }),
    "./signup-welcome": { default: () => null },
    "./frequent-visits": { default: () => null },
  });
  const render = () => page.default({ searchParams: Promise.resolve({}) });
  render.generateMetadata = page.generateMetadata;
  return render;
}

test("birthday reminder is optional and provides a dismissal and profile link", async () => {
  const data = { counts: { sharedMoments: 0, personalMoments: 0, connectedLives: 0, newLivesRequests: 0,
    futureMomentMakers: 0, drafts: 0 }, recentActivity: [] };
  const page = loadDashboard(data, false, [], [], { birthdayReminder: true });
  const html = renderToStaticMarkup(await page());
  assert.match(html, /Help everyone celebrate your special day/);
  assert.match(html, /href="\/my-profile\/setup"[^>]*>Add Birthday/);
  assert.match(html, /Remind Me Later/);
});

test("dashboard localizes Spanish activity, reminders and owner controls", async () => {
  const data = { counts: { sharedMoments: 0, personalMoments: 0, connectedLives: 0, newLivesRequests: 2,
    futureMomentMakers: 0, drafts: 0 }, recentActivity: [] };
  const moments = [{ id: "m", authorName: "Jane", createdAt: "invalid", relativeTime: "Date unavailable",
    hasVideo: false, hasPhoto: true, hasAudio: false, hasMessage: true }];
  const bulletins = [{ id: "b", treeId: "tree", authorName: "Luis", createdAt: "2026-01-06T00:00:00Z" }];
  const page = loadDashboard(data, false, moments, bulletins, {
    language: "es", birthdayReminder: true, successorEnabled: true, successor: { name: "Alex", valid: false },
    profile: { displayName: "Owner", bio: "My authored bio", profilePhoto: null, discoverability: "private" },
  });
  const html = renderToStaticMarkup(await page());
  for (const value of ["Mi legado", "Recordatorio de cumpleaños", "Añadir cumpleaños", "Visibilidad del perfil: Oculto",
    "Nuevo contenido compartido (foto y mensaje) por", "Jane", "Fecha no disponible", "Nuevo mensaje familiar de",
    "2 solicitudes nuevas", "Acciones rápidas", "Tus momentos", "Resumen de mi legado", "Actividad reciente",
    "Elige otro sucesor", "Administrar sucesor", "My authored bio"]) assert.ok(html.includes(value), value);
  assert.match(html, /aria-label="Ver Momentos personales, 0"/);
  assert.match(html, /href="\/my-profile\/successor"/);
  const metadata = await page.generateMetadata();
  assert.match(metadata.title, /Mi legado/);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.title, metadata.title);
});

test("dashboard omits Legacy Reflection while keeping the welcome and profile links", async () => {
  const data = { counts: { sharedMoments: 1, personalMoments: 0, connectedLives: 0, newLivesRequests: 0,
    unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0 }, recentActivity: [] };
  const html = renderToStaticMarkup(await loadDashboard(data)());
  assert.match(html, /Welcome back, Owner\.[\s\S]*?Keep building the moments that matter most\./);
  assert.doesNotMatch(html, /Legacy Reflection|You have preserved 1 shared memory\./);
  assert.match(html, /href="\/my-profile"[^>]*>Edit Profile/);
  assert.match(html, /href="\/my-profile\/preview"[^>]*>Preview Profile/);
});

test("successor controls appear only for eligible owners", async () => {
  const data = { counts: { sharedMoments: 0, personalMoments: 0, connectedLives: 0, newLivesRequests: 0,
    unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0 }, recentActivity: [] };
  const disabled = renderToStaticMarkup(await loadDashboard(data)());
  assert.doesNotMatch(disabled, /Legacy Successor™/);
  assert.doesNotMatch(disabled, /href="\/my-profile\/successor"/);
  const disabledActions = disabled.match(/<section aria-labelledby="legacy-quick-actions-heading"[\s\S]*?<\/section>/)?.[0];
  assert.ok(disabledActions);
  assert.doesNotMatch(disabledActions, /Successor Assignment/);
  const available = renderToStaticMarkup(await loadDashboard(data, false, [], [], {
    successorEnabled: true, successor: { name: "Alex", valid: true },
  })());
  assert.doesNotMatch(available, /Limited Preview|approved preview accounts/);
  assert.match(available, /Legacy Successor™[\s\S]*?Alex[\s\S]*?href="\/my-profile\/successor"[^>]*>Manage Successor/);
  const enabledActions = available.match(/<section aria-labelledby="legacy-quick-actions-heading"[\s\S]*?<\/section>/)?.[0];
  assert.ok(enabledActions);
  assert.doesNotMatch(enabledActions, /Successor Assignment|href="\/my-profile\/successor"/);
  assert.match(enabledActions, /href="\/my-profile\/membership"/);
  const unassigned = renderToStaticMarkup(await loadDashboard(data, false, [], [], { successorEnabled: true })());
  assert.match(unassigned, /Legacy Successor™[\s\S]*?Not Assigned[\s\S]*?href="\/my-profile\/successor"[^>]*>Assign Successor/);
  const unavailable = renderToStaticMarkup(await loadDashboard(data, false, [], [], {
    successorEnabled: true, successor: { name: "Alex", valid: false },
  })());
  assert.match(unavailable, /Choose another successor/);
});

test("My Legacy brings owner details and existing destinations together with empty previews", async () => {
  const data = { counts: { sharedMoments: 0, personalMoments: 0, connectedLives: 0, newLivesRequests: 0,
    unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0 }, recentActivity: [] };
  const html = renderToStaticMarkup(await loadDashboard(data, false, [], [], {
    profile: { displayName: "Jane Owner", bio: "A private owner bio", profilePhoto: "data:image/png;base64,abc", discoverability: "private" },
  })());
  assert.match(html, /src="data:image\/png;base64,abc"/);
  assert.match(html, /Jane Owner/);
  assert.match(html, /A private owner bio/);
  assert.match(html, /Profile visibility: Hidden/);
  for (const href of ["/my-profile", "/my-profile/preview", "/create-moment", "/legacy-tree", "/connected-lives", "/family-calendar", "/legacy-controls", "/my-profile#appearance"]) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
  assert.match(html, /You haven&#x27;t published a Shared Moment yet/);
  assert.match(html, /Your accepted connections will appear here/);
  await assert.rejects(loadDashboard(data, false, [], [], { unauthenticated: true })(), /Not authenticated/);
});

test("My Legacy previews own moments and connections", async () => {
  const data = { counts: { sharedMoments: 1, personalMoments: 0, connectedLives: 1, newLivesRequests: 0,
    unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0 }, recentActivity: [] };
  const html = renderToStaticMarkup(await loadDashboard(data, false, [], [], {
    profile: { displayName: "Owner", bio: "", profilePhoto: null, discoverability: "searchable" },
    ownMoments: [{ id: "own", title: "My memory" }],
    connections: [{ id: "connection", displayName: "Family member" }],
  })());
  assert.match(html, /Profile visibility: Searchable Only/);
  assert.match(html, /Your Moments[\s\S]*My memory/);
  assert.match(html, /Connected Lives™[\s\S]*Family member/);
});

test("family bulletins share the recent activity limit and link to their calendar", async () => {
  const data = { counts: { sharedMoments: 0, personalMoments: 0, connectedLives: 0, newLivesRequests: 0,
    unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0 }, recentActivity: [] };
  const moments = Array.from({ length: 5 }, (_, i) => ({
    id: `m${i}`, authorName: "Alex", createdAt: `2026-01-0${i + 1}T00:00:00Z`, relativeTime: "Recently",
    hasVideo: false, hasPhoto: false, hasMessage: true,
  }));
  const bulletins = [{ id: "bulletin", treeId: "family", authorName: "Enrique", createdAt: "2026-01-06T00:00:00Z", message: "Hello" }];
  const html = renderToStaticMarkup(await loadDashboard(data, false, moments, bulletins)());
  const feed = html.match(/<section aria-labelledby="moments-in-the-making-heading"[\s\S]*?<\/section>/)?.[0];
  assert.match(feed, /New family shout-out from/);
  assert.match(feed, /href="\/family-calendar\?tree=family#bulletin-bulletin"[^>]*>View Shout-Out/);
  assert.equal((feed.match(/<li /g) ?? []).length, 5);
  assert.doesNotMatch(feed, /href="\/moments\/m0"/);
});

test("unread Cannot Open Until activity appears before recent activity without protected content", async () => {
  const data = { counts: { sharedMoments: 0, personalMoments: 0, connectedLives: 0, newLivesRequests: 0,
    unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0 }, recentActivity: [] };
  const html = renderToStaticMarkup(await loadDashboard(data, false, [], [], {
    timeCapsules: [{ id: "notification", momentId: "private/id", readAt: null, createdAt: "2026-01-01" }],
  })());
  assert.match(html, /Someone left you a Cannot Open Until™ Moment · New/);
  assert.match(html, /href="\/cannot-open-until\/inbox\/private%2Fid"/);
  assert.doesNotMatch(html, /secret story/);
});

test("a Personal Moment appears as private recipient activity with its native link", async () => {
  const data = { counts: { sharedMoments: 0, personalMoments: 0, connectedLives: 0, newLivesRequests: 0,
    unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0 }, recentActivity: [] };
  const page = loadDashboard(data, false, [], [], {
    unreadActivity: [{ id: "n-personal", type: "personal_moment_received", entityId: "personal-1", createdAt: "2026-01-01T00:00:00Z" }],
  });
  const html = renderToStaticMarkup(await page());
  assert.match(html, /Someone sent you a Personal Moment/);
  assert.match(html, /href="\/personal-moments\/personal-1"/);
  assert.doesNotMatch(html, /PRIVATE STORY/);
});

test("Moments in the Making shows shared media, relative time and moment links", async () => {
  const data = {
    counts: {
      sharedMoments: 0, personalMoments: 0, connectedLives: 0, newLivesRequests: 0,
      unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0,
    },
    recentActivity: [{ id: "own", action: "Created", detail: "Existing activity", createdAt: "2026-01-01T00:00:00Z" }],
  };
  const entries = [
    { id: "video/id", authorName: "Kiowea", createdAt: "2026-01-01", relativeTime: "5 minutes ago", hasVideo: true, hasPhoto: true, hasMessage: true },
    { id: "photo", authorName: "Alex", createdAt: "invalid", relativeTime: "Date unavailable", hasVideo: false, hasPhoto: true, hasMessage: false },
    { id: "message", authorName: "Sam", createdAt: "2026-01-01", relativeTime: "Just now", hasVideo: false, hasPhoto: false, hasMessage: true },
    { id: "moment", authorName: "Lee", createdAt: "2026-01-01", relativeTime: "Just now", hasVideo: false, hasPhoto: false, hasMessage: false },
  ];
  const html = renderToStaticMarkup(await loadDashboard(data, false, entries)());
  const feed = html.match(/<section aria-labelledby="moments-in-the-making-heading"[\s\S]*?<\/section>/)?.[0];
  assert.ok(feed);
  assert.match(feed, /🎥[\s\S]*New video, photo and message shared by <span[^>]*>Kiowea<\/span>/);
  assert.match(feed, /5 minutes ago/);
  assert.match(feed, /href="\/moments\/video%2Fid"[^>]*aria-label="View Kiowea&#x27;s moment"[^>]*>View Moment<\/a>/);
  assert.match(feed, /📷[\s\S]*New photo shared by <span[^>]*>Alex<\/span>/);
  assert.match(feed, /Date unavailable/);
  assert.match(feed, /💬[\s\S]*New message shared by <span[^>]*>Sam<\/span>/);
  assert.match(feed, /New memory shared by <span[^>]*>Lee<\/span>/);
  assert.equal((feed.match(/>View Moment<\/a>/g) ?? []).length, 4);
  assert.doesNotMatch(html, /Recent Family Activity/);
  assert.match(html, /Existing activity/);
  const empty = renderToStaticMarkup(await loadDashboard(data)());
  assert.match(empty, /No new moments yet\./);
  assert.match(empty, /Create a memory, share a photo, or upload a video to start building your family&#x27;s story\./);
});

test("admin dashboard link is visible only to the founder", async () => {
  const data = {
    counts: {
      sharedMoments: 0, personalMoments: 0, connectedLives: 0,
      newLivesRequests: 0, unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0,
    },
    futureMomentMakers: [], recentActivity: [],
  };
  assert.doesNotMatch(renderToStaticMarkup(await loadDashboard(data)()), /href="\/admin-dashboard"/);
  assert.match(renderToStaticMarkup(await loadDashboard(data, true)()), /href="\/admin-dashboard"/);
});

test("My Legacy keeps requested quick actions and retains request and update links", async () => {
  const data = {
    counts: {
      sharedMoments: 0, personalMoments: 0, connectedLives: 0,
      newLivesRequests: 0, unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0,
    },
    futureMomentMakers: [],
    recentActivity: [],
  };
  const preview = { unreadActivity: [] };
  const dashboard = loadDashboard(data, false, [], [], preview);
  for (const [requests, updates, expected] of [
    [0, 0, null],
    [1, 2, "1 New Request"],
    [2, 0, "2 New Requests"],
    [0, 1, "1 New Update"],
    [0, 2, "2 New Updates"],
  ]) {
    data.counts.newLivesRequests = requests;
    preview.unreadActivity = Array.from({ length: updates }, (_, i) => ({
      id: `update-${i}`, type: "connected_lives_accepted", entityId: `connection-${i}`, createdAt: "2026-01-01",
    }));
    const html = renderToStaticMarkup(await dashboard());
    const card = html.match(/<section aria-labelledby="moments-in-the-making-heading"[\s\S]*?<\/section>/)?.[0];
    assert.ok(card);
    assert.equal((card.match(/❤️/g) ?? []).length, 1);
    assert.match(card, /<h2 id="moments-in-the-making-heading"[^>]*>Moments in the Making<\/h2>/);
    assert.doesNotMatch(card, /See the latest memories, photos, videos, and messages/);
    assert.doesNotMatch(html, /href="\/search"|legacy-search|Search moments, people, messages|settings-shortcuts-heading/);
    const actions = html.match(/<section aria-labelledby="legacy-quick-actions-heading"[\s\S]*?<\/section>/)?.[0];
    assert.ok(actions);
    for (const [label, href] of [
      ["Create Moment", "/create-moment"],
      ["Legacy Tree™", "/legacy-tree"],
      ["Family Calendar™", "/family-calendar"],
      ["Honored Lives™", "/honored-lives"],
      ["Legacy Controls™", "/legacy-controls"],
      ["Appearance", "/my-profile#appearance"],
      ["Membership &amp; Usage", "/my-profile/membership"],
    ]) {
      assert.match(actions, new RegExp(`<a href="${href}"[^>]*>${label}</a>`));
    }
    assert.doesNotMatch(actions, /View your membership details, content usage, themes, and content management tools/);
    assert.doesNotMatch(actions, /Email Preferences|Open Legacy Tree/);
    assert.equal((actions.match(/<a /g) ?? []).length, 7);
    const createClass = actions.match(/<a href="\/create-moment" class="([^"]*)"/)?.[1];
    const calendarClass = actions.match(/<a href="\/family-calendar" class="([^"]*)"/)?.[1];
    assert.ok(createClass);
    assert.equal(calendarClass, createClass);
    assert.doesNotMatch(html, /Moment Making Menu|moment-making-menu/);
    assert.doesNotMatch(card, /View Connected Lives|Stay Connected|Someone Is Thinking of You/);
    if (expected) {
      assert.match(card, new RegExp(`<a href="/connected-lives"[^>]*>${expected}</a>`));
    } else {
      assert.doesNotMatch(card, /href="\/connected-lives"/);
    }
  }
  data.counts.newLivesRequests = 0;
  preview.unreadActivity = [{ id: "personal", type: "personal_moment_received", entityId: "moment", createdAt: "2026-01-01" }];
  const html = renderToStaticMarkup(await dashboard());
  assert.doesNotMatch(html, />1 New Update<\/a>/);
});

test("Moments for Us quick action links directly to the scrapbook when enabled", async () => {
  const data = {
    counts: { sharedMoments: 0, personalMoments: 0, connectedLives: 0, newLivesRequests: 0,
      unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0 },
    recentActivity: [],
  };
  const enabled = renderToStaticMarkup(await loadDashboard(data, false, [], [], { momentsForUsEnabled: true })());
  const actions = enabled.match(/<section aria-labelledby="legacy-quick-actions-heading"[\s\S]*?<\/section>/)?.[0];
  assert.ok(actions);
  const create = actions.match(/<a href="\/create-moment" class="([^"]*)"[^>]*>Create Moment<\/a>/);
  const scrapbook = actions.match(/<a href="\/moments-for-us" class="([^"]*)"[^>]*>Moments for Us™<\/a>/);
  assert.ok(create);
  assert.ok(scrapbook);
  assert.equal(scrapbook[1], create[1]);
  const disabled = renderToStaticMarkup(await loadDashboard(data)());
  assert.doesNotMatch(disabled, /href="\/moments-for-us"/);
});

test("dashboard links accessible Personal Moments after their activity is read", async () => {
  const dashboard = loadDashboard({
    counts: {
      sharedMoments: 0, personalMoments: 3, connectedLives: 0,
      newLivesRequests: 0, unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0,
    },
    futureMomentMakers: [],
    recentActivity: [
      { id: "moment-sent", action: "Created", detail: "Sent title", createdAt: "2026-01-01T00:00:00Z" },
      { id: "moment-legacy", action: "Created", detail: "Old title", createdAt: "2026-01-01T00:00:00Z" },
      { id: "connection-one", action: "Connected", detail: "Someone", createdAt: "2026-01-02T00:00:00Z" },
    ],
  }, false, [], [], {
    personalMoments: [
      { id: "sent", isAuthor: true },
      { id: "received", isAuthor: false },
    ],
  });
  const html = renderToStaticMarkup(await dashboard());
  assert.match(html, /href="\/personal-moments" aria-label="View Personal Moments, 2"/);
  assert.match(html, /href="\/personal-moments"[^>]*>View Personal Moments<\/a>/);
  assert.match(html, /href="\/personal-moments\/sent"[^>]*>Sent title<\/a>/);
  assert.doesNotMatch(html, /href="\/personal-moments\/legacy"/);
  assert.match(html, /Recent Activity<\/h2>[\s\S]*?<button[^>]*>Clear All<\/button>/);
  assert.match(html, /Sent title<\/a>[\s\S]*?<time dateTime="2026-01-01T00:00:00.000Z"[^>]*>/);
  assert.match(html, /Old title<\/span>[\s\S]*?<time dateTime="2026-01-01T00:00:00.000Z"[^>]*>/);
  assert.match(html, /Someone<\/span>[\s\S]*?<time dateTime="2026-01-02T00:00:00.000Z"[^>]*>/);
});

test("signup welcome links directly to moment creation", () => {
  const welcome = loadModule("app/dashboard/signup-welcome.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children) },
    "next/navigation": { useSearchParams: () => ({ get: () => "1" }) },
    "@/lib/locales/dashboard": loadModule("lib/locales/dashboard.ts"),
  }).default;
  assert.match(renderToStaticMarkup(React.createElement(welcome, { language: "en" })), /href="\/create-moment"[^>]*>[\s\S]*?Create A Moment<\/a>/);
  assert.match(renderToStaticMarkup(React.createElement(welcome, { language: "es" })), /Crear un momento/);
});

test("dashboard places My Profile alongside the other preview cards", async () => {
  const dashboard = loadDashboard({
    counts: {
      sharedMoments: 0, personalMoments: 0, connectedLives: 0,
      newLivesRequests: 0, unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 3,
    },
    futureMomentMakers: [],
    recentActivity: [],
  });
  const html = renderToStaticMarkup(await dashboard());
  const section = html.match(/<section aria-labelledby="profile-preview-heading"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(section, /<h2 id="profile-preview-heading"[^>]*>My Profile<\/h2>/);
  assert.match(section, /href="\/my-profile"[^>]*>View Profile<\/a>/);
});

test("dashboard links referenced by Spanish Help match their destinations", async () => {
  const data = { counts: { sharedMoments: 1, personalMoments: 0, connectedLives: 0, newLivesRequests: 0,
    unreadLivesNotifications: 0, futureMomentMakers: 0, drafts: 0 }, recentActivity: [] };
  const moments = [{ id: "moment", authorName: "Ana", createdAt: "2026-01-05T00:00:00Z",
    relativeTime: "Recently", hasVideo: false, hasPhoto: false, hasMessage: true }];
  const bulletins = [{ id: "note", treeId: "tree", authorName: "Luis", createdAt: "2026-01-06T00:00:00Z", message: "Hola" }];
  const html = renderToStaticMarkup(await loadDashboard(data, false, moments, bulletins, { language: "es" })());
  assert.match(html, /href="\/create-moment"[^>]*>Crear momento<\/a>/);
  assert.match(html, /href="\/my-profile"[^>]*>Ver perfil<\/a>/);
  assert.match(html, /href="\/moments"[^>]*>Momentos compartidos<\/a>/);
  assert.match(html, /aria-label="Ver el momento de Ana"[^>]*>Ver momento<\/a>/);
  assert.match(html, /href="\/family-calendar\?tree=tree#bulletin-note"[^>]*>Ver mensaje familiar<\/a>/);
});

test("dashboard omits the future-maker section while retaining its count and link", async () => {
  const data = {
    counts: {
      sharedMoments: 0, personalMoments: 0, connectedLives: 0,
      newLivesRequests: 0, unreadLivesNotifications: 0, futureMomentMakers: 2, drafts: 0,
    },
    futureMomentMakers: [
      { id: "first", name: "First Person", relationship: "Grandchild", momentCount: 1 },
      { id: "second/record", name: "Second Person", relationship: "Godchild", momentCount: 0 },
    ],
    recentActivity: [],
  };
  const dashboard = loadDashboard(data);
  for (const futureMakers of [data.futureMomentMakers, []]) {
    data.futureMomentMakers = futureMakers;
    data.counts.futureMomentMakers = futureMakers.length;
    const html = renderToStaticMarkup(await dashboard());
    assert.doesNotMatch(html, /future-makers-heading|A place for a story still to come/);
    assert.match(html, new RegExp(`<dt[^>]*>[\\s\\S]*?Future Moment Makers™</a></dt><dd[^>]*>${futureMakers.length}</dd>`));
    assert.match(html, /href="\/connected-lives#future-heading"[^>]*>Future Moment Makers™<\/a>/);
  }
});

test("dashboard snapshot shares the card row and links available metrics", async () => {
  const dashboard = loadDashboard({
    counts: {
      sharedMoments: 3, personalMoments: 2, connectedLives: 4,
      futureMomentMakers: 5, drafts: 6, newLivesRequests: 0, unreadLivesNotifications: 0,
    },
    futureMomentMakers: [], recentActivity: [],
  }, false, [], [], { personalMoments: [{ id: "one", isAuthor: true }, { id: "two", isAuthor: false }] });
  const html = renderToStaticMarkup(await dashboard());
  const snapshot = html.match(/<section aria-labelledby="summary-heading"[\s\S]*?<\/section>/)?.[0];
  assert.ok(snapshot);
  const cards = html.match(/<div class="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">[\s\S]*?<\/section><\/div>/)?.[0];
  assert.ok(cards);
  for (const heading of ["connections-preview-heading", "summary-heading", "profile-preview-heading"]) {
    assert.match(cards, new RegExp(`aria-labelledby="${heading}"`));
  }
  assert.doesNotMatch(html, /calendar-preview-heading|tree-preview-heading/);
  for (const [label, count, href] of [
    ["Shared Moments", 3, "/moments"],
    ["Personal Moments", 2, "/personal-moments"],
    ["Connected Lives", 4, "/connected-lives"],
    ["Future Moment Makers™", 5, "/connected-lives#future-heading"],
    ["Drafts", 6, "/drafts"],
  ]) {
    assert.match(snapshot, new RegExp(`<dt[^>]*><a href="${href}" aria-label="View ${label}, ${count}"[^>]*>${label}</a></dt><dd[^>]*>${count}</dd>`));
  }
  assert.equal((snapshot.match(/<dt/g) ?? []).length, 5);
  assert.equal((snapshot.match(/<a /g) ?? []).length, 5);
  assert.doesNotMatch(snapshot, /<button|Your story, at a glance/);
});

test("pending incoming requests are highlighted above the directory with visible actions", async () => {
  const response = loadModule("app/connected-lives/connection-response.tsx", {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "next/error": { catchError: () => ({ children }) => children },
    "@/app/actions/connected-lives": { respondToConnectedLivesRequest: async () => ({}) },
    "./relationship-options": { default: () => null },
  }).default;
  const rows = [
    { id: "in-1", status: "pending", requesterId: "alice", recipientId: "owner", displayName: "Alice" },
    { id: "in-2", status: "pending", requesterId: "bob", recipientId: "owner", displayName: "Bob" },
    { id: "sent", status: "pending", requesterId: "owner", recipientId: "other", displayName: "Other" },
    { id: "accepted", status: "accepted", requesterId: "owner", recipientId: "friend", displayName: "Friend" },
  ];
  let language = "en";
  const invitationQueries = [];
  const pageModule = loadModule("app/connected-lives/page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
    "@/lib/auth": { requireUser: async () => ({ id: "owner", preferredLanguage: language }) },
    "@/lib/request-language": { getRequestLanguage: async () => language },
    "@/lib/db": { getSql: () => async (strings) => {
      const query = strings.join("?");
      if (query.includes("connected_lives_invitations")) {
        invitationQueries.push(query);
        return query.includes('AS "hasCompleted"') ? [{ hasCompleted: true }] : [];
      }
      if (query.includes("FROM connected_lives AS cl")) return rows;
      if (query.includes("FROM notifications")) return [{ id: "notification", actorName: "Sender", type: "connected_lives_request", readAt: null }];
      return [];
    } },
    "@/lib/connected-lives": relationships,
    "@/app/viewed-family-activity": { default: ({ children }) => children },
    "./connection-response": { default: response },
    "./invitation-manager": { default: ({ invitations, hasCompleted }) => React.createElement("section", {
      "data-invitations": invitations.length, "data-can-clear": hasCompleted,
    }) },
    "./directory": { default: ({ connections, language }) => React.createElement("section", { id: "directory" },
      language === "es" ? "Directorio de Connected Lives" : `Directory: ${connections.length} existing connections`) },
  });
  const page = pageModule.default;
  const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve({}) }));
  const section = html.match(/<section[^>]*aria-labelledby="requests-heading"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(section, /border-\[color:var\(--nsg-accent\)\]\/50/);
  assert.match(section, /Pending Connection Requests<span[^>]*>2<\/span>/);
  assert.match(section, /Alice[\s\S]*?name="requestId" value="in-1"[\s\S]*?>Accept<\/button>[\s\S]*?>Decline<\/button>/);
  assert.match(section, /Bob[\s\S]*?name="requestId" value="in-2"[\s\S]*?>Accept<\/button>[\s\S]*?>Decline<\/button>/);
  assert.doesNotMatch(section, /Other|Friend/);
  assert.match(html, /<a href="\/search">Find A Moment Maker<\/a>/);
  assert.equal((html.match(/href="\/search"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /Explore the people and families connected to your life/);
  assert.ok(html.indexOf("</h1>") < html.indexOf('href="/search"'));
  assert.ok(html.indexOf('href="/search"') < html.indexOf(section));
  assert.ok(html.indexOf(section) < html.indexOf('id="directory"'));
  assert.ok(html.indexOf('id="directory"') < html.indexOf('id="future-heading"'));
  assert.ok(html.indexOf('id="directory"') < html.indexOf("Lives Notifications"));
  assert.doesNotMatch(html, /Mark Notifications Read/);
  assert.match(html, /data-invitations="0" data-can-clear="true"/);
  assert.match(invitationQueries[0], /history_cleared_at IS NULL[\s\S]*LIMIT 20/);
  assert.match(invitationQueries[1], /SELECT EXISTS[\s\S]*status IN \('accepted', 'declined', 'cancelled'\)/);
  assert.doesNotMatch(invitationQueries[1], /LIMIT 20/);

  language = "es";
  const spanish = renderToStaticMarkup(await page({ searchParams: Promise.resolve({}) }));
  assert.match(spanish, /Solicitudes de conexión pendientes/);
  assert.match(spanish, /Encontrar un Moment Maker/);
  assert.equal((spanish.match(/href="\/search"/g) ?? []).length, 1);
  assert.ok(spanish.indexOf("</h1>") < spanish.indexOf('href="/search"'));
  assert.ok(spanish.indexOf('href="/search"') < spanish.indexOf('id="requests-heading"'));
  assert.doesNotMatch(spanish, /Explora a las personas y familias conectadas con tu vida/);
  assert.match(spanish, /Directorio de Connected Lives/);
  assert.match(spanish, /Sender quiere conectar contigo/);
  assert.match((await pageModule.generateMetadata()).description, /Administra tus conexiones/);

  rows.splice(0, 2);
  language = "en";
  const withoutIncoming = renderToStaticMarkup(await page({ searchParams: Promise.resolve({}) }));
  assert.doesNotMatch(withoutIncoming, /requests-heading|Pending Connection Requests|You do not have any requests to review/);
  assert.ok(withoutIncoming.indexOf('href="/search"') < withoutIncoming.indexOf('id="directory"'));
  assert.match(withoutIncoming, /Directory: 1 existing connections/);
  assert.match(withoutIncoming, /Requests Sent/);
});

test("connection request control and action use the account language", async () => {
  const component = loadModule("app/moment-maker/[id]/connection-request-button.tsx", {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
    "@/app/actions/connected-lives": { sendConnectedLivesRequest: async () => ({}) },
  }).default;
  for (const [status, expected] of [
    ["none", /Añadir a Connected Lives™/], ["sent", /Solicitud enviada/],
    ["received", /Solicitud recibida · Revisar/], ["connected", /Conectados/],
  ]) {
    assert.match(renderToStaticMarkup(React.createElement(component, {
      profileUserId: "other", initialStatus: status, language: "es",
    })), expected);
  }
  assert.match(renderToStaticMarkup(React.createElement(component, {
    profileUserId: "other", initialStatus: "none", language: "en",
  })), /Add To Connected Lives™/);

  let status = "sent";
  let exists = true;
  const actions = loadModule("app/actions/connected-lives.ts", {
    "node:crypto": { randomUUID: () => "id" },
    "next/cache": { revalidatePath: () => {} },
    "@/lib/auth": { requireUser: async () => ({ id: "owner", displayName: "Owner", preferredLanguage: "es" }) },
    "@/lib/db": { getSql: () => async (strings) => strings.join("?").includes("FROM users")
      ? (exists ? [{ displayName: "Other" }] : []) : [{ status }] },
    "@/lib/connected-lives": relationships,
  });
  assert.equal((await actions.sendConnectedLivesRequest("")).error, "No se encontró este perfil de Moment Maker.");
  assert.equal((await actions.sendConnectedLivesRequest("owner")).error, "No puedes añadir tu propio perfil a Connected Lives™.");
  exists = false;
  assert.match((await actions.sendConnectedLivesRequest("other")).error, /no está disponible/);
  exists = true;
  assert.equal((await actions.sendConnectedLivesRequest("other")).message, "Se envió la solicitud de Connected Lives™.");
  status = "connected";
  assert.equal((await actions.sendConnectedLivesRequest("other")).message, "Ya están conectados.");
  status = "received";
  assert.match((await actions.sendConnectedLivesRequest("other")).message, /ya te ha enviado/);
  status = "none";
  assert.match((await actions.sendConnectedLivesRequest("other")).error, /No se pudo enviar/);
});

test("connected lives lists owned future-maker records with distinct routes", async () => {
  const futureMakers = [
    { id: "first", name: "First Person", relationship: "Grandchild", status: "awaiting-claim" },
    { id: "second/record", name: "Second Person", relationship: "Godchild", status: "claimed" },
  ];
  const sql = async (strings, ...values) => {
    const query = strings.join("?");
    if (query.includes("FROM future_moment_makers")) {
      assert.match(query, /owner_user_id = \? AND status <> 'archived'/);
      assert.equal(values[0], "owner");
      return futureMakers;
    }
    return [];
  };
  const page = loadModule("app/connected-lives/page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
    "@/lib/auth": { requireUser: async () => ({ id: "owner", preferredLanguage: "en" }) },
    "@/lib/db": { getSql: () => sql },
    "@/lib/connected-lives": relationships,
    "@/app/viewed-family-activity": { default: ({ children }) => children },
    "./connection-response": { default: () => null },
    "./directory": { default: () => null },
  }).default;
  const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve({}) }));
  const section = html.match(/<section[^>]*aria-labelledby="future-heading"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(section, /First Person[\s\S]*?href="\/future-moment-maker\/first"/);
  assert.match(section, /Second Person[\s\S]*?href="\/future-moment-maker\/second%2Frecord"/);
  assert.doesNotMatch(section, /href="\/future-moment-maker"/);
});

test("migration, shared tags, privacy and future-record authorization in disposable PostgreSQL", {
  skip: process.env.CONNECTED_LIVES_TEST_PGLITE ? false : "Set CONNECTED_LIVES_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CONNECTED_LIVES_TEST_PGLITE);
  const db = new PGlite();
  const bootstrap = new PGlite();
  try {
    const migrations = fs.readdirSync(path.join(root, "db", "migrations")).filter((file) => /^\d+_.+\.sql$/.test(file)).sort();
    for (const file of migrations.filter((file) => !file.startsWith("015_"))) {
      await db.exec(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"));
    }
    const now = "2026-01-01T00:00:00.000Z";
    for (const id of ["alice", "bob", "outsider"]) {
      await db.query(`INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
        VALUES ($1, $2, 'hash', $1, 'Person', $1, 'full-name', 'free', $3, $3)`, [id, `${id}@example.test`, now]);
    }
    await db.exec(`
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, relationship_type, status, created_at, updated_at)
        VALUES ('legacy', 'alice', 'outsider', 'outsider', 'Connected Life', 'family', 'accepted', '${now}', '${now}'),
               ('pending', 'alice', 'bob', 'bob', 'Connected Life', NULL, 'pending', '${now}', '${now}');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at) VALUES ('tree', 'alice', 'Family', '${now}', '${now}');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('tree', 'alice', 'owner', '${now}');
      INSERT INTO future_moment_makers (id, owner_user_id, legacy_tree_id, name, relationship, status, created_at, updated_at)
        VALUES ('future', 'alice', 'tree', 'Future Person', 'Grandchild', 'awaiting-claim', '${now}', '${now}');
    `);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "015_connected_lives_directory.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await bootstrap.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const schemaQuery = `SELECT table_name, column_name, data_type, is_nullable, column_default
      FROM information_schema.columns WHERE table_schema = 'public'
        AND (table_name = 'connected_lives_person_tags'
          OR (table_name = 'connected_lives' AND column_name IN ('accepted_at', 'relationship_subject_user_id')))
      ORDER BY table_name, column_name`;
    assert.deepEqual((await db.query(schemaQuery)).rows, (await bootstrap.query(schemaQuery)).rows);
    const legacy = (await db.query("SELECT relationship_type, accepted_at, relationship_subject_user_id FROM connected_lives WHERE id = 'legacy'")).rows[0];
    assert.equal(legacy.relationship_type, "family");
    assert.equal(legacy.accepted_at, null);
    assert.equal(legacy.relationship_subject_user_id, null);

    const sql = async (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(text, values)).rows;
    };
    sql.transaction = (queries) => Promise.all(queries);
    const legacyData = loadModule("lib/my-legacy-data.ts", {
      "server-only": {},
      "@/lib/db": { getSql: () => sql },
    });
    await db.exec("UPDATE users SET bio = 'Owner-only bio', discoverability = 'private' WHERE id = 'alice'");
    const ownerProfile = await legacyData.getLegacyProfile("alice");
    assert.equal(ownerProfile.bio, "Owner-only bio");
    assert.equal(ownerProfile.discoverability, "private");
    assert.equal((await legacyData.getLegacyProfile("bob")).bio, "");
    await assert.rejects(legacyData.getLegacyProfile("missing"), /profile could not be found/);
    assert.deepEqual(Array.from(await legacyData.getLegacyConnections("alice"), (row) => row.displayName), ["outsider"]);
    assert.deepEqual(Array.from(await legacyData.getLegacyConnections("bob")), []);
    assert.deepEqual(Array.from(await legacyData.getLegacyConnections("outsider"), (row) => row.displayName), ["alice"]);
    await db.exec("UPDATE users SET bio = '', discoverability = 'searchable' WHERE id = 'alice'");
    let currentUser = "bob";
    let sequence = 0;
    const deps = {
      "node:crypto": { randomUUID: () => `generated-${++sequence}` },
      "next/cache": { revalidatePath: () => {} },
      "@/lib/auth": { requireUser: async () => ({ id: currentUser, displayName: currentUser, preferredLanguage: "en" }) },
      "@/lib/db": { getSql: () => sql },
      "@/lib/connected-lives": relationships,
    };
    const actions = loadModule("app/actions/connected-lives.ts", deps);
    assert.equal((await actions.respondToConnectedLivesRequest({}, form({
      requestId: "pending", response: "accept", relationshipType: "parent",
    }))).status, "connected");
    const accepted = (await db.query("SELECT relationship_type, accepted_at, relationship_subject_user_id FROM connected_lives WHERE id = 'pending'")).rows[0];
    assert.equal(accepted.relationship_type, "parent");
    assert.equal(accepted.relationship_subject_user_id, "alice");
    assert.ok(accepted.accepted_at);
    assert.equal(relationships.relationshipForViewer("parent", accepted.relationship_subject_user_id, "bob"), "parent");
    assert.equal(relationships.relationshipForViewer("parent", accepted.relationship_subject_user_id, "alice"), "child");
    assert.ok((await actions.addConnectedLifeTag({}, form({ connectionId: "pending", subjectId: "alice", label: " Veteran " }))).message);
    assert.ok((await actions.addConnectedLifeTag({}, form({ connectionId: "pending", subjectId: "alice", label: "veteran" }))).error);
    assert.ok((await actions.addConnectedLifeTag({}, form({ connectionId: "pending", subjectId: "outsider", label: "Teacher" }))).error);
    const tag = (await db.query("SELECT id FROM connected_lives_person_tags WHERE connection_id = 'pending'")).rows[0];
    currentUser = "outsider";
    assert.ok((await actions.removeConnectedLifeTag({}, form({ tagId: tag.id }))).error);
    currentUser = "alice";
    assert.ok((await actions.addConnectedLifeTag({}, form({ connectionId: "pending", subjectId: "bob", label: "Teacher" }))).message);

    let captured;
    const pageDeps = {
      "react/jsx-runtime": jsxRuntime,
      "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
      "@/lib/auth": deps["@/lib/auth"],
      "@/lib/db": deps["@/lib/db"],
      "@/lib/connected-lives": relationships,
      "@/app/viewed-family-activity": { default: ({ children }) => children },
      "./connection-response": { default: () => null },
      "./directory": { default: (props) => { captured = props; return null; } },
    };
    const renderPage = loadModule("app/connected-lives/page.tsx", pageDeps).default;
    const page = () => renderPage({ searchParams: Promise.resolve({}) });
    await db.exec("UPDATE users SET birth_year = 1980, share_birthday = TRUE, public_profile_photo = FALSE, profile_photo_data = 'hidden' WHERE id = 'bob'");
    renderToStaticMarkup(await page());
    let bob = captured.connections.find((item) => item.id === "pending");
    assert.equal(bob.relationshipType, "child");
    assert.equal(bob.birthYear, null);
    assert.equal(bob.profilePhoto, null);
    assert.equal(bob.personTags[0].label, "Teacher");
    assert.equal(bob.ownTags[0].label, "Veteran");
    currentUser = "bob";
    renderToStaticMarkup(await page());
    const alice = captured.connections.find((item) => item.id === "pending");
    assert.equal(alice.relationshipType, "parent");
    assert.equal(alice.personTags[0].label, "Veteran");
    assert.equal(alice.ownTags[0].label, "Teacher");
    currentUser = "alice";
    await db.exec(`INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('tree', 'bob', 'member', '${now}')`);
    renderToStaticMarkup(await page());
    bob = captured.connections.find((item) => item.id === "pending");
    assert.equal(bob.birthYear, null);
    await db.exec("UPDATE users SET share_birthday_year = TRUE WHERE id = 'bob'");
    renderToStaticMarkup(await page());
    bob = captured.connections.find((item) => item.id === "pending");
    assert.equal(bob.birthYear, 1980);
    await db.exec("UPDATE users SET share_birthday = FALSE WHERE id = 'bob'");
    renderToStaticMarkup(await page());
    assert.equal(captured.connections.find((item) => item.id === "pending").birthYear, null);
    await db.exec("UPDATE users SET public_profile_photo = TRUE, discoverability = 'private' WHERE id = 'bob'");
    renderToStaticMarkup(await page());
    bob = captured.connections.find((item) => item.id === "pending");
    assert.equal(bob.profilePhoto, null);
    assert.equal(bob.profileVisible, false);

    const futureDeps = {
      "react/jsx-runtime": jsxRuntime,
      "next/link": pageDeps["next/link"],
      "next/navigation": { notFound: () => { throw new Error("not found"); } },
      "@/lib/auth": deps["@/lib/auth"], "@/lib/db": deps["@/lib/db"],
      "@/lib/moment-card-style": loadModule("lib/moment-card-style.ts", {}),
      "@/lib/request-language": { getRequestLanguage: async () => "en" },
      "@/lib/locales/future-record": loadModule("lib/locales/future-record.ts"),
    };
    const futurePage = loadModule("app/future-moment-maker/[id]/page.tsx", futureDeps).default;
    assert.match(renderToStaticMarkup(await futurePage({ params: Promise.resolve({ id: "future" }) })), /Future Person/);
    currentUser = "outsider";
    await assert.rejects(futurePage({ params: Promise.resolve({ id: "future" }) }), /not found/);
    currentUser = "alice";
    assert.ok((await actions.updateConnectedLivesRelationship({}, form({
      connectionId: "pending", relationshipType: "parent",
    }))).message);
    const updated = (await db.query("SELECT relationship_type, accepted_at, relationship_subject_user_id FROM connected_lives WHERE id = 'pending'")).rows[0];
    assert.equal(updated.relationship_subject_user_id, "bob");
    assert.equal(relationships.relationshipForViewer(updated.relationship_type, updated.relationship_subject_user_id, "alice"), "parent");
    assert.equal(relationships.relationshipForViewer(updated.relationship_type, updated.relationship_subject_user_id, "bob"), "child");
    assert.equal(String(updated.accepted_at), String(accepted.accepted_at));
    assert.ok((await actions.removeConnectedLifeTag({}, form({ tagId: tag.id }))).message);
    await db.exec("UPDATE connected_lives SET status = 'declined' WHERE id = 'pending'");
    assert.ok((await actions.addConnectedLifeTag({}, form({ connectionId: "pending", subjectId: "bob", label: "Veteran" }))).error);
  } finally {
    await db.close();
    await bootstrap.close();
  }
});
