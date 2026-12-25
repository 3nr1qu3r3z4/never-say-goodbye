import assert from "node:assert/strict";
import * as crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relative, dependencies = {}, env = {}) {
  const source = fs.readFileSync(path.join(root, relative), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, process: { env }, Date, console, Response, Buffer,
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

test("Forever reconciliation preserves transfers and does not regrant on replay", {
  skip: process.env.SIGNUP_TEST_PGLITE ? false : "Set SIGNUP_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.SIGNUP_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(`
      DELETE FROM schema_migrations WHERE version = '082_verified_signup_forever';
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['former', 'successor', 'existing']) id;
      INSERT INTO lifetime_memberships (id, current_owner_user_id)
        VALUES ('11111111-1111-4111-8111-111111111111', 'successor');
      INSERT INTO successor_transfers (membership_id, original_owner_user_id, successor_user_id, successor_previous_membership)
        VALUES ('11111111-1111-4111-8111-111111111111', 'former', 'successor', 'free');
      INSERT INTO beta_access_reviews (user_id, status) VALUES ('existing', 'not-grandfathered');
    `);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "082_verified_signup_forever.sql"), "utf8");
    await db.exec(migration);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM users WHERE membership = 'legacy-forever' AND theme_access_grandfathered")).rows[0].n, 3);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM lifetime_memberships WHERE current_owner_user_id IS NOT NULL")).rows[0].n, 3);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM beta_access_reviews WHERE status = 'grandfathered'")).rows[0].n, 3);
    assert.equal((await db.query("SELECT current_owner_user_id FROM lifetime_memberships WHERE id = '11111111-1111-4111-8111-111111111111'")).rows[0].current_owner_user_id, "successor");
    assert.equal((await db.query("SELECT original_owner_user_id FROM successor_transfers WHERE membership_id = '11111111-1111-4111-8111-111111111111'")).rows[0].original_owner_user_id, "former");
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('later', 'later@example.test', 'hash', 'Later', 'Test', 'Later', 'full-name', 'free', '2026', '2026');
    `);
    await db.exec(migration);
    assert.equal((await db.query("SELECT membership FROM users WHERE id = 'later'")).rows[0].membership, "free");
  } finally {
    await db.close();
  }
});

