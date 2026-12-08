import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => {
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

function createInvitationHarness({ existingInvitation = false, accept = false } = {}) {
  const state = { queries: [], sent: [], cookieToken: "A".repeat(43) };
  const sql = async (strings, ...values) => {
    const text = strings.join("?");
    state.queries.push({ text, values });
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
    "next/cache": { revalidatePath: () => {} },
    "@/lib/account-validation": { emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    "@/lib/auth": {
      requireUser: async () => accept
        ? {
          id: "recipient",
          email: "invitee@example.test",
          displayName: "Invitee",
          preferredLanguage: "es",
        }
        : {
          id: "inviter",
          email: "inviter@example.test",
          displayName: "Inviter",
          preferredLanguage: "es",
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

test("signup preserves invitation context and links the account before redirecting", async () => {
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
    membership: "free",
    discoverability: "private",
    terms: "on",
    visibilityAcknowledgment: "on",
  });

  await assert.rejects(actions.signupAction({}, data), /redirect:\/connected-lives\/invitation/);
  assert.ok(statements.some(({ text }) => text.includes("INSERT INTO users")));
  assert.ok(events.includes("linked:new-id:invitee@example.test"));
  assert.ok(events.includes("session"));
  assert.equal(events.at(-1), "redirect:/connected-lives/invitation");
});
