import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
function load(file, dependencies = {}) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, require: (name) => {
    if (name === "@/lib/tree-identity-errors") return load("lib/tree-identity-errors.ts");
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  return exports;
}

const graph = load("lib/family-relationship-graph.ts");
const navigation = load("lib/legacy-tree-navigation.ts");
const layout = load("lib/legacy-tree-layout.ts");
const positions = load("lib/tree-positioning.ts");
const locale = load("lib/locales/legacy-tree.ts");
const labels = load("lib/legacy-tree-label.ts", { "./family-relationship-graph": graph, "./locales/legacy-tree": locale });

function tree(language = "en", isTreeOwner = true) {
  const values = [];
  let index = 0;
  let refIndex = 0;
  const modal = { opens: 0, showModal() { this.opens += 1; }, close() {} };
  const ReactHooks = {
    ...React,
    useState(initial) {
      const current = index++;
      if (!(current in values)) values[current] = initial;
      return [values[current], (next) => { values[current] = typeof next === "function" ? next(values[current]) : next; }];
    },
    useMemo: (callback) => callback(),
    useRef(initial) {
      const current = refIndex++;
      if (current === 0) return { current: { scrollLeft: 0, scrollTop: 0, clientWidth: 0, clientHeight: 0, focus() {} } };
      if (current === 2) return { current: modal };
      if (current === 3) return { current: { focus() {} } };
      return { current: initial };
    },
    useId: () => `test-id-${index++}`,
    useEffect: () => {},
    useActionState: () => [{}, () => {}, false],
  };
  const Component = load("app/legacy-tree/interactive-family-tree.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: ReactHooks,
    "next/image": { default: (props) => React.createElement("img", props) },
    "@/app/actions/tree-relationships": { addTreeRelationship: () => {}, removeTreeRelationship: () => {}, removeTreeMemberFromTree: () => {}, removeFamilyPlaceholderFromTree: () => {}, deleteTreePlaceholder: () => {}, deleteTreeHonoredLife: () => {}, updateLegacyTreeConnection: () => {} },
    "@/lib/legacy-tree-label": labels,
    "@/lib/legacy-tree-layout": layout,
    "@/lib/legacy-tree-navigation": navigation,
    "@/lib/tree-positioning": positions,
    "@/lib/locales/legacy-tree": locale,
  }).default;
  const person = (id, name, extra = {}) => ({
    id, name, photo: null, badge: null, legacyRelationship: "", legacyReference: null,
    detail: React.createElement("li", null, `Details: ${name}`), ...extra,
  });
  const props = {
    treeId: "tree", owner: "member:owner", canEdit: true, isTreeOwner, language,
    people: [
      person("member:owner", "Owner"),
      person("member:partner", "Partner"),
      person("placeholder:partner-parent", "Parent", { badge: "placeholder" }),
      person("placeholder:first", "Same Name", { badge: "placeholder", canPermanentlyDeletePlaceholder: true }),
      person("placeholder:second", "Same Name", { badge: "placeholder" }),
      person("placeholder:grandchild", "Grandchild", { badge: "placeholder" }),
    ],
    relationships: [
      { kind: "partner", from: "member:owner", to: "member:partner", id: null },
      { kind: "parent", from: "placeholder:partner-parent", to: "member:partner", id: null },
      { kind: "parent", from: "member:owner", to: "placeholder:first", id: "first" },
      { kind: "parent", from: "member:partner", to: "placeholder:second", id: "second" },
      { kind: "parent", from: "placeholder:first", to: "placeholder:grandchild", id: "grandchild" },
    ],
  };
  function render() { index = 0; refIndex = 0; return Component(props); }
  function nodes(node = render()) {
    if (!React.isValidElement(node)) return [];
    return [node, ...React.Children.toArray(node.props.children).flatMap(nodes)];
  }
  function text(node) {
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (!React.isValidElement(node)) return "";
    return React.Children.toArray(node.props.children).map(text).join("");
  }
  function button(label) {
    const result = nodes().find((node) => node.type === "button" && text(node) === label);
    assert.ok(result, `Missing button ${label}`);
    return result;
  }
  function card(name, occurrence = 0) {
    const articles = nodes().filter((node) => node.type === "article" && text(node).includes(name));
    assert.ok(articles[occurrence], `Missing card ${name}`);
    return nodes(articles[occurrence]).find((node) => node.type === "button");
  }
  return { render, nodes, button, card, text, props, modal };
}

