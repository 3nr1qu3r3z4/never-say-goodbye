import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const packagePath = process.env.FAMILY_CALENDAR_TEST_PGLITE;

function load(file, dependencies) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, Date, console, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  return exports;
}

test("birthday migration preserves existing year visibility and defaults new birthdays to private years", {
  skip: packagePath ? false : "Set FAMILY_CALENDAR_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(packagePath);
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE schema_migrations (version text PRIMARY KEY);
      CREATE TABLE users (id text PRIMARY KEY, birth_date date, birth_year integer);
      INSERT INTO users VALUES ('existing', '1980-03-10', NULL), ('empty', NULL, NULL);`);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "057_birthday_privacy_and_reminder.sql"), "utf8");
    await db.exec(migration);
    assert.equal((await db.query("SELECT share_birthday_year FROM users WHERE id = 'existing'")).rows[0].share_birthday_year, true);
    await db.exec(`UPDATE users SET share_birthday_year = FALSE WHERE id = 'existing';
      INSERT INTO users (id, birth_date) VALUES ('new', '2000-03-10');`);
    await db.exec(migration);
    const rows = (await db.query("SELECT id, share_birthday_year FROM users ORDER BY id")).rows;
    assert.deepEqual(rows.map((row) => [row.id, row.share_birthday_year]), [["empty", false], ["existing", false], ["new", false]]);
    assert.equal((await db.query("SELECT count(*)::int AS count FROM schema_migrations")).rows[0].count, 1);
  } finally {
    await db.close();
  }
});

test("birthday reminders honor dismissal cadence and stop after a birthday is added", {
  skip: packagePath ? false : "Set FAMILY_CALENDAR_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(packagePath);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(`INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', '2026', '2026');`);
    const sql = async (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(text, values)).rows;
    };
    const dbModule = { getSql: () => sql };
    const reminder = load("lib/birthday-reminder.ts", { "server-only": {}, "@/lib/db": dbModule });
    const action = load("app/actions/birthday-reminder.ts", {
      "next/cache": { revalidatePath() {} }, "@/lib/auth": { requireUser: async () => ({ id: "owner" }) }, "@/lib/db": dbModule,
    });
    assert.equal(await reminder.shouldRemindAboutBirthday("owner"), true);
    await action.dismissBirthdayReminder();
    assert.equal(await reminder.shouldRemindAboutBirthday("owner"), false);
    await db.exec("UPDATE users SET birthday_reminder_dismissed_at = CURRENT_TIMESTAMP - INTERVAL '29 days' WHERE id = 'owner'");
    assert.equal(await reminder.shouldRemindAboutBirthday("owner"), false);
    await db.exec("UPDATE users SET birthday_reminder_dismissed_at = CURRENT_TIMESTAMP - INTERVAL '31 days' WHERE id = 'owner'");
    assert.equal(await reminder.shouldRemindAboutBirthday("owner"), true);
    await db.exec("UPDATE users SET birth_date = '2000-03-10' WHERE id = 'owner'");
    assert.equal(await reminder.shouldRemindAboutBirthday("owner"), false);
    await assert.rejects(reminder.shouldRemindAboutBirthday("unknown"), /unknown account/);
  } finally {
    await db.close();
  }
});
