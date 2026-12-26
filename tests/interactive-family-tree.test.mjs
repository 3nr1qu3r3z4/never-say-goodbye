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

function tree(language = "en") {
  const values = [];
  let index = 0;
  const ReactHooks = {
    ...React,
    useState(initial) {
      const current = index++;
      if (!(current in values)) values[current] = initial;
      return [values[current], (next) => { values[current] = typeof next === "function" ? next(values[current]) : next; }];
    },
    useMemo: (callback) => callback(),
    useRef: (initial) => ({ current: initial }),
    useEffect: () => {},
    useActionState: () => [{}, () => {}, false],
  };
  const Component = load("app/legacy-tree/interactive-family-tree.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: ReactHooks,
    "next/image": { default: (props) => React.createElement("img", props) },
    "@/app/actions/tree-relationships": { addTreeRelationship: () => {}, removeTreeRelationship: () => {}, updateLegacyTreeConnection: () => {} },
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
    treeId: "tree", owner: "member:owner", canEdit: true, language,
    people: [
      person("member:owner", "Owner"),
      person("member:partner", "Partner"),
      person("placeholder:partner-parent", "Parent", { badge: "placeholder" }),
      person("placeholder:first", "Same Name", { badge: "placeholder" }),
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
  function render() { index = 0; return Component(props); }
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
  return { render, nodes, button, card, text, props };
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