test("placeholder labels precede names and exclude members, honored lives, and anonymous former members", () => {
  for (const language of ["en", "es"]) {
    const t = tree(language);
    const prototype = t.props.people[0];
    t.props.people.push(
      { ...prototype, id: "member:claimed", name: "Claimed" },
      { ...prototype, id: "placeholder:honored", name: "Remembered", badge: "honored" },
      { ...prototype, id: "placeholder:anonymous", name: "Former Member", badge: "placeholder", anonymized: true },
      { ...prototype, id: "placeholder:unplaced", name: "Unplaced", badge: "placeholder" },
    );
    for (const id of ["member:claimed", "placeholder:honored", "placeholder:anonymous"]) {
      t.props.relationships.push({ kind: "parent", from: "member:owner", to: id, id: null });
    }

    for (const occurrence of [0, 1]) {
      const card = renderToStaticMarkup(t.card("Same Name", occurrence));
      assert.match(card, />Placeholder<\/span><span[^>]*>Same Name<\/span>/);
      assert.equal((card.match(/>Placeholder<\/span>/g) ?? []).length, 1);
    }
    for (const name of ["Owner", "Claimed", "Remembered", "Former Member"]) {
      assert.doesNotMatch(renderToStaticMarkup(t.card(name)), /Placeholder/);
    }
    assert.match(renderToStaticMarkup(t.card("Remembered")), /Honored Life™/);
    const unplaced = t.nodes().find((node) => node.type === "button" && t.text(node).includes("Unplaced"));
    assert.ok(unplaced);
    assert.match(renderToStaticMarkup(unplaced), />Placeholder<\/span>Unplaced/);
  }
});

test("tree navigation uses recorded parentage and supports focusing and generation views", () => {
  const t = tree();
  let html = renderToStaticMarkup(t.render());
  assert.equal((html.match(/<path /g) ?? []).length, 4);
  assert.equal((html.match(/<line /g) ?? []).length, 1);
  assert.match(html, /Generation View/);
  t.card("Same Name", 0).props.onClick();
  const details = renderToStaticMarkup(t.render());
  assert.match(details, /Details: Same Name/);
  assert.match(details, /Edit recorded relationship/);
  assert.match(details, /Who is this person related to\?/);
  assert.match(details, /How are they related\?/);
  t.button("Focus Tree Here").props.onClick();
  html = renderToStaticMarkup(t.render());
  assert.match(html, /Return to My Tree/);
  const selector = t.nodes().find((node) => node.type === "select" && node.props.value === "all");
  selector.props.onChange({ target: { value: "one-back" } });
  html = renderToStaticMarkup(t.render());
  assert.match(html, />Owner</);
  assert.doesNotMatch(html, />Grandchild</);
  t.button("Return to My Tree").props.onClick();
  assert.doesNotMatch(renderToStaticMarkup(t.render()), /Return to My Tree/);
});

test("person details keep connection management inside the collapsed editor", () => {
  for (const id of ["placeholder:first", "member:owner", "placeholder:anonymous"]) {
    const t = tree();
    if (id === "placeholder:anonymous") {
      t.props.people.push({
        ...t.props.people[0], id, name: "Former Member", anonymized: true,
      });
      t.props.relationships.push({ kind: "parent", from: id, to: "member:owner", id: null });
    }
    const person = t.props.people.find((item) => item.id === id);
    t.card(person.name, id === "placeholder:first" ? 0 : undefined).props.onClick();
    const section = t.nodes().find((node) => node.type === "section" && node.props["aria-label"] === person.name);
    const editor = t.nodes(section).find((node) => node.type === "details");
    assert.ok(editor);
    assert.ok(!editor.props.open);
    const addForm = t.nodes(editor).find((node) => node.type === "form" &&
      t.nodes(node).some((child) => child.type === "select" && child.props.name === "relation"));
    assert.ok(addForm);
    assert.equal(t.nodes(section).filter((node) => node.type === "select" && node.props.name === "relation").length, 1);
    if (id === "placeholder:first") {
      assert.match(renderToStaticMarkup(editor), /Edit recorded relationship/);
      assert.ok(t.nodes(editor).some((node) => node.type === "select" && node.props.name === "relationship"));
      assert.match(renderToStaticMarkup(section), /Recorded connections/);
      assert.match(renderToStaticMarkup(section), /Focus Tree Here/);
      assert.match(renderToStaticMarkup(section), /Delete/);
      assert.match(renderToStaticMarkup(section), /Close/);
    }
  }
});

