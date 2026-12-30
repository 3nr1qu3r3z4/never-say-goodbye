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
    for (const file of files.filter((file) => file < "089_")) {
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
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "089_legacy_tree_relationships.sql"), "utf8");
    await db.exec(migration.replace("089_legacy_tree_relationships", "078_legacy_tree_relationships"));
    await db.exec(`
      INSERT INTO schema_migrations (version) VALUES
        ('078_signup_email_verification'), ('079_admin_users_and_forever_reconciliation'),
        ('088_time_capsule_validator_reconciliation')
      ON CONFLICT (version) DO NOTHING;
    `);
    await db.exec(migration);
    const markers = (await db.query("SELECT version FROM schema_migrations WHERE version IN ('078_signup_email_verification', '079_admin_users_and_forever_reconciliation', '088_time_capsule_validator_reconciliation', '078_legacy_tree_relationships', '089_legacy_tree_relationships')")).rows;
    assert.equal(markers.length, 5);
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
    await db.exec(migration);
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
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "090_detachable_family_placeholders.sql"), "utf8"));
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
      "@/lib/tree-identity-errors": { isTreeIdentityConflict: () => false },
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
    const result = await db.query("SELECT count(*)::int AS count FROM schema_migrations WHERE version = '089_legacy_tree_relationships'");
    assert.equal(result.rows[0].count, 1);
    await db.query("SELECT * FROM legacy_tree_relationships");
    await db.query("SELECT * FROM legacy_tree_implicit_relationships");
  } finally {
    await db.close();
  }
});