test("signup verification gates activation, handles resend and protects existing accounts", {
  skip: process.env.SIGNUP_TEST_PGLITE ? false : "Set SIGNUP_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.SIGNUP_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "078_signup_email_verification.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "078_signup_email_verification.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "082_verified_signup_forever.sql"), "utf8"));
    const sql = async (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(text, values)).rows;
    };
    sql.transaction = (queries) => Promise.all(queries);
    const now = new Date().toISOString();
    await db.query(`INSERT INTO users (id,email,username,password_hash,first_name,last_name,display_name,display_style,membership,created_at,updated_at)
      VALUES ('existing','existing@example.test','existing','old-hash','Existing','User','Existing User','full-name','free',$1,$1)`, [now]);
    await db.query("INSERT INTO sessions (token_hash,user_id,expires_at,created_at) VALUES ('old-session','existing','2099-01-01',$1)", [now]);

    let deliveryFails = false;
    const sent = [];
    const email = {
      getEmailConfig: () => ({ apiKey: "test-key", origin: "https://example.test", from: "from@example.test" }),
      sendEmail: async (_config, to, subject, text) => {
        if (deliveryFails) throw new Error("delivery unavailable");
        sent.push({ to, subject, text });
      },
    };
    const locale = loadModule("lib/locales/signup-verification.ts");
    const verifier = loadModule("lib/signup-verification.ts", {
      "server-only": {}, "node:crypto": crypto, "next/headers": { headers: async () => ({ get: () => "192.0.2.1" }) },
      "@/lib/db": { getSql: () => sql }, "@/lib/email": email,
      "@/lib/locales/signup-verification": locale,
    });
    const password = {
      hashSecret: async (value) => `hash:${value}`,
      verifySecret: async (value, hash) => hash === `hash:${value}`,
    };
    let sessionsCreated = 0;
    const linked = [];
    const invitations = {
      getConnectedLivesInvitationFromCookie: async () => null,
      linkConnectedLivesInvitationToUser: async (id, email) => {
        linked.push({ id, email });
        return { status: "none" };
      },
    };
    const common = {
      "node:crypto": crypto, "@/lib/db": { getSql: () => sql }, "@/lib/password": password,
      "@/lib/account-validation": loadModule("lib/account-validation.ts"),
      "@/lib/signup-verification": verifier, "@/lib/locales/signup-verification": locale,
      "@/lib/request-language": { getGuestLanguage: async () => "es" },
      "@/lib/connected-lives-invitations": invitations, "@/lib/site-analytics": { attributeSignup: async () => {} },
    };
    const signup = loadModule("app/actions/auth.ts", {
      ...common, "next/navigation": { redirect: () => { throw new Error("unexpected redirect"); } },
      "@/lib/auth": { createSession: async () => { sessionsCreated++; }, deleteCurrentSession: async () => {} },
      "@/lib/start-page": { getUserStartPage: async () => "/dashboard" },
      "@/lib/family-calendar": loadModule("lib/family-calendar.ts"),
      "@/lib/locales/auth": loadModule("lib/locales/auth.ts"),
      "@/lib/locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts"),
      "@/lib/locales/connected-lives-invitation": loadModule("lib/locales/connected-lives-invitation.ts"),
    });
    const verification = loadModule("app/actions/signup-verification.ts", {
      ...common, "@/lib/language": loadModule("lib/language.ts"),
    });
    const registration = new FormData();
    for (const [key, value] of Object.entries({
      firstName: "Jane", lastName: "Doe", email: "jane@example.test", username: "jane",
      password: "password1", confirmPassword: "password1", displayStyle: "full-name",
      membership: "legacy-forever", discoverability: "private", terms: "on", visibilityAcknowledgment: "on",
    })) registration.set(key, value);
    assert.equal((await signup.signupAction({}, registration)).verificationPending, true);
    assert.equal(sessionsCreated, 0);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM users WHERE email = 'jane@example.test'")).rows[0].n, 0);
    assert.match(sent[0].subject, /Verifica/);
    const token = sent[0].text.match(/#token=([A-Za-z0-9_-]+)/)[1];
    const verifyForm = (value, secret) => { const f = new FormData(); f.set("token", value); f.set("password", secret); return f; };
    assert.match((await verification.activateSignup({}, verifyForm(token, "bad-password"))).error, /contraseña/);
    await db.query("UPDATE pending_signups SET token_expires_at = clock_timestamp() - interval '1 second'");
    assert.match((await verification.activateSignup({}, verifyForm(token, "password1"))).error, /caducado/);
    await db.query("UPDATE signup_verification_limits SET last_attempt_at = clock_timestamp() - interval '2 minutes'");
    const resend = new FormData(); resend.set("email", "jane@example.test"); resend.set("password", "password1");
    assert.ok((await verification.resendSignupVerification({}, resend)).message);
    const newToken = sent[1].text.match(/#token=([A-Za-z0-9_-]+)/)[1];
    assert.notEqual(newToken, token);
    assert.match((await verification.activateSignup({}, verifyForm(token, "password1"))).error, /caducado/);
    const simultaneous = await Promise.all([
      verification.activateSignup({}, verifyForm(newToken, "password1")),
      verification.activateSignup({}, verifyForm(newToken, "password1")),
    ]);
    assert.equal(simultaneous.filter((result) => result.success).length, 1);
    assert.match((await verification.activateSignup({}, verifyForm(newToken, "password1"))).error, /caducado/);
    const [account] = (await db.query("SELECT id, membership, email_verified_at, preferred_language FROM users WHERE email = 'jane@example.test'")).rows;
    assert.deepEqual(linked, [{ id: account.id, email: "jane@example.test" }]);
    assert.ok(account.email_verified_at);
    assert.equal(account.membership, "legacy-forever");
    assert.equal(account.preferred_language, "es");
    assert.equal((await db.query("SELECT status FROM beta_access_reviews WHERE user_id = $1", [account.id])).rows[0].status, "grandfathered");
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM lifetime_memberships WHERE current_owner_user_id = $1", [account.id])).rows[0].n, 1);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM legacy_trees WHERE owner_user_id = $1", [account.id])).rows[0].n, 1);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM sessions WHERE user_id = $1", [account.id])).rows[0].n, 0);
    assert.equal((await db.query("SELECT email_verified_at FROM users WHERE id = 'existing'")).rows[0].email_verified_at, null);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM sessions WHERE token_hash = 'old-session'")).rows[0].n, 1);
    await db.query(`INSERT INTO account_email_change_requests (user_id, old_email, password_hash, new_email, token_hash, expires_at)
      VALUES ('existing', 'existing@example.test', 'old-hash', 'changed@example.test', 'change-token', clock_timestamp() + interval '1 hour')`);
    assert.equal((await db.query("SELECT confirm_account_email_change('existing', 'change-token') AS confirmed")).rows[0].confirmed, true);
    const [changed] = (await db.query("SELECT email, email_verified_at FROM users WHERE id = 'existing'")).rows;
    assert.equal(changed.email, "changed@example.test");
    assert.ok(changed.email_verified_at);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM sessions WHERE token_hash = 'old-session'")).rows[0].n, 0);

    await db.query(`INSERT INTO pending_signups (id, email, username, password_hash, details, token_hash, token_expires_at)
      SELECT lpad(i::text, 8, '0') || '-0000-4000-8000-000000000000', 'many@example.test', 'many' || i,
        'hash:other-password', '{"preferredLanguage":"en"}'::jsonb, 'many-token-' || i, clock_timestamp() + interval '1 day'
      FROM generate_series(1, 25) AS i`);
    await db.query(`INSERT INTO pending_signups (id, email, username, password_hash, details, token_hash, token_expires_at)
      VALUES ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'many@example.test', 'many-target',
        'hash:target-password', '{"preferredLanguage":"en"}'::jsonb, 'target-old-token', clock_timestamp() + interval '1 day')`);
    const many = new FormData(); many.set("email", "many@example.test"); many.set("password", "target-password");
    const before = sent.length;
    const page = await verification.resendSignupVerification({}, many);
    assert.ok(page.cursor);
    assert.equal(sent.length, before);
    const throttled = await verification.resendSignupVerification(page, many);
    assert.equal(throttled.error, locale.signupVerificationMessages.es.throttled);
    assert.equal(throttled.cursor, page.cursor);
    await db.query("UPDATE signup_verification_limits SET last_attempt_at = clock_timestamp() - interval '2 minutes'");
    const result = await verification.resendSignupVerification(throttled, many);
    assert.ok(result.message);
    assert.equal(result.cursor, undefined);
    assert.equal(sent.length, before + 1);
    assert.equal(sent.at(-1).to, "many@example.test");
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM pending_signups WHERE email = 'many@example.test' AND token_hash <> 'target-old-token' AND username = 'many-target'")).rows[0].n, 1);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM pending_signups WHERE email = 'many@example.test' AND username <> 'many-target' AND token_hash = 'many-token-' || substring(username from 5)")).rows[0].n, 25);
    assert.equal(verifier.validResendCursor("many@example.test", "different-password", page.cursor, page.cursorSignature), false);
    assert.equal(verifier.validResendCursor("other@example.test", "target-password", page.cursor, page.cursorSignature), false);

    registration.set("email", "other@example.test"); registration.set("username", "other");
    deliveryFails = true;
    const failed = await signup.signupAction({}, registration);
    assert.equal(failed.verificationPending, true);
    assert.equal(failed.deliveryFailed, true);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM users WHERE email = 'other@example.test'")).rows[0].n, 0);
    await db.query("UPDATE pending_signups SET created_at = clock_timestamp() - interval '7 days 1 second', expires_at = clock_timestamp() - interval '1 second' WHERE email = 'other@example.test'");
    await db.query(`INSERT INTO signup_verification_limits (key_hash, last_attempt_at) VALUES
      ('cleanup-old', clock_timestamp() - interval '25 hours'),
      ('cleanup-recent', clock_timestamp() - interval '1 hour')`);
    const expired = await db.query("SELECT COUNT(*)::int AS n FROM pending_signups WHERE email = 'other@example.test' AND expires_at > clock_timestamp()");
    assert.equal(expired.rows[0].n, 0);
    const cleanup = loadModule("app/api/cron/pending-signups/route.ts", {
      "next/server": { connection: async () => {} }, "@/lib/db": { getSql: () => sql },
    }, { CRON_SECRET: "cleanup-secret" });
    assert.equal((await cleanup.GET(new Request("https://example.test/api/cron/pending-signups"))).status, 401);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM pending_signups WHERE email = 'other@example.test'")).rows[0].n, 1);
    assert.equal((await cleanup.GET(new Request("https://example.test/api/cron/pending-signups", {
      headers: { authorization: "Bearer cleanup-secret" },
    }))).status, 204);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM pending_signups WHERE email = 'other@example.test'")).rows[0].n, 0);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM pending_signups WHERE email = 'many@example.test'")).rows[0].n, 26);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM users WHERE id = 'existing'")).rows[0].n, 1);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM signup_verification_limits WHERE key_hash = 'cleanup-old'")).rows[0].n, 0);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM signup_verification_limits WHERE key_hash = 'cleanup-recent'")).rows[0].n, 1);
  } finally {
    await db.close();
  }
});