test("tree labels show the selected relationship and its reference person", () => {
  for (const [language, expected] of [["en", "Sister of Partner"], ["es", "Hermana de Partner"]]) {
    const t = tree(language);
    t.props.people.push({
      ...t.props.people[0], id: "member:sister", name: "Sister Person",
      legacyRelationship: "Sister", legacyReference: "member:partner",
    });
    t.props.relationships.push({ kind: "sibling", from: "member:sister", to: "member:partner", id: null });
    assert.ok(renderToStaticMarkup(t.card("Sister Person")).includes(expected));
    t.card("Sister Person").props.onClick();
    assert.ok(renderToStaticMarkup(t.render()).includes(expected));
  }
});

test("tree labels use recorded owner relationships and do not guess a missing reference", () => {
  const t = tree();
  t.props.people.push(
    { ...t.props.people[0], id: "member:daughter", name: "Daughter Person", legacyRelationship: "Daughter", legacyReference: "member:owner" },
    { ...t.props.people[0], id: "member:unknown", name: "Unknown Person", legacyRelationship: "Sister", legacyReference: "member:missing" },
  );
  t.props.relationships.push({ kind: "parent", from: "member:owner", to: "member:daughter", id: null });
  assert.match(renderToStaticMarkup(t.card("Daughter Person")), />Daughter<\/span>/);
  assert.equal(labels.ownerRelationshipLabel(t.props.people.at(-1), "member:owner", [], "en", new Map()), "Family member");
});

test("an unavailable relationship stays unpositioned until a reference is chosen", () => {
  const t = tree();
  t.props.people.push({
    ...t.props.people[0], id: "placeholder:review", name: "Needs Review", badge: "placeholder",
    legacyRelationship: "Grandmother", legacyReference: null, legacyReferenceUnavailable: true,
  });
  const unpositioned = t.nodes().find((node) => node.type === "button" && t.text(node).includes("Needs Review"));
  assert.ok(unpositioned);
  assert.match(t.text(unpositioned), /Grandmother · relationship needs review/);
  unpositioned.props.onClick();
  const selector = t.nodes().find((node) => node.type === "select" && node.props.name === "relatedTo");
  assert.equal(selector.props.defaultValue, "");
  const people = [
    { kind: "member", data: { id: "owner" }, name: "Owner", isOwner: true, relationship: "" },
    { kind: "placeholder", data: { id: "review", lineReferenceUnavailable: true }, name: "Needs Review", isOwner: false, relationship: "Mother" },
  ];
  assert.equal(positions.orderTreePeople(people).unpositioned[0].name, "Needs Review");
  assert.equal(positions.treePositioningReference(people[1], "member:owner"), null);
});

test("collapsing branches and hiding a family side never hide the central children", () => {
  const t = tree();
  t.card("Same Name", 0).props.onClick();
  const collapse = t.nodes().find((node) => node.type === "button" && t.text(node).startsWith("Collapse branch"));
  assert.ok(collapse);
  collapse.props.onClick();
  assert.ok(!t.nodes().some((node) => node.type === "article" && t.text(node).includes("Grandchild")));
  const expand = t.nodes().find((node) => node.type === "button" && t.text(node).startsWith("Expand branch"));
  expand.props.onClick();
  assert.ok(t.nodes().some((node) => node.type === "article" && t.text(node).includes("Grandchild")));
  t.button("Hide Partner's Family").props.onClick();
  assert.ok(!t.nodes().some((node) => node.type === "article" && t.text(node).startsWith("Parent")));
  assert.equal(t.nodes().filter((node) => node.type === "article" && t.text(node).includes("Same Name")).length, 2);
});