for (const historical of [false, true]) {
  test(`ownership and deletion preserve family connections ${historical ? "after historical migration 086" : "on the main schema"}`, {
    skip: !process.env.LEGACY_TREE_TEST_PGLITE
      ? "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path."
      : historical && !process.env.LEGACY_TREE_HISTORICAL_MIGRATIONS
        ? "Set LEGACY_TREE_HISTORICAL_MIGRATIONS to the audited historical migrations directory."
        : false,
  }, async () => {
    const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
    const db = new PGlite();
    try {
      const migrations = path.join(root, "db", "migrations");
      for (const file of fs.readdirSync(migrations).filter((file) => /^\d+_.+\.sql$/.test(file) && file < "089_").sort()) {
        await db.exec(fs.readFileSync(path.join(migrations, file), "utf8"));
      }
      if (historical) {
        const files = fs.readdirSync(process.env.LEGACY_TREE_HISTORICAL_MIGRATIONS)
          .filter((name) => /^(078|079|082|083|084|085|086|087|088)_.+\.sql$/.test(name)).sort();
        assert.deepEqual(files.map((file) => file.slice(0, 3)), ["078", "079", "082", "083", "084", "085", "086", "087", "088"]);
        for (const file of files) {
          await db.exec(fs.readFileSync(path.join(process.env.LEGACY_TREE_HISTORICAL_MIGRATIONS, file), "utf8"));
        }
        assert.equal((await db.query("SELECT count(*)::int AS n FROM schema_migrations WHERE version LIKE '088_%'")).rows[0].n, 1);
      }
      const migration = fs.readFileSync(path.join(migrations, "089_legacy_tree_relationships.sql"), "utf8");
      await db.exec(migration);
      await db.exec(migration);
      await db.exec(fs.readFileSync(path.join(migrations, "090_detachable_family_placeholders.sql"), "utf8"));
      await db.exec(`
        INSERT INTO users (id, username, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
        SELECT id, id, id || '@example.test', 'hash', 'Same', 'Name', 'Same Name', 'full-name', 'free', '2026', '2026'
        FROM unnest(ARRAY['owner', 'recipient', 'other', 'ordinary', 'pending', 'grand', 'stale']) id;
        INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
        VALUES ('tree', 'owner', 'Family', '2026', '2026');
        INSERT INTO legacy_tree_members (tree_id, user_id, role, relationship, joined_at) VALUES
          ('tree', 'owner', 'owner', 'Family Member', '2026'),
          ('tree', 'recipient', 'member', 'Family Member', '2026'),
          ('tree', 'other', 'member', 'Parent', '2026'),
          ('tree', 'ordinary', 'member', 'Family Member', '2026'),
          ('tree', 'pending', 'member', 'Family Member', '2026'),
          ('tree', 'grand', 'member', 'Grandmother', '2026'),
          ('tree', 'stale', 'member', 'Grandmother', '2026');
        UPDATE legacy_tree_members SET line_partner_type = 'member', line_partner_id = 'removed-member'
          WHERE tree_id = 'tree' AND user_id = 'stale';
        INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
        VALUES ('legacy-child', 'tree', 'owner', 'Child', 'Child', '2026', '2026'),
          ('twin-one', 'tree', 'owner', 'Same Name', 'Family Member', '2026', '2026'),
          ('twin-two', 'tree', 'owner', 'Same Name', 'Family Member', '2026', '2026'),
          ('hidden', 'tree', 'recipient', 'Hidden', 'Family Member', '2026', '2026');
        INSERT INTO future_moment_makers (id, owner_user_id, legacy_tree_id, name, relationship, created_at, updated_at)
        VALUES ('archived-future', 'owner', 'tree', 'Future', 'Family Member', '2026', '2026');
        INSERT INTO legacy_tree_relationships VALUES
          ('owner-child', 'tree', 'member', 'owner', 'parent', 'placeholder', 'twin-one'),
          ('other-child', 'tree', 'member', 'other', 'parent', 'placeholder', 'twin-one'),
          ('ordinary-child', 'tree', 'member', 'ordinary', 'parent', 'placeholder', 'twin-two'),
          ('archived-edge', 'tree', 'member', 'owner', 'parent', 'future', 'archived-future'),
          ('hidden-edge', 'tree', 'member', 'owner', 'parent', 'placeholder', 'hidden');
        UPDATE future_moment_makers SET status = 'archived' WHERE id = 'archived-future';
        INSERT INTO honored_lives (id, family_placeholder_id, contributor_user_id, name, relationship, show_on_tree)
        VALUES ('hidden-life', 'hidden', 'recipient', 'Hidden', 'Family Member', FALSE);
      `);
      await assert.rejects(db.exec("UPDATE legacy_tree_relationships SET from_id = 'recipient' WHERE id = 'archived-edge'"), /belong to this tree/);
      if (historical) {
        await assert.rejects(db.query("SELECT request_admin_account_deletion('owner')"), /Transfer ownership/);
      } else {
        await db.exec("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('owner-session', 'owner', '2099-01-01', '2026')");
        await assert.rejects(db.query("SELECT request_account_deletion('owner', 'owner-session', 'hash')"), /Transfer ownership/);
        await db.exec("DELETE FROM sessions WHERE token_hash = 'owner-session'");
      }
      const id = (await db.query("SELECT propose_legacy_tree_transfer('tree','owner','recipient') AS id")).rows[0].id;
      assert.ok(id);
      assert.equal((await db.query("SELECT accept_legacy_tree_transfer($1,'ordinary') AS ok", [id])).rows[0].ok, false);
      assert.equal((await db.query("SELECT accept_legacy_tree_transfer($1,'recipient') AS ok", [id])).rows[0].ok, true);
      let legacy = (await db.query("SELECT from_kind, from_id, to_id FROM legacy_tree_implicit_relationships WHERE source_id = 'legacy-child'")).rows[0];
      assert.deepEqual(legacy, { from_kind: "member", from_id: "owner", to_id: "legacy-child" });
      assert.equal((await db.query("SELECT count(*)::int AS n FROM legacy_tree_relationships WHERE id IN ('owner-child','other-child')")).rows[0].n, 2);
      const actions = {};
      const sql = (strings, ...values) => db.query(
        strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, ""), values,
      ).then((result) => result.rows);
      const dependencies = {
        "node:crypto": { randomUUID: () => "unused" },
        "next/cache": { revalidatePath: () => {} },
        "@/lib/auth": { getCurrentUser: async () => ({ id: "recipient" }) },
        "@/lib/db": { getSql: () => sql },
        "@/lib/tree-identity-errors": { isTreeIdentityConflict: () => false },
      };
      vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, "app", "actions", "tree-relationships.ts"), "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 },
      }).outputText, { exports: actions, require: (name) => {
        if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
        return dependencies[name];
      } });
      const edit = { treeId: "tree", person: "member:owner", relatedTo: "placeholder:twin-two", relationship: "Brother" };
      assert.equal((await actions.updateLegacyTreeConnection({}, { get: (name) => edit[name] ?? null })).success, "Family relationship updated.");

      const removeAccount = async (id) => {
        let request;
        if (historical) {
          request = (await db.query("SELECT request_admin_account_deletion($1) AS id", [id])).rows[0].id;
        } else {
          await db.query("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ($1, $2, '2099-01-01', '2026')", [`session-${id}`, id]);
          request = (await db.query("SELECT request_account_deletion($1, $2, 'hash') AS id", [id, `session-${id}`])).rows[0].id;
        }
        await db.query("SELECT prepare_account_deletion_cleanup($1)", [request]);
        await db.query("UPDATE account_deletion_requests SET billing_closed_at = clock_timestamp() WHERE id = $1", [request]);
        assert.equal((await db.query("SELECT finalize_account_deletion($1) AS ok", [request])).rows[0].ok, true);
      };
      await removeAccount("owner");
      const anchor = (await db.query("SELECT positioning_anchor_user_id, positioning_anchor_placeholder_id FROM legacy_trees WHERE id = 'tree'")).rows[0];
      assert.equal(anchor.positioning_anchor_user_id, null);
      assert.ok(anchor.positioning_anchor_placeholder_id);
      assert.deepEqual((await db.query("SELECT name, created_by_user_id, anonymized_tree_member FROM family_placeholders WHERE id = $1", [anchor.positioning_anchor_placeholder_id])).rows[0],
        { name: "Former family member", created_by_user_id: null, anonymized_tree_member: true });
      const anonymousEdit = { ...edit, person: `placeholder:${anchor.positioning_anchor_placeholder_id}` };
      assert.match((await actions.updateLegacyTreeConnection({}, { get: (name) => anonymousEdit[name] ?? null })).error, /belong to this tree/);
      legacy = (await db.query("SELECT from_kind, from_id, to_id FROM legacy_tree_implicit_relationships WHERE source_id = 'legacy-child'")).rows[0];
      assert.deepEqual(legacy, { from_kind: "placeholder", from_id: anchor.positioning_anchor_placeholder_id, to_id: "legacy-child" });
      const ownerEdge = (await db.query("SELECT from_kind, from_id FROM legacy_tree_relationships WHERE id = 'owner-child'")).rows[0];
      assert.deepEqual(ownerEdge, { from_kind: "placeholder", from_id: anchor.positioning_anchor_placeholder_id });
      assert.equal((await db.query("SELECT count(*)::int AS n FROM legacy_tree_implicit_relationships WHERE source_id = $1 AND kind = 'sibling' AND to_id = 'twin-two'", [anchor.positioning_anchor_placeholder_id])).rows[0].n, 1);
      assert.deepEqual((await db.query("SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships WHERE id = 'archived-edge'")).rows[0],
        { from_kind: "placeholder", from_id: anchor.positioning_anchor_placeholder_id, to_kind: "future", to_id: "archived-future" });
      assert.deepEqual((await db.query("SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships WHERE id = 'hidden-edge'")).rows[0],
        { from_kind: "placeholder", from_id: anchor.positioning_anchor_placeholder_id, to_kind: "placeholder", to_id: "hidden" });
      assert.deepEqual((await db.query("SELECT owner_user_id, legacy_tree_id FROM future_moment_makers WHERE id = 'archived-future'")).rows[0],
        { owner_user_id: null, legacy_tree_id: "tree" });
      assert.equal((await db.query("SELECT count(*)::int AS n FROM family_placeholders WHERE name = 'Same Name'")).rows[0].n, 2);
      await assert.rejects(db.query("DELETE FROM family_placeholders WHERE id = $1", [anchor.positioning_anchor_placeholder_id]), /positioning reference/);
      await db.exec("INSERT INTO moments (id, user_id, kind, title, created_at, updated_at) VALUES ('capsule', 'recipient', 'cannot-open-until', 'Test', '2026', '2026')");
      await assert.rejects(db.query("SELECT activate_recipient_time_capsule('recipient', 'capsule', 'placeholder', $1, '2099-01-01', 'UTC', '12:00', NULL)", [anchor.positioning_anchor_placeholder_id]), /Recipient is unavailable/);

      await removeAccount("other");
      const otherEdge = (await db.query("SELECT from_kind, from_id FROM legacy_tree_relationships WHERE id = 'other-child'")).rows[0];
      assert.equal(otherEdge.from_kind, "placeholder");
      assert.notEqual(otherEdge.from_id, anchor.positioning_anchor_placeholder_id);
      assert.deepEqual((await db.query("SELECT name, created_by_user_id, anonymized_tree_member FROM family_placeholders WHERE id = $1", [otherEdge.from_id])).rows[0],
        { name: "Former family member", created_by_user_id: null, anonymized_tree_member: true });
      assert.deepEqual((await db.query("SELECT from_id, to_id FROM legacy_tree_implicit_relationships WHERE source_id = $1", [otherEdge.from_id])).rows[0],
        { from_id: otherEdge.from_id, to_id: anchor.positioning_anchor_placeholder_id });
      assert.equal((await db.query("SELECT count(*)::int AS n FROM legacy_tree_relationships WHERE from_id IN ('owner','other') OR to_id IN ('owner','other')")).rows[0].n, 0);
      assert.equal((await db.query("SELECT count(*)::int AS n FROM users WHERE id IN ('owner','other')")).rows[0].n, 0);
      const pendingTransfer = (await db.query("SELECT propose_legacy_tree_transfer('tree','recipient','pending') AS id")).rows[0].id;
      assert.ok(pendingTransfer);
      await removeAccount("pending");
      assert.equal((await db.query("SELECT status FROM legacy_tree_ownership_transfers WHERE id = $1", [pendingTransfer])).rows[0].status, "cancelled");
      await removeAccount("grand");
      assert.equal((await db.query("SELECT count(*)::int AS n FROM family_placeholders WHERE anonymized_tree_member AND relationship = 'Grandmother'")).rows[0].n, 1);
      await removeAccount("stale");
      assert.equal((await db.query("SELECT count(*)::int AS n FROM family_placeholders WHERE anonymized_tree_member AND line_partner_id = 'removed-member'")).rows[0].n, 0);
      await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'ordinary'");
      assert.equal((await db.query("SELECT count(*)::int AS n FROM legacy_tree_relationships WHERE id = 'ordinary-child'")).rows[0].n, 0);
      assert.equal((await db.query("SELECT count(*)::int AS n FROM family_placeholders WHERE anonymized_tree_member")).rows[0].n, 4);
    } finally {
      await db.close();
    }
  });
}
