import assert from "node:assert/strict";
import * as crypto from "node:crypto";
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

function schemaBeforeReplacement() {
  const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8");
  const migration = fs.readFileSync(path.join(root, "db", "migrations", "097_connected_lives_placeholder_replacement.sql"), "utf8");
  const offset = schema.indexOf(migration);
  return offset < 0 ? schema : schema.slice(0, offset);
}

function load(file, dependencies, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, {
    exports,
    ...globals,
    require(name) {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

test("Production uses its configured database while Preview requires isolation", () => {
  const env = { VERCEL_ENV: "production", DATABASE_URL: "production", CLAIM_PREVIEW_DATABASE_URL: "preview" };
  const { getSql } = load("lib/db.ts", {
    "server-only": {}, "@neondatabase/serverless": { neon: (url) => url },
  }, { process: { env } });
  assert.equal(getSql(), "production");
  env.VERCEL_ENV = "preview";
  assert.equal(getSql(), "preview");
  delete env.CLAIM_PREVIEW_DATABASE_URL;
  assert.throws(() => getSql(), /isolated replacement preview database is not configured/);
  delete env.VERCEL_ENV;
  env.NODE_ENV = "production";
  assert.throws(() => getSql(), /isolated replacement preview database is not configured/);
  env.NODE_ENV = "development";
  assert.equal(getSql(), "production");
  env.VERCEL_ENV = "production";
  delete env.DATABASE_URL;
  assert.throws(() => getSql(), /Set DATABASE_URL/);
});

test("Preview verification links stay on the isolated deployment", () => {
  const env = {
    RESEND_API_KEY: "test-key", EMAIL_FROM: "test@example.test", APP_URL: "https://production.example.test",
    VERCEL_ENV: "preview", VERCEL_URL: "preview.example.test",
  };
  const { getEmailConfig } = load("lib/email.ts", { "server-only": {} }, { process: { env }, URL });
  assert.equal(getEmailConfig().origin, "https://preview.example.test");
  env.VERCEL_URL = "";
  assert.throws(() => getEmailConfig(), /Email delivery is not configured/);
  env.VERCEL_ENV = "production";
  assert.equal(getEmailConfig().origin, "https://production.example.test");
});

test("authenticated sessions use the database clock and expire correctly", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(schemaBeforeReplacement());
    await db.exec(`
      INSERT INTO users (id,email,password_hash,first_name,last_name,display_name,display_style,membership,created_at,updated_at)
      VALUES ('session-user','session@example.test','hash','S','U','Session User','full-name','free','2026','2026');
    `);
    const token = "test-session-token";
    await db.query("INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES ($1,'session-user','2099-01-01','2026')",
      [crypto.createHash("sha256").update(token).digest("hex")]);
    const sql = (strings, ...values) => db.query(strings.reduce(
      (query, part, index) => query + part + (index < values.length ? `$${index + 1}` : ""), "",
    ), values).then((result) => result.rows);
    const auth = load("lib/auth.ts", {
      "server-only": {}, "node:crypto": crypto, react: { cache: (fn) => fn },
      "next/headers": {
        cookies: async () => ({ get: () => ({ value: token }) }),
        headers: async () => ({ get: (name) => name === "next-router-prefetch" ? "1" : null }),
      },
      "next/navigation": { redirect() { throw new Error("unexpected redirect"); } },
      "@/lib/db": { getSql: () => sql },
    });
    assert.equal((await auth.getCurrentUser()).id, "session-user");
    await db.exec("UPDATE sessions SET expires_at = '2000-01-01'");
    assert.equal(await auth.getCurrentUser(), null);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM sessions")).rows[0].n, 0);
  } finally {
    await db.close();
  }
});

test("matching is limited to accepted connections and records the viewer may manage", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE users (id TEXT PRIMARY KEY, first_name TEXT, middle_name TEXT, last_name TEXT, display_name TEXT, account_status TEXT);
      CREATE TABLE legacy_trees (id TEXT PRIMARY KEY, name TEXT, owner_user_id TEXT);
      CREATE TABLE legacy_tree_members (tree_id TEXT, user_id TEXT, role TEXT);
      CREATE TABLE family_placeholders (id TEXT PRIMARY KEY, created_by_user_id TEXT, legacy_tree_id TEXT,
        name TEXT, relationship TEXT DEFAULT 'Family Member', anonymized_tree_member BOOLEAN DEFAULT FALSE, claimed_at TIMESTAMPTZ);
      CREATE TABLE honored_lives (family_placeholder_id TEXT, show_on_tree BOOLEAN);
      CREATE TABLE connected_lives (id TEXT PRIMARY KEY, owner_user_id TEXT, connected_user_id TEXT, status TEXT);
      CREATE TABLE connected_lives_placeholder_decisions (
        actor_user_id TEXT, connection_id TEXT, decision TEXT, PRIMARY KEY (actor_user_id, connection_id)
      );
      CREATE TABLE connected_lives_placeholder_replacements (placeholder_id TEXT, tree_id TEXT, active BOOLEAN DEFAULT TRUE);
      INSERT INTO users VALUES
        ('creator','Creator',NULL,'Person','Creator','active'),
        ('john','John',NULL,'Doe','Nickname','active'),
        ('pending','Jane',NULL,'Doe','Jane Doe','active'),
        ('other','Other',NULL,'Person','Other','active'),
        ('viewer','View',NULL,'Person','Viewer','active');
      INSERT INTO legacy_trees VALUES ('tree','Our Tree','creator'), ('private-tree','Other Tree','other');
      INSERT INTO legacy_tree_members VALUES ('tree','creator','owner'), ('private-tree','other','owner'),
        ('tree','viewer','member');
      INSERT INTO family_placeholders (id,created_by_user_id,legacy_tree_id,name) VALUES
        ('one','creator','tree','John Doe'), ('two','creator','tree','  JOHN   DOE '),
        ('managed','other','tree','John Doe'), ('hidden-other','other','tree','John Doe'),
        ('other-person','other','private-tree','John Doe'),
        ('pending-person','creator','tree','Jane Doe');
      INSERT INTO honored_lives VALUES ('one', FALSE), ('hidden-other', FALSE);
      INSERT INTO connected_lives VALUES
        ('accepted','creator','john','accepted'), ('waiting','creator','pending','pending'),
        ('viewer-connection','viewer','john','accepted');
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
    assert.deepEqual(Array.from(matches[0].placeholders, (person) => person.id).sort(), ["managed", "one", "two"]);
    await db.exec("INSERT INTO connected_lives_placeholder_replacements (placeholder_id, tree_id) VALUES ('one', 'tree')");
    assert.deepEqual(Array.from((await find("creator"))[0].placeholders, (person) => person.id).sort(), ["managed", "two"]);
    assert.equal((await find("other")).length, 0);
    assert.equal((await find("viewer")).length, 0);
    await db.exec("UPDATE connected_lives SET status = 'accepted' WHERE id = 'waiting'");
    assert.deepEqual(Array.from(await find("creator"), (match) => match.connectionId).sort(), ["accepted", "waiting"]);

    await db.exec("INSERT INTO connected_lives_placeholder_decisions VALUES ('creator','accepted','keep_both')");
    assert.deepEqual(Array.from(await find("creator"), (match) => match.connectionId), ["waiting"]);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM family_placeholders WHERE legacy_tree_id = 'tree'")).rows[0].n, 5);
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
    placeholders: [{ id: "one", name: "John Doe", relationship: "Sister", treeName: "Tree A" }, { id: "two", name: "John Doe", relationship: "Cousin", treeName: "Tree B" }],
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
  assert.match(text(render()), /Sister.*Tree A/);
  assert.match(text(render()), /Cousin.*Tree B/);
  radios[1].props.onChange();
  button("Continue").props.onClick();
  assert.match(text(render()), /John Doe \(Cousin\) in Tree B will be replaced by John Doe/);
  assert.equal(nodes(render()).find((node) => node.type === "input" && node.props.name === "placeholderId").props.value, "two");
  assert.ok(button("Confirm Replacement"));
  state.length = 0;
  child = React.Children.toArray(Component({ matches: [{ ...match, placeholders: [match.placeholders[0]] }], language: "en" }).props.children)[0];
  button("Replace Placeholder").props.onClick();
  assert.ok(button("Confirm Replacement"));
  assert.equal(nodes(render()).filter((node) => node.type === "input" && node.props.type === "radio").length, 0);
});