test("selected non-owner account members have a warned, tree-only removal control", () => {
  const admin = tree();
  admin.card("Partner").props.onClick();
  let html = renderToStaticMarkup(admin.render());
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, />Delete</);
  assert.match(html, /Remove from Legacy Tree/);
  assert.match(html, /does not delete their account or separate Connected Lives connection/);
  assert.match(html, /Remove this account from the Legacy Tree\?/);
  assert.doesNotMatch(html, /Permanently delete Family Placeholder/);
  admin.button("Delete").props.onClick();
  assert.equal(admin.modal.opens, 1);

  const owner = tree();
  owner.card("Owner").props.onClick();
  html = renderToStaticMarkup(owner.render());
  assert.doesNotMatch(html, /Confirm removal from Legacy Tree/);
});

test("tree owners can detach placeholders and permanently delete only their own placeholders", () => {
  const created = tree();
  created.props.people.find((person) => person.id === "placeholder:first").name = "Created Placeholder";
  created.props.people.find((person) => person.id === "placeholder:second").name = "Other Placeholder";
  created.card("Created Placeholder").props.onClick();
  let html = renderToStaticMarkup(created.render());
  assert.match(html, /Choose what to do with this placeholder/);
  assert.match(html, />Delete</);
  assert.match(html, /Remove from Legacy Tree/);
  assert.match(html, /placeholder, any attached Honored Life, tree milestones, and linked Moments remain saved/);
  assert.match(html, /Permanently delete Family Placeholder/);
  assert.match(html, /Honored Life is preserved separately/);

  const notCreated = tree();
  notCreated.props.people.find((person) => person.id === "placeholder:first").name = "Created Placeholder";
  notCreated.props.people.find((person) => person.id === "placeholder:second").name = "Other Placeholder";
  notCreated.card("Other Placeholder").props.onClick();
  html = renderToStaticMarkup(notCreated.render());
  assert.match(html, /Remove from Legacy Tree/);
  assert.match(html, /Remove this placeholder from the Legacy Tree\?/);
  assert.match(html, /only its creator can permanently delete it/);
  assert.doesNotMatch(html, /Choose whether to detach this placeholder/);
  assert.doesNotMatch(html, /Permanently delete Family Placeholder/);

  const admin = tree("en", false);
  admin.props.people.find((person) => person.id === "placeholder:first").name = "Created Placeholder";
  admin.card("Created Placeholder").props.onClick();
  html = renderToStaticMarkup(admin.render());
  assert.doesNotMatch(html, /Remove from Legacy Tree|Permanently delete Family Placeholder/);
});

test("tree owners can delete their own Honored Life without deleting another person's placeholder", () => {
  const t = tree();
  const person = t.props.people.find((item) => item.id === "placeholder:second");
  person.badge = "honored";
  person.canPermanentlyDeleteHonoredLife = true;
  t.card("Same Name", 1).props.onClick();
  const html = renderToStaticMarkup(t.render());
  assert.match(html, /Permanently delete Honored Life/);
  assert.match(html, /The Family Placeholder, its tree connections, and other people/);
  assert.doesNotMatch(html, /Permanently delete Family Placeholder/);

  const other = tree();
  other.props.people.find((item) => item.id === "placeholder:second").badge = "honored";
  other.card("Same Name", 1).props.onClick();
  assert.doesNotMatch(renderToStaticMarkup(other.render()), /Permanently delete Honored Life/);
});

test("tree member removal is authorized and preserves the account and Connected Lives", async () => {
  const calls = [];
  const revalidated = [];
  const actions = load("app/actions/tree-relationships.ts", {
    "node:crypto": { randomUUID: () => "unused" },
    "next/cache": { revalidatePath: (path) => revalidated.push(path) },
    "@/lib/auth": { getCurrentUser: async () => ({ id: "owner" }) },
    "@/lib/db": {
      getSql: () => async (strings, ...values) => {
        calls.push({ text: strings.join("?"), values });
        return [{ removed: true }];
      },
    },
  });
  const formData = new FormData();
  formData.set("treeId", "tree");
  formData.set("person", "member:healoha");

  const result = await actions.removeTreeMemberFromTree({}, formData);
  assert.match(result.success, /account and Connected Lives connection remain/);
  assert.match(calls[0].text, /actor\.role IN \('owner', 'admin'\)/);
  assert.match(calls[0].text, /target\.user_id <> tree\.owner_user_id/);
  assert.match(calls[0].text, /DELETE FROM legacy_tree_members/);
  assert.match(calls[0].text, /clear_member_references/);
  assert.match(calls[0].text, /reset_anchor/);
  assert.doesNotMatch(calls[0].text, /DELETE FROM (users|connected_lives)/);
  assert.ok(calls[0].values.includes("owner"));
  assert.ok(calls[0].values.includes("healoha"));
  assert.ok(calls[0].values.includes("tree"));
  assert.deepEqual(revalidated, [
    "/legacy-tree",
    "/family-calendar",
    "/connected-lives",
    "/moments",
    "/moments-for-us",
    "/dashboard",
    "/create-moment",
  ]);
});

