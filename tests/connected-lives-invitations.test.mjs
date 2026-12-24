import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { createRequire } from "node:module";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => {
      if (name === "@/lib/signup-verification" && !(name in dependencies)) return {
        verificationRateLimit: async () => true,
        newVerificationToken: () => ({ token: "token", hash: "hash" }),
        sendSignupVerification: async () => {},
      };
      if (name === "@/lib/locales/signup-verification" && !(name in dependencies)) {
        return loadModule("lib/locales/signup-verification.ts");
      }
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
    Date,
    process: { env: {} },
    console,
  });
  return exports;
}

function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function createInvitationHarness({ existingInvitation = false, accept = false, executeSql, language = "es", databaseFailure = false } = {}) {
  const state = { queries: [], sent: [], refreshed: [], cookieToken: "A".repeat(43) };
  const sql = async (strings, ...values) => {
    const text = strings.join("?");
    state.queries.push({ text, values });
    if (databaseFailure) throw new Error("Database unavailable");
    if (executeSql) return executeSql(strings, values);
    if (text.includes("WITH valid_invitation AS MATERIALIZED")) {
      return accept ? [{ id: "connection-id" }] : [];
    }
    if (text.includes("SELECT id FROM connected_lives_invitations")) {
      return existingInvitation ? [{ id: "existing" }] : [];
    }
    if (text.includes("SELECT connection.id")) return [];
    if (text.includes("INSERT INTO connected_lives_invitations")) return [{ id: "new-invitation" }];
    if (text.includes("WITH locks AS MATERIALIZED")) {
      return [{
        senderCount: 0,
        recipientCount: 0,
        recentInvitationCount: 0,
        sendId: "send-id",
      }];
    }
    return [];
  };
  sql.transaction = (queries) => Promise.all(queries);

  const actions = loadModule("app/actions/connected-lives-invitations.ts", {
    "node:crypto": {
      randomBytes: () => ({ toString: () => "A".repeat(43) }),
      randomUUID: () => "generated-id",
    },
    "next/headers": {
      cookies: async () => ({
        get: () => state.cookieToken ? { value: state.cookieToken } : undefined,
      }),
    },
    "next/navigation": {
      redirect: (url) => {
        state.redirect = url;
        throw new Error(`redirect:${url}`);
      },
    },
    "next/cache": { revalidatePath: (route) => { state.refreshed.push(route); } },
    "@/lib/account-validation": { emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    "@/lib/connected-lives": loadModule("lib/connected-lives.ts"),
    "@/lib/auth": {
      requireUser: async () => accept
        ? {
          id: "recipient",
          email: "invitee@example.test",
          displayName: "Invitee",
          preferredLanguage: language,
        }
        : {
          id: "inviter",
          email: "inviter@example.test",
          displayName: "Inviter",
          preferredLanguage: language,
        },
      getCurrentUser: async () => null,
    },
    "@/lib/connected-lives-invitations": {
      clearConnectedLivesInvitationToken: async () => { state.cookieToken = null; },
      connectedLivesInvitationCookieName: "nsg_connected_lives_invitation",
      findConnectedLivesInvitationByToken: async () => ({
        id: "invitation-id",
        inviterUserId: "inviter",
        inviterName: "Inviter",
        inviteeEmail: "invitee@example.test",
        inviteeEmailNormalized: "invitee@example.test",
        personalMessage: "Thinking of you.",
        status: "signed_up",
        emailStatus: "sent",
        recipientUserId: "recipient",
        connectionId: null,
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      }),
      hashConnectedLivesInvitationToken: (token) => `hash:${token}`,
      linkConnectedLivesInvitationToUser: async () => ({ status: "linked" }),
      setConnectedLivesInvitationToken: async () => {},
    },
    "@/lib/db": { getSql: () => sql },
    "@/lib/connected-lives-invitation-email": {
      sendConnectedLivesInvitationEmail: async (...args) => { state.sent.push(args); },
    },
    "@/lib/locales/connected-lives-invitation": loadModule("lib/locales/connected-lives-invitation.ts"),
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
  });
  return { actions, state };
}

test("invitation creation rejects self-invites before database access", async () => {
  const { actions, state } = createInvitationHarness();
  const result = await actions.createConnectedLivesInvitation({}, form({ email: "INVITER@example.test" }));
  assert.equal(result.error, "No puedes invitar a tu propia dirección de correo electrónico.");
  assert.equal(state.queries.length, 0);
  assert.equal(state.sent.length, 0);
});

test("clearing invitation history reports localized database errors without reporting success", async () => {
  for (const language of ["en", "es"]) {
    const { actions, state } = createInvitationHarness({ databaseFailure: true, language });
    const result = await actions.clearConnectedLivesInvitationHistory({}, form({ inviterId: "outsider" }));
    const messages = loadModule("lib/locales/connected-lives-invitation.ts").connectedLivesInvitationMessages[language];
    assert.equal(result.error, messages.clearHistoryFailed);
    assert.equal(result.message, undefined);
    assert.equal(state.refreshed.length, 0);
  }
});

test("invitation history switches Grid/List without changing the composition form and localizes clear feedback", () => {
  for (const language of ["en", "es"]) {
    let view = "grid";
    let hasCompleted = true;
    const clear = async () => ({});
    const component = loadModule("app/connected-lives/invitation-manager.tsx", {
      react: {
        ...React,
        useState: () => [view, (next) => { view = next; }],
        useId: () => "clear-hint",
        useActionState: (action) => [action === clear ? { message: "Cleared" } : {}, action, false],
      },
      "react/jsx-runtime": jsxRuntime,
      "@/app/actions/connected-lives-invitations": {
        clearConnectedLivesInvitationHistory: clear,
        createConnectedLivesInvitation: async () => ({}),
        cancelConnectedLivesInvitation: async () => ({}),
        resendConnectedLivesInvitation: async () => ({}),
      },
      "@/lib/locales/connected-lives-invitation": loadModule("lib/locales/connected-lives-invitation.ts"),
      "@/lib/locales/connected-lives-links": loadModule("lib/locales/connected-lives-links.ts"),
    }).default;
    const invitations = [{ id: "pending", email: "pending@example.test", status: "pending", emailStatus: "sent" }];
    const render = () => component({ invitations, language, hasCompleted });
    let tree = render();
    let html = renderToStaticMarkup(tree);
    assert.match(html, /<ul class="mt-4 grid gap-4 sm:grid-cols-2"/);
    assert.match(html, /role="status"[^>]*>Cleared/);
    assert.match(html, /aria-describedby="clear-hint"/);
    assert.equal(tree.props.children[0].type, "h2");
    const header = tree.props.children.at(-1).props.children[0];
    assert.equal(header.props.children[0].type, "h3");
    assert.equal(header.props.children[0].props.children, language === "es" ? "Invitaciones por correo" : "Email Invitations");
    const buttons = header.props.children[1].props.children[0].props.children;
    assert.equal(buttons[0].props["aria-pressed"], true);
    buttons[1].props.onClick();
    tree = render();
    html = renderToStaticMarkup(tree);
    assert.match(html, /<ul class="mt-4 space-y-2"/);
    assert.match(html, /<input[^>]*required=""[^>]*name="email"/);
    assert.match(html, /maxLength="500" rows="2"/);
    assert.match(html, /pending@example\.test/);
    assert.match(html, language === "es" ? /Cuadrícula[\s\S]*Lista[\s\S]*Limpiar todo/ : /Grid[\s\S]*List[\s\S]*Clear all/);
    hasCompleted = false;
    html = renderToStaticMarkup(render());
    assert.match(html, /disabled="" aria-describedby="clear-hint"/);
  }
});

test("clearing persists only for owned completed invitations and preserves connections and sends", {
  skip: process.env.CONNECTED_LIVES_TEST_PGLITE ? false : "Set CONNECTED_LIVES_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.CONNECTED_LIVES_TEST_PGLITE);
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
    const migration = fs.readFileSync(path.join(root, "db/migrations/062_connected_lives_invitation_history.sql"), "utf8");
    await db.exec("ALTER TABLE connected_lives_invitations DROP COLUMN history_cleared_at");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      SELECT id, id || '@example.test', 'hash', id, 'Test', id, 'full-name', 'free', '2026', '2026'
      FROM unnest(ARRAY['inviter', 'recipient', 'outsider']) id;
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'inviter', 'recipient', 'Recipient', 'Connected Life', 'accepted', '2026', '2026');
      INSERT INTO connected_lives_invitations (id, inviter_user_id, invitee_email, invitee_email_normalized, token_hash, status, recipient_user_id, connection_id, expires_at)
      SELECT status, 'inviter', status || '@example.test', status || '@example.test', status, status, 'recipient',
        CASE WHEN status = 'accepted' THEN 'connection' END, CURRENT_TIMESTAMP + INTERVAL '1 day'
      FROM unnest(ARRAY['pending', 'signed_up', 'accepted', 'declined', 'expired', 'cancelled']) status;
      INSERT INTO connected_lives_invitations (id, inviter_user_id, invitee_email, invitee_email_normalized, token_hash, status, expires_at)
      VALUES ('other', 'outsider', 'other@example.test', 'other@example.test', 'other', 'declined', CURRENT_TIMESTAMP);
      INSERT INTO connected_lives_invitation_sends (id, invitation_id, inviter_user_id, token_hash, expires_at, status)
      VALUES ('send', 'accepted', 'inviter', 'send-token', CURRENT_TIMESTAMP, 'sent');
    `);
    const { actions, state } = createInvitationHarness({
      executeSql: (strings, values) => db.query(strings.reduce((text, part, index) => text + (index ? `$${index}` : "") + part, ""), values).then(({ rows }) => rows),
    });
    const result = await actions.clearConnectedLivesInvitationHistory({}, form({ inviterId: "outsider" }));
    assert.ok(result.message);
    assert.deepEqual(state.refreshed, ["/connected-lives", "/dashboard"]);
    const cleared = await db.query("SELECT id FROM connected_lives_invitations WHERE history_cleared_at IS NOT NULL ORDER BY id");
    assert.deepEqual(cleared.rows.map(({ id }) => id), ["accepted", "cancelled", "declined"]);
    const visible = await db.query("SELECT id FROM connected_lives_invitations WHERE inviter_user_id = 'inviter' AND history_cleared_at IS NULL ORDER BY id LIMIT 20");
    assert.deepEqual(visible.rows.map(({ id }) => id), ["expired", "pending", "signed_up"]);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM connected_lives_invitations")).rows[0].count, 7);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM connected_lives_invitation_sends")).rows[0].count, 1);
    assert.equal((await db.query("SELECT status FROM connected_lives WHERE id = 'connection'")).rows[0].status, "accepted");
    await actions.clearConnectedLivesInvitationHistory({}, form({}));
    assert.deepEqual((await db.query("SELECT id FROM connected_lives_invitations WHERE history_cleared_at IS NOT NULL ORDER BY id")).rows, cleared.rows);
    await assert.rejects(db.query("UPDATE connected_lives_invitations SET history_cleared_at = CURRENT_TIMESTAMP WHERE id = 'pending'"), /check constraint/);
  } finally {
    await db.close();
  }
});

test("invitation creation prevents a duplicate active invite", async () => {
  const { actions, state } = createInvitationHarness({ existingInvitation: true });
  const result = await actions.createConnectedLivesInvitation({}, form({ email: "invitee@example.test" }));
  assert.equal(result.error, "Ya existe una invitación activa para este correo. Puedes reenviarla abajo.");
  assert.equal(state.sent.length, 0);
});

test("invitation creation sends localized content with the optional message", async () => {
  const { actions, state } = createInvitationHarness();
  const result = await actions.createConnectedLivesInvitation(
    {},
    form({ email: "invitee@example.test", personalMessage: "Thinking of you." }),
  );
  assert.equal(result.message, "Se envió la invitación.");
  assert.equal(state.sent.length, 1);
  assert.deepEqual(state.sent[0], [
    "invitee@example.test",
    "Inviter",
    "Thinking of you.",
    "A".repeat(43),
    "es",
  ]);
  assert.ok(state.queries.some(({ text }) => text.includes("INSERT INTO connected_lives_invitations")));
});

test("invitation email templates support English and Spanish", () => {
  const { connectedLivesInvitationEmails } = loadModule("lib/locales/connected-lives-invitation-email.ts");
  const english = connectedLivesInvitationEmails.en.text("Alex", "Remember our story.", "https://example.test/invite");
  const spanish = connectedLivesInvitationEmails.es.text("Alex", "Recuerda nuestra historia.", "https://example.test/invite");
  assert.match(english, /Alex invited you to connect/);
  assert.match(english, /Remember our story\./);
  assert.match(spanish, /Alex te invitó a conectar/);
  assert.match(spanish, /Recuerda nuestra historia\./);
  assert.match(spanish, /https:\/\/example\.test\/invite/);
});

test("acceptance is one-time and creates an unclassified Connected Lives relationship", async () => {
  const { actions, state } = createInvitationHarness({ accept: true });
  await assert.rejects(
    actions.respondToConnectedLivesInvitation({}, form({ response: "accept" })),
    /redirect:\/connected-lives\?invitation=accepted/,
  );
  assert.equal(state.redirect, "/connected-lives?invitation=accepted");
  const acceptance = state.queries.find(({ text }) => text.includes("WITH valid_invitation AS MATERIALIZED"));
  assert.ok(acceptance);
  assert.match(acceptance.text, /invitation\.status = 'signed_up'/);
  assert.match(acceptance.text, /relationship_type = NULL/);
  assert.equal(state.cookieToken, null);
});

test("login preserves an invitation and redirects to its acceptance screen", async () => {
  const events = [];
  const actions = loadModule("app/actions/auth.ts", {
    "node:crypto": { randomUUID: () => "id" },
    "next/navigation": {
      redirect: (url) => {
        events.push(`redirect:${url}`);
        throw new Error(`redirect:${url}`);
      },
    },
    "@/lib/auth": {
      createSession: async (id) => { events.push(`session:${id}`); },
      deleteCurrentSession: async () => {},
    },
    "@/lib/db": {
      getSql: () => async () => [{ id: "recipient", email: "invitee@example.test", passwordHash: "stored" }],
    },
    "@/lib/password": {
      hashSecret: async () => "hash",
      verifySecret: async (password) => password === "password1",
    },
    "@/lib/account-validation": { emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, usernamePattern: /^[a-z0-9_]{3,40}$/ },
    "@/lib/site-analytics": { attributeSignup: async () => {} },
    "@/lib/start-page": { getUserStartPage: async () => "/dashboard" },
    "@/lib/family-calendar": { validCalendarDate: () => true },
    "@/lib/request-language": { getGuestLanguage: async () => "en" },
    "@/lib/locales/auth": loadModule("lib/locales/auth.ts"),
    "@/lib/locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts"),
    "@/lib/connected-lives-invitations": {
      getConnectedLivesInvitationFromCookie: async () => null,
      linkConnectedLivesInvitationToUser: async (id, email) => {
        events.push(`linked:${id}:${email}`);
        return { status: "linked", invitationId: "invitation-id" };
      },
    },
    "@/lib/locales/connected-lives-invitation": loadModule("lib/locales/connected-lives-invitation.ts"),
  });
  await assert.rejects(
    actions.loginAction({}, form({ identifier: "invitee@example.test", password: "password1" })),
    /redirect:\/connected-lives\/invitation/,
  );
  assert.ok(events.includes("linked:recipient:invitee@example.test"));
  assert.ok(events.includes("session:recipient"));
});

test("signup validates invitation context without creating or linking an unverified account", async () => {
  const statements = [];
  const sql = async (strings, ...values) => {
    statements.push({ text: strings.join("?"), values });
    return [];
  };
  sql.transaction = (queries) => Promise.all(queries);
  const events = [];
  const actions = loadModule("app/actions/auth.ts", {
    "node:crypto": { randomUUID: () => "new-id" },
    "next/navigation": {
      redirect: (url) => {
        events.push(`redirect:${url}`);
        throw new Error(`redirect:${url}`);
      },
    },
    "@/lib/auth": {
      createSession: async () => { events.push("session"); },
      deleteCurrentSession: async () => {},
    },
    "@/lib/db": { getSql: () => sql },
    "@/lib/password": { hashSecret: async () => "password-hash", verifySecret: async () => false },
    "@/lib/account-validation": { emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, usernamePattern: /^[a-z0-9_]{3,40}$/ },
    "@/lib/site-analytics": { attributeSignup: async () => {} },
    "@/lib/start-page": { getUserStartPage: async () => "/dashboard" },
    "@/lib/family-calendar": { validCalendarDate: () => true },
    "@/lib/request-language": { getGuestLanguage: async () => "en" },
    "@/lib/locales/auth": loadModule("lib/locales/auth.ts"),
    "@/lib/locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts"),
    "@/lib/connected-lives-invitations": {
      getConnectedLivesInvitationFromCookie: async () => ({
        id: "invitation-id",
        inviteeEmailNormalized: "invitee@example.test",
        inviteeEmail: "invitee@example.test",
        status: "pending",
        emailStatus: "sent",
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      }),
      linkConnectedLivesInvitationToUser: async (id, email) => {
        events.push(`linked:${id}:${email}`);
        return { status: "linked", invitationId: "invitation-id" };
      },
    },
    "@/lib/locales/connected-lives-invitation": loadModule("lib/locales/connected-lives-invitation.ts"),
  });
  const data = form({
    firstName: "Jane",
    lastName: "Doe",
    email: "invitee@example.test",
    username: "jane_doe",
    password: "password1",
    confirmPassword: "password1",
    displayStyle: "full-name",
    membership: "legacy-forever",
    discoverability: "private",
    terms: "on",
    visibilityAcknowledgment: "on",
  });

  assert.equal((await actions.signupAction({}, data)).verificationPending, true);
  assert.ok(statements.some(({ text }) => text.includes("INSERT INTO pending_signups")));
  assert.ok(!statements.some(({ text }) => text.includes("INSERT INTO users")));
  assert.deepEqual(events, []);
});
