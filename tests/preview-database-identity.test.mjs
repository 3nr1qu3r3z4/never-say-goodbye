import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, "lib", "start-page.ts"), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

function harness(env, columnExists = true) {
  const logs = [];
  const queries = [];
  const sql = async (strings, ...values) => {
    const query = strings.join("?");
    queries.push({ query, values });
    if (query.includes("current_database()")) return [{
      databaseName: "neondb",
      databaseUser: "neondb_owner",
      currentSchema: "public",
      columnExists,
    }];
    if (!columnExists) throw new Error("42703");
    return [{ defaultStartPage: "family-tree" }];
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports, URL, process: { env },
    console: { info: (...args) => logs.push(args) },
    require: (name) => {
      if (name === "server-only") return {};
      if (name === "@/lib/db") return { getSql: () => { throw new Error("Unexpected new client"); } };
      if (name === "@/lib/moments-for-us-enabled") return { momentsForUsEnabled: () => true };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return { pages: exports, sql, logs, queries };
}

const preview = {
  VERCEL_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "feature/smt-academy-lesson-1",
  DATABASE_URL: "postgresql://private-user:private-password@ep-green-leaf-beegbdza-pooler.example.test/neondb",
};

test("the Preview start-page query reports only permitted identity fields", async () => {
  const { pages, sql, logs, queries } = harness(preview);
  assert.equal(await pages.getUserStartPage("private-user-id", sql), "/legacy-tree");
  assert.equal(queries.length, 2);
  assert.match(queries[0].query, /current_database\(\)/);
  assert.match(queries[0].query, /to_regclass\('users'\)/);
  assert.match(queries[1].query, /SELECT default_start_page AS "defaultStartPage"/);
  assert.equal(logs.length, 1);
  assert.equal(JSON.stringify(logs[0][1]), JSON.stringify({
    databaseName: "neondb",
    databaseUser: "neondb_owner",
    currentSchema: "public",
    columnExists: true,
    endpointLabelMatchesPreview: true,
  }));
  for (const secret of ["private-user-id", "private-user", "private-password", "postgresql://"]) {
    assert.ok(!JSON.stringify(logs).includes(secret), secret);
  }
});

test("a missing column is reported without hiding the original query failure", async () => {
  const { pages, sql, logs, queries } = harness(preview, false);
  await assert.rejects(pages.getUserStartPage("private-user-id", sql), /42703/);
  assert.equal(logs[0][1].columnExists, false);
  assert.equal(queries.length, 2);
  assert.match(queries[1].query, /SELECT default_start_page AS "defaultStartPage"/);
});

test("a different endpoint label is reported without exposing it", async () => {
  const { pages, sql, logs } = harness({ ...preview, DATABASE_URL: "postgresql://private-user:private-password@other-host.example.test/neondb" });
  await pages.getUserStartPage("private-user-id", sql);
  assert.equal(logs[0][1].endpointLabelMatchesPreview, false);
  assert.ok(!JSON.stringify(logs).includes("other-host"));
});

test("Production and other Preview branches keep the original query and emit no identity log", async () => {
  for (const env of [
    { ...preview, VERCEL_ENV: "production" },
    { ...preview, VERCEL_GIT_COMMIT_REF: "feature/legacy-tree-visual-preview" },
    {},
  ]) {
    const { pages, sql, logs, queries } = harness(env);
    assert.equal(await pages.getUserStartPage("private-user-id", sql), "/legacy-tree");
    assert.equal(logs.length, 0);
    assert.equal(queries.length, 1);
    assert.match(queries[0].query, /SELECT default_start_page AS "defaultStartPage"/);
  }
});
