import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test("Honored Life deletion checks both owners and preserves all other tree content", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', '2026', '2026'),
             ('other', 'other@example.test', 'hash', 'Other', 'Test', 'Other', 'full-name', 'free', '2026', '2026');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'owner', 'Family', '2026', '2026'), ('other-tree', 'other', 'Other', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('tree', 'owner', 'owner', '2026'), ('tree', 'other', 'admin', '2026'),
             ('other-tree', 'other', 'owner', '2026');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('target', 'tree', 'other', 'Target', 'Family Member', '2026', '2026'),
             ('theirs', 'tree', 'owner', 'Theirs', 'Family Member', '2026', '2026'),
             ('other-target', 'other-tree', 'other', 'Other', 'Family Member', '2026', '2026'),
             ('relative', 'tree', 'other', 'Relative', 'Family Member', '2026', '2026');
      INSERT INTO honored_lives (id, family_placeholder_id, contributor_user_id, name, relationship, short_story)
      VALUES ('life', 'target', 'owner', 'Target', 'Family Member', 'Owned story'),
             ('their-life', 'theirs', 'other', 'Theirs', 'Family Member', 'Their story'),
             ('other-tree-life', 'other-target', 'owner', 'Other', 'Family Member', 'Other tree'),
             ('independent', NULL, 'owner', 'Independent', 'Family Member', 'Keep me');
      INSERT INTO moments (id, user_id, kind, title, family_placeholder_id, created_at, updated_at)
      VALUES ('moment', 'other', 'shared', 'Their moment', 'target', '2026', '2026');
      INSERT INTO family_tree_milestones (id, tree_id, placeholder_id, kind, title)
      VALUES ('milestone', 'tree', 'target', 'custom', 'Their date');
      INSERT INTO legacy_tree_relationships (id, tree_id, from_kind, from_id, kind, to_kind, to_id)
      VALUES ('edge', 'tree', 'placeholder', 'target', 'sibling', 'placeholder', 'relative');
    `);
    let user = null;
    const invalidated = [];
    const sql = (strings, ...values) => db.query(
      strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, ""), values,
    ).then((result) => result.rows);
    const dependencies = {
      "node:crypto": { randomUUID: () => "unused" },
      "next/cache": { revalidatePath: (path) => invalidated.push(path) },
      "@/lib/auth": { getCurrentUser: async () => user },
      "@/lib/db": { getSql: () => sql },
      "@/lib/tree-identity-errors": { isTreeIdentityConflict: () => false },
    };
    const actions = {};
    const source = fs.readFileSync(path.join(root, "app", "actions", "tree-relationships.ts"), "utf8");
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText, {
      exports: actions, require: (name) => {
        if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
        return dependencies[name];
      },
    });
    const form = (person, treeId = "tree") => ({ get: (name) => ({ treeId, person })[name] ?? null });
    const remove = (person, treeId) => actions.deleteTreeHonoredLife({}, form(person, treeId));
    const count = async (text) => Number((await db.query(text)).rows[0].n);
    const unavailable = "This Honored Life is unavailable or you are not the tree owner who created it.";
    const blocked = "This Honored Life cannot be deleted because dependent content cannot be safely preserved.";

    assert.equal((await remove("placeholder:target")).error, "Sign in to manage family-tree members.");
    user = { id: "other" };
    assert.equal((await remove("placeholder:target")).error, unavailable);
    user = { id: "owner" };
    assert.equal((await remove("member:target")).error, "Choose a valid Honored Life to delete.");
    assert.equal((await remove("placeholder:theirs")).error, unavailable);
    assert.equal((await remove("placeholder:other-target", "other-tree")).error, unavailable);
    assert.equal((await remove("placeholder:other-target")).error, unavailable);
    assert.equal((await remove("placeholder:missing")).error, unavailable);

    await db.exec(`
      CREATE TABLE dependent_content (id TEXT PRIMARY KEY, ref TEXT REFERENCES honored_lives(id) ON DELETE CASCADE);
      INSERT INTO dependent_content VALUES ('dependent', 'life');
    `);
    assert.equal((await remove("placeholder:target")).error, blocked);
    assert.equal(await count("SELECT count(*) AS n FROM dependent_content WHERE id = 'dependent'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM honored_lives WHERE id = 'life'"), 1);
    await db.exec("DROP TABLE dependent_content; CREATE TABLE unlinked_content (honored_life_id TEXT);");
    assert.equal((await remove("placeholder:target")).error, blocked);
    await db.exec(`
      DROP TABLE unlinked_content;
      CREATE FUNCTION unexpected_life_delete() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN RETURN OLD; END $$;
      CREATE TRIGGER unexpected_life_delete BEFORE DELETE ON honored_lives FOR EACH ROW EXECUTE FUNCTION unexpected_life_delete();
    `);
    assert.equal((await remove("placeholder:target")).error, blocked);
    await db.exec("DROP TRIGGER unexpected_life_delete ON honored_lives; CREATE TABLE honored_life_grants (id TEXT);");
    assert.equal((await remove("placeholder:target")).error, blocked);
    await db.exec("DROP TABLE honored_life_grants;");

    assert.equal((await remove("placeholder:target")).success, "Honored Life deleted. The Family Placeholder and linked content remain saved.");
    assert.equal(await count("SELECT count(*) AS n FROM honored_lives WHERE id = 'life'"), 0);
    assert.equal(await count("SELECT count(*) AS n FROM honored_lives WHERE id IN ('their-life', 'other-tree-life', 'independent')"), 3);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'target' AND created_by_user_id = 'other' AND legacy_tree_id = 'tree'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM moments WHERE id = 'moment' AND family_placeholder_id = 'target' AND user_id = 'other'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM family_tree_milestones WHERE id = 'milestone' AND placeholder_id = 'target'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_tree_relationships WHERE id = 'edge'"), 1);
    assert.ok(invalidated.includes("/honored-lives") && invalidated.includes("/legacy-tree") && invalidated.includes("/honored-lives/life"));
    assert.equal((await remove("placeholder:target")).error, unavailable);
  } finally {
    await db.close();
  }
});

test("Legacy Tree removal preserves records and enforces ownership in PostgreSQL", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "090_detachable_family_placeholders.sql"), "utf8");
    const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8");
    const migrationOffset = schema.indexOf(migration);
    assert.ok(migrationOffset >= 0);
    await db.exec(schema.slice(0, migrationOffset));
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', '2026', '2026'),
             ('other', 'other@example.test', 'hash', 'Other', 'Test', 'Other', 'full-name', 'free', '2026', '2026'),
             ('outsider', 'outsider@example.test', 'hash', 'Outside', 'Test', 'Outside', 'full-name', 'free', '2026', '2026');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'owner', 'Family', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('tree', 'owner', 'owner', '2026'), ('tree', 'other', 'member', '2026');
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'owner', 'other', 'Other', 'Sister', 'accepted', '2026', '2026');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('saved', 'tree', 'owner', 'Same Name', 'Family Member', '2026', '2026'),
             ('other-created', 'tree', 'other', 'Same Name', 'Family Member', '2026', '2026'),
             ('deletable', 'tree', 'owner', 'Deletable', 'Family Member', '2026', '2026'),
             ('protected', 'tree', 'owner', 'Protected', 'Family Member', '2026', '2026'),
             ('fail', 'tree', 'owner', 'Rollback', 'Family Member', '2026', '2026'),
             ('relative', 'tree', 'owner', 'Relative', 'Family Member', '2026', '2026');
      INSERT INTO honored_lives (id, family_placeholder_id, contributor_user_id, name, relationship, short_story)
      VALUES ('life', 'saved', 'owner', 'Same Name', 'Family Member', 'Preserve this story'),
             ('other-life', 'other-created', 'owner', 'Same Name', 'Family Member', 'Different placeholder'),
             ('delete-life', 'deletable', 'other', 'Deletable', 'Family Member', 'Other contributor');
      INSERT INTO moments (id, user_id, kind, title, family_placeholder_id, created_at, updated_at)
      VALUES ('moment', 'owner', 'shared', 'Saved moment', 'saved', '2026', '2026'),
             ('delete-moment', 'other', 'shared', 'Their moment', 'deletable', '2026', '2026'),
             ('capsule', 'owner', 'cannot-open-until', 'Protected recipient', NULL, '2026', '2026'),
             ('capsule-new', 'owner', 'cannot-open-until', 'New recipient', NULL, '2026', '2026');
      INSERT INTO family_tree_milestones (id, tree_id, placeholder_id, kind, title)
      VALUES ('milestone', 'tree', 'saved', 'custom', 'Saved date'),
             ('delete-milestone', 'tree', 'deletable', 'custom', 'Deleted date');
      INSERT INTO future_moment_makers (id, owner_user_id, legacy_tree_id, name, relationship, created_at, updated_at)
      VALUES ('future', 'owner', 'tree', 'Future', 'Family Member', '2026', '2026');
      UPDATE family_placeholders SET line_partner_type = 'placeholder', line_partner_id = 'saved' WHERE id = 'relative';
      UPDATE legacy_tree_members SET line_partner_type = 'placeholder', line_partner_id = 'saved' WHERE user_id = 'other';
      UPDATE future_moment_makers SET line_partner_type = 'placeholder', line_partner_id = 'saved' WHERE id = 'future';
      INSERT INTO legacy_tree_relationships (id, tree_id, from_kind, from_id, kind, to_kind, to_id)
      VALUES ('edge', 'tree', 'placeholder', 'saved', 'sibling', 'placeholder', 'relative');
      UPDATE legacy_trees SET positioning_anchor_user_id = NULL, positioning_anchor_placeholder_id = 'saved' WHERE id = 'tree';
      SELECT activate_recipient_time_capsule('owner', 'capsule', 'placeholder', 'protected', CURRENT_DATE + 60, 'UTC', '12:00'::time, NULL);
    `);
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "091_signup_email_verification.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "097_connected_lives_placeholder_replacement.sql"), "utf8"));
    assert.equal((await db.query("SELECT count(*)::int AS n FROM family_placeholders")).rows[0].n, 6);
    await db.exec(`
      UPDATE future_moment_makers SET relationship = 'Mother' WHERE id = 'future';
      UPDATE family_placeholders SET relationship = 'Mother' WHERE id = 'deletable';
    `);

    let user = { id: "owner", preferredLanguage: "en" };
    const sql = (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return {
        text, values,
        then(resolve, reject) { return db.query(text, values).then((result) => result.rows).then(resolve, reject); },
      };
    };
    sql.transaction = (statements) => db.transaction(async (tx) => {
      const results = [];
      for (const statement of statements) results.push((await tx.query(statement.text, statement.values)).rows);
      return results;
    });
    const actions = {};
    const dependencies = {
      "node:crypto": { randomUUID: () => "unused" },
      "next/cache": { revalidatePath: () => {} },
      "@/lib/auth": { getCurrentUser: async () => user },
      "@/lib/db": { getSql: () => sql },
      "@/lib/tree-identity-errors": { isTreeIdentityConflict: () => false },
    };
    const source = fs.readFileSync(path.join(root, "app", "actions", "tree-relationships.ts"), "utf8");
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText, {
      exports: actions, require: (name) => {
        if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
        return dependencies[name];
      },
    });
    const honoredActions = {};
    const honoredDependencies = {
      ...dependencies,
      "@/lib/family-calendar": { validCalendarDate: () => true },
      "@/lib/profile-photo": { validatePhoto: () => { throw new Error("Unexpected photo"); } },
      "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/locales/honored-life-create": { honoredLifeCreateMessages: { en: {} } },
      "@/lib/locales/profile-editor": { profileEditorMessages: { en: {} } },
      "@/lib/locales/honored-life-detail": { honoredLifeDetailMessages: { en: { saved: "Saved", saveFailure: "Save failed" } } },
    };
    const honoredSource = fs.readFileSync(path.join(root, "app", "actions", "honored-lives.ts"), "utf8");
    vm.runInNewContext(ts.transpileModule(honoredSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText, {
      exports: honoredActions, require: (name) => {
        if (!(name in honoredDependencies)) throw new Error(`Unexpected import: ${name}`);
        return honoredDependencies[name];
      },
    });
    const form = (person, extra = {}) => ({ get: (name) => ({ treeId: "tree", person, ...extra })[name] ?? null });
    const lifeForm = (values) => ({ get: (name) => values[name] ?? null, has: (name) => Object.hasOwn(values, name) });
    const rows = async (text) => (await db.query(text)).rows;
    const count = async (text) => Number((await rows(text))[0].n);

    user = { id: "outsider" };
    assert.ok((await actions.removeFamilyPlaceholderFromTree({}, form("placeholder:saved"))).error);
    user = { id: "owner", preferredLanguage: "en" };
    assert.ok((await actions.deleteTreePlaceholder({}, form("placeholder:other-created"))).error);
    assert.ok((await actions.deleteTreePlaceholder({}, form("placeholder:protected"))).error);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id IN ('other-created', 'protected')"), 2);
    assert.equal(await count("SELECT count(*) AS n FROM cannot_open_until_settings WHERE placeholder_recipient_id = 'protected'"), 1);
    assert.ok((await actions.removeFamilyPlaceholderFromTree({}, form("placeholder:protected"))).success);
    await db.query("SELECT activate_recipient_time_capsule('owner', 'capsule', 'placeholder', 'protected', CURRENT_DATE + 61, 'UTC', '12:00'::time, NULL)");
    assert.equal(await count("SELECT count(*) AS n FROM cannot_open_until_settings WHERE moment_id = 'capsule' AND placeholder_recipient_id = 'protected' AND release_date = CURRENT_DATE + 61"), 1);
    await assert.rejects(db.query("SELECT activate_recipient_time_capsule('owner', 'capsule-new', 'placeholder', 'protected', CURRENT_DATE + 61, 'UTC', '12:00'::time, NULL)"), /Recipient is unavailable/);
    assert.ok((await actions.restoreFamilyPlaceholderToTree({}, form("placeholder:protected", { relatedTo: "member:owner" }))).success);

    assert.ok((await actions.removeFamilyPlaceholderFromTree({}, form("placeholder:saved"))).success);
    assert.deepEqual((await rows("SELECT legacy_tree_id, former_tree_id FROM family_placeholders WHERE id = 'saved'"))[0], {
      legacy_tree_id: null, former_tree_id: "tree",
    });
    assert.equal(await count("SELECT count(*) AS n FROM honored_lives WHERE id = 'life' AND family_placeholder_id = 'saved'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM moments WHERE id = 'moment' AND family_placeholder_id = 'saved'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM family_tree_milestones WHERE id = 'milestone' AND placeholder_id = 'saved'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_tree_relationships WHERE id = 'edge'"), 0);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_trees WHERE id = 'tree' AND positioning_anchor_user_id = 'owner' AND positioning_anchor_placeholder_id IS NULL"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'relative' AND line_partner_id IS NULL"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_tree_members WHERE user_id = 'other' AND line_partner_id IS NULL"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM future_moment_makers WHERE id = 'future' AND line_partner_id IS NULL"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM future_moment_makers WHERE id = 'future' AND relationship = 'Mother' AND line_reference_unavailable"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'deletable' AND relationship = 'Mother' AND line_reference_unavailable"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_tree_implicit_relationships WHERE source_id IN ('future', 'deletable')"), 0);
    assert.ok((await actions.updateLegacyTreeConnection({}, form("future:future", { relatedTo: "member:owner", relationship: "Mother" }))).success);
    assert.equal(await count("SELECT count(*) AS n FROM future_moment_makers WHERE id = 'future' AND NOT line_reference_unavailable"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_tree_implicit_relationships WHERE source_id = 'future' AND to_id = 'owner'"), 1);
    assert.equal((await honoredActions.updateHonoredLife({}, lifeForm({
      id: "life", name: "Same Name", relationship: "Family Member", story: "Edited while removed", notes: "Saved notes",
    }))).success, "Saved");
    assert.equal(await count("SELECT count(*) AS n FROM honored_lives WHERE id = 'life' AND short_story = 'Edited while removed'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'saved' AND notes = 'Saved notes'"), 1);

    assert.ok((await actions.removeFamilyPlaceholderFromTree({}, form("placeholder:other-created"))).success);
    assert.equal((await honoredActions.updateHonoredLife({}, lifeForm({
      id: "other-life", name: "Edited memorial", relationship: "Family Member", story: "Edited separately",
    }))).success, "Saved");
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'other-created' AND name = 'Same Name'"), 1);
    assert.equal((await honoredActions.updateHonoredLife({}, lifeForm({
      id: "other-life", name: "Edited memorial", relationship: "Family Member", story: "Edited separately", notes: "Not mine",
    }))).error, "Save failed");

    user = { id: "outsider" };
    assert.ok((await actions.restoreFamilyPlaceholderToTree({}, form("placeholder:saved", { relatedTo: "member:owner" }))).error);
    user = { id: "owner", preferredLanguage: "en" };
    assert.ok((await actions.restoreFamilyPlaceholderToTree({}, form("placeholder:saved", { relatedTo: "member:missing" }))).error);
    assert.ok((await actions.restoreFamilyPlaceholderToTree({}, form("placeholder:saved", { relatedTo: "member:owner" }))).success);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'saved' AND legacy_tree_id = 'tree' AND former_tree_id IS NULL"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM family_tree_milestones WHERE id = 'milestone' AND placeholder_id = 'saved'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM honored_lives WHERE id = 'life' AND family_placeholder_id = 'saved' AND show_on_tree"), 1);

    await db.exec(`
      CREATE FUNCTION fail_placeholder_removal() RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN
        IF OLD.id = 'fail' AND NEW.legacy_tree_id IS NULL THEN RAISE EXCEPTION 'test rollback'; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER fail_placeholder_removal BEFORE UPDATE ON family_placeholders
        FOR EACH ROW EXECUTE FUNCTION fail_placeholder_removal();
      UPDATE family_placeholders SET line_partner_type = 'placeholder', line_partner_id = 'fail' WHERE id = 'relative';
      UPDATE legacy_trees SET positioning_anchor_user_id = NULL, positioning_anchor_placeholder_id = 'fail' WHERE id = 'tree';
    `);
    await assert.rejects(actions.removeFamilyPlaceholderFromTree({}, form("placeholder:fail")), /test rollback/);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'fail' AND legacy_tree_id = 'tree'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'relative' AND line_partner_id = 'fail'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_trees WHERE id = 'tree' AND positioning_anchor_placeholder_id = 'fail'"), 1);

    assert.ok((await actions.deleteTreePlaceholder({}, form("placeholder:deletable"))).success);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'deletable'"), 0);
    assert.equal(await count("SELECT count(*) AS n FROM honored_lives WHERE id = 'delete-life' AND family_placeholder_id IS NULL AND contributor_user_id = 'other' AND short_story = 'Other contributor'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM moments WHERE id = 'delete-moment' AND family_placeholder_id IS NULL AND user_id = 'other'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM family_tree_milestones WHERE id = 'delete-milestone'"), 0);
    await db.exec(`
      UPDATE family_placeholders SET line_partner_type = 'member', line_partner_id = 'other' WHERE id = 'relative';
      UPDATE future_moment_makers SET line_partner_type = 'member', line_partner_id = 'other' WHERE id = 'future';
      UPDATE family_placeholders SET relationship = 'Mother', line_partner_type = NULL, line_partner_id = NULL, line_reference_unavailable = FALSE WHERE id = 'saved';
      UPDATE legacy_trees SET positioning_anchor_user_id = 'other', positioning_anchor_placeholder_id = NULL WHERE id = 'tree';
      INSERT INTO legacy_tree_relationships (id, tree_id, from_kind, from_id, kind, to_kind, to_id)
      VALUES ('member-edge', 'tree', 'member', 'other', 'sibling', 'placeholder', 'saved');
    `);
    assert.ok((await actions.removeTreeMemberFromTree({}, form("member:other"))).success);
    assert.equal(await count("SELECT count(*) AS n FROM users WHERE id = 'other'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM connected_lives WHERE id = 'connection'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'other'"), 0);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_trees WHERE id = 'tree' AND positioning_anchor_user_id = 'owner'"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'relative' AND line_partner_id IS NULL"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM future_moment_makers WHERE id = 'future' AND line_partner_id IS NULL"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'saved' AND relationship = 'Mother' AND line_reference_unavailable"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM future_moment_makers WHERE id = 'future' AND relationship = 'Mother' AND line_reference_unavailable"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_tree_implicit_relationships WHERE source_id IN ('saved', 'future')"), 0);
    assert.equal((await honoredActions.updateHonoredLife({}, lifeForm({
      id: "life", name: "Same Name", relationship: "Family Member", story: "No reassignment", notes: "Saved notes", relationshipTo: "unavailable",
    }))).success, "Saved");
    assert.equal(await count("SELECT count(*) AS n FROM family_placeholders WHERE id = 'saved' AND line_reference_unavailable"), 1);
    assert.equal(await count("SELECT count(*) AS n FROM legacy_tree_relationships WHERE id = 'member-edge'"), 0);

    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('departing', 'departing@example.test', 'hash', 'Departing', 'Test', 'Departing', 'full-name', 'free', '2026', '2026');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, relationship, joined_at, line_reference_unavailable)
      VALUES ('tree', 'departing', 'member', 'Mother', '2026', TRUE);
      INSERT INTO legacy_tree_relationships (id, tree_id, from_kind, from_id, kind, to_kind, to_id)
      VALUES ('departing-edge', 'tree', 'member', 'departing', 'sibling', 'placeholder', 'relative');
      INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
      VALUES ('departing-session', 'departing', '2099-01-01', '2026');
    `);
    const request = (await db.query("SELECT request_account_deletion('departing', 'departing-session', 'hash') AS id")).rows[0].id;
    await db.query("SELECT prepare_account_deletion_cleanup($1)", [request]);
    const anonymous = (await rows("SELECT from_id FROM legacy_tree_relationships WHERE id = 'departing-edge'"))[0].from_id;
    assert.equal(await count(`SELECT count(*) AS n FROM family_placeholders WHERE id = '${anonymous}' AND anonymized_tree_member AND line_reference_unavailable`), 1);
    assert.equal(await count(`SELECT count(*) AS n FROM legacy_tree_implicit_relationships WHERE source_id = '${anonymous}'`), 0);
  } finally {
    await db.close();
  }
});