test("replacement passes the authenticated session and reports safety blockers", async () => {
  let status = "member_already_in_tree";
  let sessionHash = "session-hash";
  let values;
  const { replaceConnectedLivesPlaceholder, keepConnectedLivesPlaceholder } = load("app/actions/connected-lives-placeholder.ts", {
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
  assert.match((await replaceConnectedLivesPlaceholder({}, form)).error, /already represented.*No changes were made/);
  assert.deepEqual(values, ["creator", "session-hash", "connection", "placeholder", "replaced"]);
  status = "association_conflict";
  assert.match((await replaceConnectedLivesPlaceholder({}, form)).error, /already represented.*No changes were made/);
  status = "replaced";
  assert.equal((await replaceConnectedLivesPlaceholder({}, form)).success, true);
  status = "kept_both";
  assert.equal((await keepConnectedLivesPlaceholder({}, form)).success, true);
  assert.deepEqual(values, ["creator", "session-hash", "connection", "placeholder", "keep_both"]);
  sessionHash = null;
  values = null;
  assert.ok((await replaceConnectedLivesPlaceholder({}, form)).error);
  assert.equal(values, null);
});

test("duplicate member insertion reports a private-safe conflict without hiding unrelated failures", async () => {
  let conflict = { code: "23505", message: "Account is already represented in this tree" };
  const { addFamilyMember } = load("app/actions/family-tree.ts", {
    "node:crypto": crypto, "next/cache": { revalidatePath() {} }, "next/navigation": { redirect() {} },
    "@/lib/auth": { getCurrentUser: async () => ({ id: "actor" }) },
    "@/lib/db": { getSql: () => async (strings) => {
      const query = strings.join("?");
      if (query.includes("FROM legacy_trees AS lt")) return [{ id: "tree", ownerId: "actor", anchorUserId: "actor", anchorPlaceholderId: null }];
      if (query.includes("FROM users")) return [{ id: "member" }];
      if (query.includes("INSERT INTO legacy_tree_members")) throw conflict;
      throw new Error("Unexpected query");
    } },
    "@/lib/tree-identity-errors": load("lib/tree-identity-errors.ts", {}),
    "@/lib/membership-quota": {}, "@/lib/locales/legacy-tree": {},
  });
  const form = new FormData();
  form.set("treeId", "tree"); form.set("memberType", "existing");
  form.set("relationship", "family"); form.set("existingUserId", "member");
  assert.match((await addFamilyMember({}, form)).error, /cannot be added/);
  conflict = { code: "23514", constraint: "connected_lives_tree_identity_slots_check" };
  assert.match((await addFamilyMember({}, form)).error, /cannot be added/);
  conflict = { code: "23514", constraint: "unrelated" };
  await assert.rejects(() => addFamilyMember({}, form), (error) => error === conflict);
});

test("tree shows the association only to its actor and retains original content permissions", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(schemaBeforeReplacement());
    await db.exec(`
      ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;
      CREATE TABLE connected_lives_placeholder_replacements (
        placeholder_id TEXT, tree_id TEXT, actor_user_id TEXT, member_user_id TEXT, connection_id TEXT,
        active BOOLEAN DEFAULT TRUE, attached BOOLEAN DEFAULT TRUE
      );
      INSERT INTO users (id,email,password_hash,first_name,last_name,display_name,display_style,membership,discoverability,created_at,updated_at)
      VALUES ('actor','actor@example.test','hash','A','A','Creator','full-name','legacy-forever','private','2026','2026'),
        ('viewer','viewer@example.test','hash','V','V','Viewer','full-name','free','private','2026','2026'),
        ('private-account-id','member@example.test','hash','M','M','Member Current','full-name','free','private','2026','2026');
      INSERT INTO legacy_trees(id,owner_user_id,name,created_at,updated_at) VALUES ('tree','actor','Family','2026','2026');
      INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at)
        VALUES ('tree','actor','owner','2026'), ('tree','viewer','member','2026');
      INSERT INTO connected_lives(id,owner_user_id,connected_user_id,display_name,relationship,status,created_at,updated_at)
        VALUES ('conn','actor','private-account-id','Member','Family','accepted','2026','2026');
      INSERT INTO family_placeholders(id,legacy_tree_id,created_by_user_id,name,relationship,notes,created_at,updated_at)
        VALUES ('source','tree','actor','Original Name','Sister','Original notes','2026','2026');
      INSERT INTO honored_lives(id,family_placeholder_id,contributor_user_id,name,relationship,short_story,profile_photo_data,show_on_tree)
        VALUES ('life','source','actor','Original Name','Sister','Original story','data:image/png;base64,abc',TRUE);
      INSERT INTO moments(id,user_id,kind,title,story,family_placeholder_id,created_at,updated_at)
        VALUES ('memory','actor','shared','Original memory','Memory text','source','2026','2026');
      INSERT INTO family_tree_milestones(id,tree_id,placeholder_id,kind,title)
        VALUES ('milestone','tree','source','custom','Original milestone');
      INSERT INTO connected_lives_placeholder_replacements
        (placeholder_id,tree_id,actor_user_id,member_user_id,connection_id)
        VALUES ('source','tree','actor','private-account-id','conn');
    `);
    const sql = (strings, ...values) => db.query(strings.reduce(
      (query, part, index) => query + part + (index < values.length ? `$${index + 1}` : ""), "",
    ), values).then((result) => result.rows);
    sql.transaction = (queries) => Promise.all(queries);
    const Interactive = () => null;
    const Dummy = () => null;
    let viewer = "actor";
    const Component = load("app/legacy-tree/family-members.tsx", {
      "react/jsx-runtime": jsxRuntime, "next/link": { default: Dummy }, "next/image": { default: Dummy },
      "@/app/actions/family-tree": { createLegacyTree() {} },
      "@/lib/auth": { getCurrentUser: async () => ({ id: viewer, preferredLanguage: "en" }) },
      "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/locales/legacy-tree": { legacyTreeText: (_language, text) => text, legacyTreeTemplate: (_language, text) => text },
      "@/lib/db": { getSql: () => sql },
      "@/lib/tree-positioning": {
        anonymizedTreeRelationship: (value) => value, orderTreePeople: (people) => ({ generations: [{ members: people }], unpositioned: [] }),
        positionRelationship: () => null, treePositioningAnchor: () => "member:actor", treePositioningReference: () => null,
      },
      "@/lib/legacy-tree-label": { ownerRelationshipLabel: () => "Family member" },
      "./family-member-form": { default: Dummy }, "./family-date-link": { default: Dummy },
      "./print-tree-button": { default: Dummy }, "./tree-milestones-panel": { default: Dummy },
      "./interactive-family-tree": { default: Interactive }, "./tree-transfer": { default: Dummy },
      "./restore-placeholder": { default: Dummy },
    }).default;
    const nodes = (node) => !React.isValidElement(node) ? [] : [node, ...React.Children.toArray(node.props.children).flatMap(nodes)];
    const text = (node) => typeof node === "string" || typeof node === "number" ? String(node) :
      !React.isValidElement(node) ? "" : React.Children.toArray(node.props.children).map(text).join("");
    const render = async () => {
      const wrapper = await Component();
      const page = await wrapper.type(wrapper.props);
      return nodes(page).find((node) => node.type === Interactive).props.people;
    };

    let people = await render();
    let source = people.find((person) => person.id === "placeholder:source");
    assert.equal(source.name, "Member Current");
    assert.equal(source.represented, true);
    assert.equal(source.badge, null);
    assert.equal(source.profileHref, "/honored-lives/life");
    assert.match(text(source.detail), /Original notes/);
    assert.match(text(source.detail), /Original memory/);
    const momentActions = load("lib/moment-actions.ts", {
      "node:crypto": crypto, "@/lib/auth": { getCurrentUser: async () => ({ id: viewer }) },
      "@/lib/db": { getSql: () => sql }, "@/lib/password": {}, "@/lib/profile-photo": {},
      "@/lib/cannot-open-until": {}, "@/lib/personal-moments-enabled": {},
      "@/lib/time-capsule-schedule": {}, "@/lib/membership-quota": {},
    });
    const [creatorChoice] = await momentActions.getFamilyPlaceholders();
    assert.equal(creatorChoice.name, "Member Current");
    assert.equal(creatorChoice.represented, true);
    const milestones = load("lib/tree-milestones-data.ts", { "server-only": {}, "@/lib/db": { getSql: () => sql } });
    const [creatorMilestone] = await milestones.getTreeMilestones("actor", "tree");
    assert.equal(creatorMilestone.personName, "Member Current");
    assert.equal(creatorMilestone.subjectId, "source");
    assert.equal(creatorMilestone.subjectType, "placeholder");
    assert.equal(creatorMilestone.canEdit, true);
    viewer = "viewer";
    people = await render();
    source = people.find((person) => person.id === "placeholder:source");
    assert.equal(source.name, "Original Name");
    assert.equal(source.represented, false);
    assert.equal(source.badge, "honored");
    assert.doesNotMatch(JSON.stringify(people), /private-account-id|Member Current|Original memory/);
    const [viewerChoice] = await momentActions.getFamilyPlaceholders();
    assert.equal(viewerChoice.name, "Original Name");
    assert.equal(viewerChoice.represented, false);
    const [viewerMilestone] = await milestones.getTreeMilestones("viewer", "tree");
    assert.equal(viewerMilestone.personName, "Original Name");
    assert.ok(!viewerMilestone.canEdit);
    assert.equal((await milestones.getTreeMilestones("private-account-id", "tree")).length, 0);
    let exported;
    const pdfRoute = load("app/api/legacy-tree/[id]/pdf/route.ts", {
      "@/lib/auth": { getCurrentUser: async () => ({ id: viewer, preferredLanguage: "en" }) },
      "@/lib/db": { getSql: () => sql }, "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/locales/legacy-tree": { legacyTreeText: (_language, value) => value },
      "@/lib/tree-positioning": { anonymizedTreeRelationship: (value) => value, treePositioningAnchor: () => "member:actor" },
      "@/lib/legacy-tree-pdf": {
        createLegacyTreePdf: async (_owner, _family, people) => { exported = people; return new Uint8Array([37, 80, 68, 70]); },
        UnsupportedTreeCharacterError: class extends Error {},
      },
    }, { Response, Uint8Array }).POST;
    const exportTree = async () => {
      const body = new FormData(); body.set("familyName", "");
      assert.equal((await pdfRoute(new Request("http://localhost", { method: "POST", body }),
        { params: Promise.resolve({ id: "tree" }) })).status, 200);
      return exported;
    };
    assert.equal((await exportTree()).find((person) => person.data.id === "source").name, "Original Name");
    viewer = "actor";
    assert.equal((await exportTree()).find((person) => person.data.id === "source").name, "Member Current");

    await db.exec("UPDATE honored_lives SET show_on_tree = FALSE WHERE id = 'life'");
    source = (await render()).find((person) => person.id === "placeholder:source");
    assert.equal(source.name, "Member Current");
    assert.doesNotMatch(text(source.detail), /Original story/);
    assert.equal((await exportTree()).find((person) => person.data.id === "source").isHonored, false);
    viewer = "viewer";
    assert.equal((await render()).some((person) => person.id === "placeholder:source"), false);
    assert.equal((await exportTree()).some((person) => person.data.id === "source"), false);
    await db.exec("UPDATE connected_lives SET status = 'declined' WHERE id = 'conn'; UPDATE users SET display_name = 'New Private Name' WHERE id = 'private-account-id'");
    viewer = "actor";
    source = (await render()).find((person) => person.id === "placeholder:source");
    assert.equal(source.name, "Original Name");
    assert.equal(source.represented, false);
    assert.equal(source.canPermanentlyDeletePlaceholder, false);
    assert.doesNotMatch(JSON.stringify(source), /private-account-id|New Private Name/);
    await db.exec("UPDATE connected_lives SET status = 'accepted' WHERE id = 'conn'; UPDATE connected_lives_placeholder_replacements SET active = FALSE");
    assert.equal((await render()).some((person) => person.id === "placeholder:source"), false);
    await db.exec("UPDATE honored_lives SET show_on_tree = TRUE WHERE id = 'life'");
    source = (await render()).find((person) => person.id === "placeholder:source");
    assert.equal(source.name, "Original Name");
    assert.equal((await exportTree()).find((person) => person.data.id === "source").name, "Original Name");
    assert.equal((await milestones.getTreeMilestones("actor", "tree"))[0].personName, "Original Name");
  } finally {
    await db.close();
  }
});