test("placeholder removal detaches without deleting its record or related content", async () => {
  let queries;
  const revalidated = [];
  const sql = (strings, ...values) => ({ text: strings.join("?"), values });
  sql.transaction = async (statements) => {
    queries = statements;
    return statements.map((_, index) => index === statements.length - 1 ? [{ id: "placeholder" }] : []);
  };
  const actions = load("app/actions/tree-relationships.ts", {
    "node:crypto": { randomUUID: () => "unused" },
    "next/cache": { revalidatePath: (path) => revalidated.push(path) },
    "@/lib/auth": { getCurrentUser: async () => ({ id: "owner" }) },
    "@/lib/db": { getSql: () => sql },
  });
  const formData = new FormData();
  formData.set("treeId", "tree");
  formData.set("person", "placeholder:created");

  const result = await actions.removeFamilyPlaceholderFromTree({}, formData);
  const finalQuery = queries[queries.length - 1].text;
  assert.match(finalQuery, /UPDATE family_placeholders AS target/);
  assert.match(finalQuery, /legacy_tree_id = NULL/);
  assert.doesNotMatch(finalQuery, /DELETE FROM/);
  assert.match(result.success, /Honored Life, milestones, and linked Moments remain saved/);
  assert.deepEqual(revalidated, [
    "/legacy-tree",
    "/family-calendar",
    "/honored-lives",
    "/moments-for-us",
    "/dashboard",
    "/create-moment",
    "/cannot-open-until",
  ]);
});

test("permanent placeholder deletion is owner-and-creator gated", async () => {
  let queries;
  const sql = (strings, ...values) => ({ text: strings.join("?"), values });
  sql.transaction = async (statements) => {
    queries = statements;
    return statements.map((_, index) => index === statements.length - 1 ? [{ id: "placeholder" }] : []);
  };
  const actions = load("app/actions/tree-relationships.ts", {
    "node:crypto": { randomUUID: () => "unused" },
    "next/cache": { revalidatePath: () => {} },
    "@/lib/auth": { getCurrentUser: async () => ({ id: "owner" }) },
    "@/lib/db": { getSql: () => sql },
  });
  const formData = new FormData();
  formData.set("treeId", "tree");
  formData.set("person", "placeholder:created");

  const result = await actions.deleteTreePlaceholder({}, formData);
  assert.match(queries[1].text, /tree\.owner_user_id = \?/);
  assert.match(queries[1].text, /target\.created_by_user_id = \?/);
  assert.doesNotMatch(queries.map((query) => query.text).join("\n"), /contributor_user_id/);
  assert.match(queries[queries.length - 1].text, /DELETE FROM family_placeholders AS target/);
  assert.match(queries[queries.length - 1].text, /target\.created_by_user_id = \?/);
  assert.doesNotMatch(queries.map((query) => query.text).join("\n"), /DELETE FROM (users|connected_lives)/);
  assert.match(result.success, /Honored Life is preserved separately/);
});

test("Spanish tree controls and explicit identity choices remain distinct", () => {
  const t = tree("es");
  t.card("Owner").props.onClick();
  const html = renderToStaticMarkup(t.render());
  assert.match(html, /Centrar el árbol aquí|¿Con quién está relacionada esta persona\?/);
  assert.match(html, /Toda la familia/);
  const choices = t.nodes().filter((node) => node.type === "option" && String(node.props.value).startsWith("placeholder:"));
  assert.ok(choices.some((node) => node.props.value === "placeholder:first"));
  assert.ok(choices.some((node) => node.props.value === "placeholder:second"));
});
