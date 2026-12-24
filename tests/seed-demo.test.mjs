import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function runSeed(password, databaseUrl = "postgresql://test:test@localhost/test") {
  const env = {
    SystemRoot: process.env.SystemRoot,
    NODE_ENV: "development",
    SEED_DEMO_DATA: "1",
    DATABASE_URL: databaseUrl,
  };
  if (password !== undefined) env.DEMO_SEED_PASSWORD = password;
  return spawnSync(process.execPath, [path.join(root, "scripts", "seed-demo.mjs")], {
    cwd: root, env, encoding: "utf8",
  });
}

test("demo seeding rejects missing or invalid passwords before connecting", () => {
  for (const password of [undefined, "", "x".repeat(7), "x".repeat(129)]) {
    const result = runSeed(password);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Set DEMO_SEED_PASSWORD/);
  }
});

test("demo seeding retains remote safeguards without logging the password", () => {
  for (const password of ["x".repeat(8), "x".repeat(128)]) {
    const result = runSeed(password, "postgresql://test:test@remote.example.test/test");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Remote databases require DEMO_SEED_ALLOW_REMOTE/);
    assert.doesNotMatch(result.stdout + result.stderr, new RegExp(password));
  }
});

test("successful demo seeding never logs the supplied credential", () => {
  const password = "x".repeat(16);
  const code = `
    import { readFile } from "node:fs/promises";
    import { SourceTextModule, SyntheticModule } from "node:vm";
    import { randomBytes, scryptSync } from "node:crypto";
    const source = await readFile(process.argv[1], "utf8");
    const module = new SourceTextModule(source);
    await module.link((specifier) => {
      if (specifier === "node:crypto") {
        return new SyntheticModule(["randomBytes", "scryptSync"], function () {
          this.setExport("randomBytes", randomBytes);
          this.setExport("scryptSync", scryptSync);
        });
      }
      if (specifier === "@neondatabase/serverless") {
        return new SyntheticModule(["neon"], function () {
          this.setExport("neon", () => async (strings, ...values) =>
            strings.join("?").includes("INSERT INTO users") ? [{ id: values[0] }] : []);
        });
      }
      throw new Error("Unexpected import");
    });
    await module.evaluate();
  `;
  const result = spawnSync(process.execPath, [
    "--experimental-vm-modules", "--input-type=module", "--eval", code,
    path.join(root, "scripts", "seed-demo.mjs"),
  ], {
    cwd: root,
    env: {
      SystemRoot: process.env.SystemRoot,
      NODE_ENV: "development",
      SEED_DEMO_DATA: "1",
      DATABASE_URL: "postgresql://test:test@localhost/test",
      DEMO_SEED_PASSWORD: password,
    },
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Demo seed complete\./);
  assert.doesNotMatch(result.stdout + result.stderr, new RegExp(password));
});