test("associated people retain safe removal and restore without exposing hidden Honored Lives", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(schemaBeforeReplacement());
    await db.exec(`
      CREATE TABLE connected_lives_placeholder_replacements (
        placeholder_id TEXT, tree_id TEXT, actor_user_id TEXT, member_user_id TEXT, connection_id TEXT,
        active BOOLEAN DEFAULT TRUE, attached BOOLEAN DEFAULT TRUE
      );
      INSERT INTO users (id,email,password_hash,first_name,last_name,display_name,display_style,membership,created_at,updated_at)
      VALUES ('actor','actor@example.test','hash','A','A','Creator','full-name','free','2026','2026'),
        ('viewer','viewer@example.test','hash','V','V','Viewer','full-name','free','2026','2026'),
        ('member','member@example.test','hash','M','M','Member','full-name','free','2026','2026');
      INSERT INTO legacy_trees(id,owner_user_id,name,created_at,updated_at) VALUES ('tree','actor','Family','2026','2026');
      INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at)
        VALUES ('tree','actor','owner','2026'), ('tree','viewer','member','2026');
      INSERT INTO family_placeholders(id,legacy_tree_id,created_by_user_id,name,relationship,notes,created_at,updated_at)
        VALUES ('source','tree','actor','Original','Sister','Original notes','2026','2026');
      INSERT INTO honored_lives(id,family_placeholder_id,contributor_user_id,name,relationship,short_story,show_on_tree)
        VALUES ('life','source','actor','Original','Sister','Original story',FALSE);
      INSERT INTO moments(id,user_id,kind,title,family_placeholder_id,created_at,updated_at)
        VALUES ('memory','actor','shared','Original memory','source','2026','2026');
      INSERT INTO family_tree_milestones(id,tree_id,placeholder_id,kind,title)
        VALUES ('date','tree','source','custom','Original date');
      INSERT INTO connected_lives_placeholder_replacements
        (placeholder_id,tree_id,actor_user_id,member_user_id,connection_id)
        VALUES ('source','tree','actor','member','conn');
      UPDATE legacy_tree_members SET line_partner_type='placeholder', line_partner_id='source' WHERE user_id='viewer';
    `);
    const sql = (strings, ...values) => {
      const text = strings.reduce((query, part, index) => query + part + (index < values.length ? `$${index + 1}` : ""), "");
      return { text, values, then(resolve, reject) { return db.query(text, values).then((result) => result.rows).then(resolve, reject); } };
    };
    sql.transaction = (statements) => db.transaction(async (tx) => {
      const results = [];
      for (const statement of statements) results.push((await tx.query(statement.text, statement.values)).rows);
      return results;
    });
    const actions = load("app/actions/tree-relationships.ts", {
      "node:crypto": crypto, "next/cache": { revalidatePath() {} },
      "@/lib/auth": { getCurrentUser: async () => ({ id: "actor" }) }, "@/lib/db": { getSql: () => sql },
      "@/lib/tree-identity-errors": load("lib/tree-identity-errors.ts", {}),
    });
    const form = new FormData();
    form.set("treeId", "tree"); form.set("person", "placeholder:source"); form.set("relatedTo", "member:actor");
    assert.ok((await actions.deleteTreePlaceholder({}, form)).error);
    assert.equal((await db.query("SELECT line_partner_id FROM legacy_tree_members WHERE user_id='viewer'")).rows[0].line_partner_id, "source");
    assert.match((await actions.removeFamilyPlaceholderFromTree({}, form)).success, /Person removed/);
    assert.equal((await db.query("SELECT legacy_tree_id FROM family_placeholders WHERE id='source'")).rows[0].legacy_tree_id, null);
    assert.ok((await actions.restoreFamilyPlaceholderToTree({}, form)).success);
    assert.equal((await db.query("SELECT show_on_tree FROM honored_lives WHERE id='life'")).rows[0].show_on_tree, false);
    assert.equal((await db.query("SELECT family_placeholder_id FROM moments WHERE id='memory'")).rows[0].family_placeholder_id, "source");
    assert.equal((await db.query("SELECT placeholder_id FROM family_tree_milestones WHERE id='date'")).rows[0].placeholder_id, "source");
    assert.ok((await actions.removeFamilyPlaceholderFromTree({}, form)).success);
    await db.exec("INSERT INTO legacy_tree_members(tree_id,user_id,role,joined_at) VALUES ('tree','member','member','2026')");
    assert.ok((await actions.restoreFamilyPlaceholderToTree({}, form)).error);
    assert.equal((await db.query("SELECT legacy_tree_id FROM family_placeholders WHERE id='source'")).rows[0].legacy_tree_id, null);
  } finally {
    await db.close();
  }
});
