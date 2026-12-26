import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, "lib", "family-relationship-graph.ts"), "utf8");
const graph = {};
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText, { exports: graph });
const navigationSource = fs.readFileSync(path.join(root, "lib", "legacy-tree-navigation.ts"), "utf8");
const navigation = {};
vm.runInNewContext(ts.transpileModule(navigationSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText, {
  exports: navigation,
  require: (name) => {
    if (name === "./family-relationship-graph") return graph;
    throw new Error(`Unexpected import: ${name}`);
  },
});
const layoutSource = fs.readFileSync(path.join(root, "lib", "legacy-tree-layout.ts"), "utf8");
const layout = {};
vm.runInNewContext(ts.transpileModule(layoutSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText, { exports: layout });

test("multiple explicit parents and partners preserve blended-family ancestry", () => {
  const people = new Set(["owner", "partner", "former", "mother", "child1", "child2", "child3", "child4", "child5"]);
  const edges = [
    { kind: "partner", from: "owner", to: "partner" },
    { kind: "parent", from: "mother", to: "partner" },
    { kind: "parent", from: "owner", to: "child1" },
    { kind: "parent", from: "former", to: "child1" },
    { kind: "parent", from: "partner", to: "child2" },
    ...["child3", "child4", "child5"].map((to) => ({ kind: "parent", from: "owner", to })),
  ];
  assert.equal(graph.validateFamilyRelationship(people, edges, { kind: "parent", from: "partner", to: "child1" }), null);
  assert.equal(graph.validateFamilyRelationship(people, edges, { kind: "parent", from: "child1", to: "owner" }), "ancestry-cycle");
  assert.equal(graph.validateFamilyRelationship(people, edges, { kind: "partner", from: "partner", to: "owner" }), "duplicate");
  assert.equal(graph.validateFamilyRelationship(people, edges, { kind: "parent", from: "owner", to: "owner" }), "same-person");
  assert.equal(graph.validateFamilyRelationship(people, edges, { kind: "parent", from: "owner", to: "unknown" }), "missing-person");
  assert.equal(graph.relationshipToOwner(edges, "owner", "mother").kind, "parent-in-law");
  assert.equal(graph.relationshipToOwner(edges, "owner", "child1").kind, "descendant");
  assert.equal(graph.relationshipToOwner(edges, "owner", "child2").kind, "family");
  const generations = graph.familyGenerations(people, edges, "partner").generations;
  assert.equal(generations.get("mother"), 1);
  assert.equal(generations.get("child2"), -1);
  assert.equal(generations.get("owner"), 0);
});

test("extended relationships are based on recorded ancestry", () => {
  const edges = [
    { kind: "parent", from: "great", to: "grand" },
    { kind: "parent", from: "grand", to: "parent" },
    { kind: "parent", from: "grand", to: "aunt" },
    { kind: "parent", from: "parent", to: "owner" },
    { kind: "parent", from: "aunt", to: "cousin" },
    { kind: "parent", from: "cousin", to: "cousin-child" },
  ];
  const relation = (person) => JSON.parse(JSON.stringify(graph.relationshipToOwner(edges, "owner", person)));
  assert.deepEqual(relation("great"), { kind: "ancestor", generations: 3 });
  assert.deepEqual(relation("aunt"), { kind: "aunt-uncle", greats: 0 });
  assert.deepEqual(relation("cousin"), { kind: "cousin", degree: 1, removed: 0 });
  assert.deepEqual(relation("cousin-child"), { kind: "cousin", degree: 1, removed: 1 });
  const withExplicitSiblings = [
    { kind: "parent", from: "parent", to: "owner" },
    { kind: "sibling", from: "parent", to: "aunt" },
    { kind: "parent", from: "aunt", to: "cousin" },
  ];
  assert.equal(graph.relationshipToOwner(withExplicitSiblings, "owner", "aunt").kind, "aunt-uncle");
  assert.equal(graph.relationshipToOwner(withExplicitSiblings, "owner", "cousin").kind, "cousin");
});

test("people with identical display names remain distinct across generations", () => {
  const people = [
    { id: "member:owner", name: "Same Name" },
    { id: "placeholder:grandfather", name: "Same Name" },
    { id: "placeholder:uncle", name: "Same Name" },
    { id: "placeholder:parent", name: "Parent" },
  ];
  const edges = [
    { kind: "parent", from: "placeholder:grandfather", to: "placeholder:parent" },
    { kind: "parent", from: "placeholder:grandfather", to: "placeholder:uncle" },
    { kind: "parent", from: "placeholder:parent", to: "member:owner" },
  ];
  const ids = new Set(people.map((person) => person.id));
  assert.equal(ids.size, 4);
  assert.equal(graph.relationshipToOwner(edges, "member:owner", "placeholder:grandfather").kind, "ancestor");
  assert.equal(graph.relationshipToOwner(edges, "member:owner", "placeholder:uncle").kind, "aunt-uncle");
  const generations = graph.familyGenerations(ids, edges, "member:owner").generations;
  assert.equal(generations.get("member:owner"), 0);
  assert.equal(generations.get("placeholder:uncle"), 1);
  assert.equal(generations.get("placeholder:grandfather"), 2);
});

test("generation calculation handles hundreds of relatives and identifies contradictory paths", () => {
  const people = new Set(["owner"]);
  const edges = [];
  for (let index = 0; index < 350; index++) {
    const id = `person-${index}`;
    people.add(id);
    edges.push({ kind: "parent", from: index === 0 ? "owner" : `person-${index - 1}`, to: id });
  }
  const result = graph.familyGenerations(people, edges, "owner");
  assert.equal(result.generations.size, 351);
  assert.equal(result.generations.get("person-349"), -350);
  assert.equal(result.conflicts.size, 0);
  edges.push({ kind: "partner", from: "owner", to: "person-1" });
  assert.ok(graph.familyGenerations(people, edges, "owner").conflicts.size > 0);
});

test("generation filters follow focus and branch collapse keeps alternate connections visible", () => {
  const people = new Set(["owner", "partner", "parent", "grandparent", "child", "grandchild", "unconnected"]);
  const edges = [
    { kind: "partner", from: "owner", to: "partner" },
    { kind: "parent", from: "parent", to: "owner" },
    { kind: "parent", from: "grandparent", to: "parent" },
    { kind: "parent", from: "owner", to: "child" },
    { kind: "parent", from: "partner", to: "child" },
    { kind: "parent", from: "child", to: "grandchild" },
  ];
  const two = navigation.treeNavigation(people, edges, "owner", "two-each", new Set());
  assert.equal(two.visible.size, 6);
  assert.ok(two.unpositioned.has("unconnected"));
  const focused = navigation.treeNavigation(people, edges, "child", "one-back", new Set());
  assert.ok(focused.visible.has("child"));
  assert.ok(focused.visible.has("owner"));
  assert.ok(focused.visible.has("partner"));
  assert.ok(!focused.visible.has("parent"));
  assert.ok(!focused.visible.has("grandchild"));
  const collapsed = navigation.treeNavigation(people, edges, "owner", "all", new Set(["parent"]));
  assert.ok(collapsed.visible.has("parent"));
  assert.ok(!collapsed.visible.has("grandparent"));
  assert.equal(navigation.hiddenBranchCount(people, edges, "owner", "parent"), 1);
  assert.equal(navigation.hiddenBranchCount(people, edges, "owner", "partner"), 0);
  assert.ok(collapsed.unpositioned.has("unconnected"));
  const links = [{ person: "unconnected", reference: "parent", generation: 2 }];
  const legacy = navigation.treeNavigation(people, edges, "parent", "all", new Set(), links);
  assert.equal(legacy.generations.get("unconnected"), 2);
  assert.equal(navigation.hiddenBranchCount(people, edges, "owner", "parent", links), 2);
  const legacyOnly = navigation.treeNavigation(new Set(["owner", "grandparent"]), [], "owner", "all", new Set(), [
    { person: "grandparent", reference: "owner", generation: 2 },
  ]);
  assert.ok(legacyOnly.visible.has("grandparent"));
});

test("generation views prefer the nearest connection and flag equally close conflicts", () => {
  const people = new Set(["owner", "parent", "aunt", "partner", "ambiguous", "descendant"]);
  const edges = [
    { kind: "parent", from: "parent", to: "owner" },
    { kind: "sibling", from: "parent", to: "aunt" },
    { kind: "parent", from: "aunt", to: "partner" },
    { kind: "partner", from: "owner", to: "partner" },
    { kind: "sibling", from: "owner", to: "ambiguous" },
    { kind: "parent", from: "ambiguous", to: "owner" },
    { kind: "parent", from: "ambiguous", to: "descendant" },
  ];
  const result = navigation.treeNavigation(people, edges, "owner", "all", new Set());
  assert.equal(result.generations.get("partner"), 0);
  assert.ok(result.visible.has("partner"));
  assert.ok(result.unpositioned.has("ambiguous"));
  assert.ok(result.unpositioned.has("descendant"));
  assert.ok(result.visible.has("owner"));
});

test("family-side filters preserve the central household and stop at extended spouses", () => {
  const edges = [
    { kind: "partner", from: "owner", to: "partner" },
    { kind: "parent", from: "parent", to: "owner" },
    { kind: "parent", from: "partner-parent", to: "partner" },
    { kind: "parent", from: "owner", to: "child" },
    { kind: "sibling", from: "parent", to: "aunt" },
    { kind: "parent", from: "aunt", to: "cousin" },
    { kind: "partner", from: "cousin", to: "cousin-partner" },
    { kind: "parent", from: "cousin-partner-parent", to: "cousin-partner" },
  ];
  const sides = navigation.treeFamilySides("owner", edges, [{ person: "partner-grandparent", reference: "partner", generation: 2 }]);
  for (const id of ["parent", "aunt", "cousin", "cousin-partner"]) assert.ok(sides.owner.has(id));
  assert.ok(sides.partner.has("partner-parent"));
  assert.ok(sides.partner.has("partner-grandparent"));
  for (const id of ["owner", "partner", "child", "cousin-partner-parent"]) {
    assert.ok(!sides.owner.has(id));
    assert.ok(!sides.partner.has(id));
  }
});

test("layout keeps each family history on its own side of the central couple", () => {
  const people = ["owner", "partner", "owner-cousin", "partner-cousin"].map((id) => ({ id, name: id, generation: 0 }));
  const edges = [
    { kind: "partner", from: "owner", to: "partner" },
    { kind: "parent", from: "owner-parent", to: "owner" },
    { kind: "sibling", from: "owner-parent", to: "owner-aunt" },
    { kind: "parent", from: "owner-aunt", to: "owner-cousin" },
    { kind: "parent", from: "partner-parent", to: "partner" },
    { kind: "sibling", from: "partner-parent", to: "partner-aunt" },
    { kind: "parent", from: "partner-aunt", to: "partner-cousin" },
  ];
  const result = layout.layoutFamilyTree(people, edges, "owner", [], navigation.treeFamilySides("owner", edges));
  assert.ok(result.positions.get("owner-cousin").x < result.positions.get("owner").x);
  assert.ok(result.positions.get("owner").x < result.positions.get("partner").x);
  assert.ok(result.positions.get("partner").x < result.positions.get("partner-cousin").x);
});

test("adaptive layout aligns a partner's parent and keeps large generations nonoverlapping", () => {
  const people = [
    { id: "owner", name: "Owner", generation: 0 },
    { id: "partner", name: "Partner", generation: 0 },
    { id: "partner-parent", name: "Parent", generation: 1 },
    ...Array.from({ length: 350 }, (_, index) => ({ id: `child-${index}`, name: "Same Name", generation: -1 })),
  ];
  const edges = [
    { kind: "partner", from: "owner", to: "partner" },
    { kind: "parent", from: "partner-parent", to: "partner" },
    ...people.slice(3).map((person, index) => ({ kind: "parent", from: index % 2 ? "owner" : "partner", to: person.id })),
  ];
  const result = layout.layoutFamilyTree(people, edges, "owner");
  assert.equal(result.positions.get("partner-parent").x, result.positions.get("partner").x);
  const rows = new Map();
  for (const person of people.slice(3)) {
    const point = result.positions.get(person.id);
    const row = rows.get(point.y) ?? [];
    row.push(point.x);
    rows.set(point.y, row);
  }
  assert.ok(rows.size > 1);
  assert.ok(result.width < 4500);
  for (const row of rows.values()) {
    row.sort((a, b) => a - b);
    for (let index = 1; index < row.length; index++) assert.ok(row[index] - row[index - 1] >= layout.treeCardWidth);
  }
  assert.equal(result.positions.size, people.length);
  const parent = result.positions.get("owner");
  const distantChild = result.positions.get("child-349");
  assert.ok(distantChild.y - parent.y > layout.treeRowHeight);
  const detour = result.width + 12;
  assert.match(layout.treeParentPath(parent, distantChild, detour), new RegExp(`H ${detour} V ${distantChild.y - 8} H`));
});

test("a large extended branch does not separate the central couple from their children", () => {
  const people = [
    { id: "owner", name: "Owner", generation: 0 },
    { id: "partner", name: "Partner", generation: 0 },
    { id: "parent", name: "Parent", generation: 1 },
    { id: "aunt", name: "Aunt", generation: 1 },
    ...Array.from({ length: 5 }, (_, i) => ({ id: `child-${i}`, name: `Child ${i}`, generation: -1 })),
    ...Array.from({ length: 80 }, (_, i) => ({ id: `cousin-${i}`, name: `Cousin ${i}`, generation: 0 })),
  ];
  const edges = [
    { kind: "partner", from: "owner", to: "partner" },
    { kind: "parent", from: "parent", to: "partner" },
    { kind: "sibling", from: "parent", to: "aunt" },
    ...people.filter((person) => person.id.startsWith("child-")).map((person) => ({ kind: "parent", from: "owner", to: person.id })),
    ...people.filter((person) => person.id.startsWith("cousin-")).map((person) => ({ kind: "parent", from: "aunt", to: person.id })),
  ];
  const result = layout.layoutFamilyTree(people, edges, "owner", [], navigation.treeFamilySides("owner", edges));
  const owner = result.positions.get("owner");
  assert.equal(result.positions.get("partner").y, owner.y);
  for (const person of people.filter((item) => item.id.startsWith("child-"))) {
    assert.equal(result.positions.get(person.id).y, owner.y + layout.treeRowHeight);
  }
  const points = [...result.positions.values()];
  for (let i = 0; i < points.length; i++) {
    for (let j = 0; j < i; j++) {
      assert.ok(Math.abs(points[i].x - points[j].x) >= layout.treeCardWidth || Math.abs(points[i].y - points[j].y) >= layout.treeCardHeight);
    }
  }
});

test("relationship migration preserves legacy data and enforces graph integrity", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    const files = fs.readdirSync(path.join(root, "db", "migrations")).filter((file) => /^\d+_.+\.sql$/.test(file)).sort();
    for (const file of files.filter((file) => file < "078_")) {
      await db.exec(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"));
    }
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Same', 'Name', 'Same Name', 'full-name', 'free', '2026', '2026');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at) VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('tree', 'owner', 'owner', '2026');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('child', 'tree', 'owner', 'Child', 'Family Member', '2026', '2026'),
             ('grandchild', 'tree', 'owner', 'Grandchild', 'Family Member', '2026', '2026'),
             ('legacy', 'tree', 'owner', 'Legacy Child', 'Child', '2026', '2026'),
             ('same-grandfather', 'tree', 'owner', 'Same Name', 'Family Member', '2026', '2026'),
             ('same-uncle', 'tree', 'owner', 'Same Name', 'Family Member', '2026', '2026');
    `);
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "078_legacy_tree_relationships.sql"), "utf8"));
    assert.equal((await db.query("SELECT count(*)::int AS count FROM family_placeholders")).rows[0].count, 5);
    const sameName = await db.query("SELECT id FROM family_placeholders WHERE name = 'Same Name' ORDER BY id");
    assert.deepEqual(sameName.rows.map((row) => row.id), ["same-grandfather", "same-uncle"]);
    const insert = (id, fromKind, fromId, kind, toKind, toId) => db.query(
      "INSERT INTO legacy_tree_relationships VALUES ($1, 'tree', $2, $3, $4, $5, $6)",
      [id, fromKind, fromId, kind, toKind, toId],
    );
    await insert("one", "member", "owner", "parent", "placeholder", "child");
    await insert("two", "placeholder", "child", "parent", "placeholder", "grandchild");
    await insert("same-name", "placeholder", "same-grandfather", "parent", "placeholder", "same-uncle");
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "078_legacy_tree_relationships.sql"), "utf8"));
    assert.equal((await db.query("SELECT count(*)::int AS count FROM legacy_tree_relationships")).rows[0].count, 3);
    await db.exec(`
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('hidden', 'tree', 'owner', 'Hidden', 'Family Member', '2026', '2026');
      INSERT INTO honored_lives (id, family_placeholder_id, show_on_tree) VALUES ('honored-hidden', 'hidden', FALSE);
      INSERT INTO future_moment_makers (id, owner_user_id, legacy_tree_id, name, relationship, created_at, updated_at)
      VALUES ('future', 'owner', 'tree', 'Future', 'Family Member', '2026', '2026');
    `);
    await assert.rejects(insert("hidden-edge", "member", "owner", "parent", "placeholder", "hidden"), /belong to this tree/);
    await insert("future-edge", "member", "owner", "parent", "future", "future");
    await db.query("UPDATE future_moment_makers SET status = 'archived' WHERE id = 'future'");
    await assert.rejects(insert("archived-edge", "placeholder", "child", "parent", "future", "future"), /belong to this tree/);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM legacy_tree_relationships WHERE id = 'future-edge'")).rows[0].count, 1);
    await db.query("DELETE FROM legacy_tree_relationships WHERE id = 'future-edge'");
    await assert.rejects(db.exec("UPDATE family_placeholders SET relationship = 'Child', line_partner_type = 'placeholder', line_partner_id = 'grandchild' WHERE id = 'child'"), /circular ancestry/);
    await assert.rejects(insert("cycle", "placeholder", "grandchild", "parent", "member", "owner"), /circular ancestry/);
    await assert.rejects(insert("missing", "member", "owner", "parent", "placeholder", "missing"), /belong to this tree/);
    await assert.rejects(insert("legacy-duplicate", "member", "owner", "parent", "placeholder", "legacy"), /already exists/);
    await assert.rejects(insert("legacy-cycle", "placeholder", "legacy", "parent", "member", "owner"), /circular ancestry/);
    await insert("partner", "placeholder", "child", "partner", "placeholder", "grandchild");
    await assert.rejects(insert("duplicate", "placeholder", "grandchild", "partner", "placeholder", "child"), /unique constraint/);
    let user = { id: "owner" };
    let sequence = 0;
    const sql = (strings, ...values) => db.query(
      strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, ""), values,
    ).then((result) => result.rows);
    const actions = {};
    const dependencies = {
      "node:crypto": { randomUUID: () => `action-${++sequence}` },
      "next/cache": { revalidatePath: () => {} },
      "@/lib/auth": { getCurrentUser: async () => user },
      "@/lib/db": { getSql: () => sql },
    };
    const actionSource = fs.readFileSync(path.join(root, "app", "actions", "tree-relationships.ts"), "utf8");
    vm.runInNewContext(ts.transpileModule(actionSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText, {
      exports: actions, require: (name) => {
        if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
        return dependencies[name];
      },
    });
    const form = (values) => ({ get: (name) => values[name] ?? null });
    const sameNameForm = form({ treeId: "tree", person: "placeholder:same-uncle", relatedTo: "member:owner", relation: "sibling" });
    assert.equal((await actions.addTreeRelationship({}, sameNameForm)).success, "Family relationship added.");
    const sameNameEdge = (await db.query("SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships WHERE id = 'action-1'")).rows[0];
    assert.deepEqual(
      [sameNameEdge.from_kind, sameNameEdge.from_id, sameNameEdge.to_kind, sameNameEdge.to_id],
      ["member", "owner", "placeholder", "same-uncle"],
    );
    assert.equal((await db.query("SELECT count(*)::int AS count FROM family_placeholders WHERE name = 'Same Name'")).rows[0].count, 2);
    assert.equal((await actions.removeTreeRelationship({}, form({ treeId: "tree", relationshipId: "action-1" }))).success, "Family relationship removed.");
    const relationshipForm = form({ treeId: "tree", person: "placeholder:legacy", relatedTo: "placeholder:child", relation: "sibling" });
    assert.equal((await actions.addTreeRelationship({}, relationshipForm)).success, "Family relationship added.");
    assert.match((await actions.addTreeRelationship({}, relationshipForm)).error, /already exists/);
    user = { id: "outsider" };
    assert.match((await actions.addTreeRelationship({}, relationshipForm)).error, /owner or admin/);
    assert.match((await actions.removeTreeRelationship({}, form({ treeId: "tree", relationshipId: "action-2" }))).error, /permission/);
    user = { id: "owner" };
    assert.equal((await actions.removeTreeRelationship({}, form({ treeId: "tree", relationshipId: "action-2" }))).success, "Family relationship removed.");
    const edit = (values) => actions.updateLegacyTreeConnection({}, form({
      treeId: "tree", person: "placeholder:legacy", relatedTo: "placeholder:child", relationship: "Mother", ...values,
    }));
    assert.equal((await edit({})).success, "Family relationship updated.");
    const updatedLegacy = (await db.query("SELECT name, relationship, line_partner_type, line_partner_id FROM family_placeholders WHERE id = 'legacy'")).rows[0];
    assert.equal(updatedLegacy.name, "Legacy Child");
    assert.equal(updatedLegacy.relationship, "Mother");
    assert.equal(updatedLegacy.line_partner_type, "placeholder");
    assert.equal(updatedLegacy.line_partner_id, "child");
    assert.match((await edit({ person: "placeholder:child", relatedTo: "placeholder:grandchild", relationship: "Child" })).error, /circular ancestry/);
    assert.match((await edit({ person: "placeholder:hidden" })).error, /belong to this tree/);
    assert.match((await edit({ person: "member:owner" })).error, /tree owner/);
    await db.query("UPDATE future_moment_makers SET status = 'awaiting-claim' WHERE id = 'future'");
    assert.equal((await edit({ person: "future:future", relatedTo: "member:owner", relationship: "Daughter" })).success, "Family relationship updated.");
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('member', 'member@example.test', 'hash', 'Same', 'Name', 'Same Name', 'full-name', 'free', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('tree', 'member', 'member', '2026');
    `);
    assert.equal((await edit({ person: "member:member", relatedTo: "placeholder:same-uncle", relationship: "Brother" })).success, "Family relationship updated.");
    assert.equal((await db.query("SELECT line_partner_id FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'member'")).rows[0].line_partner_id, "same-uncle");
    user = { id: "outsider" };
    assert.match((await edit({})).error, /owner or admin/);
    user = { id: "owner" };
    await db.query("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'owner'");
    assert.equal((await db.query("SELECT legacy_tree_person_selectable('tree', 'member', 'owner') AS selectable")).rows[0].selectable, true);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM legacy_tree_relationships WHERE id = 'one'")).rows[0].count, 1);
    await db.query("INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('tree', 'owner', 'owner', '2026')");
    await db.query("DELETE FROM family_placeholders WHERE id = 'grandchild'");
    assert.equal((await db.query("SELECT count(*)::int AS count FROM legacy_tree_relationships")).rows[0].count, 2);
  } finally {
    await db.close();
  }
});

test("bootstrap schema includes the relationship migration", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const result = await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version = '078_legacy_tree_relationships'");
    assert.equal(result.rows[0].count, 1);
    await db.query("SELECT * FROM legacy_tree_relationships");
    await db.query("SELECT * FROM legacy_tree_implicit_relationships");
  } finally {
    await db.close();
  }
});
