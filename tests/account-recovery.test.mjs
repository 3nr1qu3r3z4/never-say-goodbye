import assert from "node:assert/strict";
import * as crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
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
      if (name === "@/lib/signup-verification" && !(name in dependencies)) return {};
      if (name === "@/lib/locales/signup-verification" && !(name in dependencies)) return {};
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
    Date,
    console,
  });
  return exports;
}

function createHarness(language = "en", visitorLanguage = "en", failConfig = false) {
  const state = {
    attempts: new Set(),
    tokenHash: null,
    expired: false,
    passwordHash: "old",
    sessions: 1,
    emails: [],
    queries: [],
    failReset: "",
  };
  const sql = async (strings, ...values) => {
    const query = strings.join("?");
    state.queries.push(query);
    if (query.includes("INSERT INTO account_recovery_attempts")) {
      const key = `${values[0]}:${values[1]}`;
      if (state.attempts.has(key)) return [];
      state.attempts.add(key);
      return [{ email_hash: values[0] }];
    }
    if (query.includes("SELECT id, email, username")) {
      return values[0] === "person@example.test"
        ? [{ id: "user-1", email: values[0], username: "person_1", preferredLanguage: language }]
        : [];
    }
    if (query.includes("INSERT INTO password_reset_tokens")) {
      state.tokenHash = values[1];
      state.expired = false;
      return [];
    }
    if (query.includes("SELECT user_id FROM password_reset_tokens")) {
      if (state.failReset === "lookup") throw new Error("Database unavailable");
      return values[0] === state.tokenHash && !state.expired
        ? [{ user_id: "user-1" }]
        : [];
    }
    if (query.includes("WITH consumed AS")) {
      if (state.failReset === "update") throw new Error("Database unavailable");
      assert.match(query, /DELETE FROM password_reset_tokens/);
      assert.match(query, /expires_at > CURRENT_TIMESTAMP/);
      assert.match(query, /DELETE FROM sessions/);
      if (values[0] !== state.tokenHash || state.expired) return [];
      state.tokenHash = null;
      state.passwordHash = values[1];
      state.sessions = 0;
      return [{ id: "user-1" }];
    }
    throw new Error("Unexpected query");
  };
  const validation = loadModule("lib/account-validation.ts");
  const actions = loadModule("app/actions/account-recovery.ts", {
    "node:crypto": crypto,
    "@/lib/db": { getSql: () => sql },
    "@/lib/password": { hashSecret: async (password) => `hashed:${password}` },
    "@/lib/account-validation": validation,
    "@/lib/language": loadModule("lib/language.ts"),
    "@/lib/locales/recovery-email": loadModule("lib/locales/recovery-email.ts"),
    "@/lib/locales/recovery": loadModule("lib/locales/recovery.ts"),
    "@/lib/request-language": { getRequestLanguage: async () => visitorLanguage },
    "@/lib/recovery-email": {
      getRecoveryConfig: () => {
        if (failConfig) throw new Error("Missing configuration");
        return { origin: "https://example.test", rateLimitSecret: "a".repeat(32) };
      },
      sendRecoveryEmail: async (_config, to, subject, text) => {
        state.emails.push({ to, subject, text });
      },
    },
  });

  return { actions, state };
}

function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

test("recovery emails use the recipient account language without revealing account existence", async () => {
  const { actions, state } = createHarness("es");
  const known = await actions.recoverUsername({}, form({ email: "person@example.test" }));
  const unknown = await actions.recoverUsername({}, form({ email: "missing@example.test" }));
  assert.equal(known.message, unknown.message);
  assert.match(state.emails[0].subject, /nombre de usuario/);
  assert.match(state.emails[0].text, /person_1/);
  await actions.recoverPassword({}, form({ email: "person@example.test" }));
  assert.match(state.emails[1].subject, /contraseña/);
  assert.match(state.emails[1].text, /30 minutos/);
  assert.match(state.emails[1].text, /#token=/);
});

test("Spanish recovery responses do not reveal account existence", async () => {
  const { actions } = createHarness("en", "es");
  const known = await actions.recoverUsername({}, form({ email: "person@example.test" }));
  const unknown = await actions.recoverUsername({}, form({ email: "missing@example.test" }));
  assert.equal(known.message, unknown.message);
  assert.match(known.message, /instrucciones para recuperar/);
  assert.match((await actions.recoverPassword({}, form({ email: "invalid" }))).error, /correo electrónico válida/);
  assert.match((await actions.resetPassword({}, form({ token: "invalid" }))).error, /no es válido o ha vencido/);
  const token = "a".repeat(43);
  assert.match((await actions.resetPassword({}, form({ token, password: "short", confirmPassword: "short" }))).error, /entre 8 y 128 caracteres/);
  assert.match((await actions.resetPassword({}, form({ token, password: "long-password", confirmPassword: "different" }))).error, /no coinciden/);
});

test("recovery request failures are localized without revealing account existence", async () => {
  for (const [language, expected] of [["en", /could not process your request/], ["es", /No pudimos procesar tu solicitud/]]) {
    const { actions } = createHarness("en", language, true);
    for (const action of [actions.recoverPassword, actions.recoverUsername]) {
      const result = await action({}, form({ email: "person@example.test" }));
      assert.match(result.error, expected);
      assert.equal(result.message, undefined);
    }
  }
});

test("recovery pages provide localized metadata and preserve reset referrer policy", async () => {
  const locales = loadModule("lib/locales/recovery.ts");
  for (const [route, spanishTitle, englishTitle, referrer] of [
    ["forgot-password", "Recuperar contraseña", "Forgot Password", undefined],
    ["forgot-username", "Recuperar nombre de usuario", "Forgot Username", undefined],
    ["reset-password", "Restablecer contraseña", "Reset Password", "no-referrer"],
  ]) {
    let language = "es";
    const page = loadModule(`app/${route}/page.tsx`, {
      react: React, "react/jsx-runtime": jsxRuntime,
      "@/app/account-recovery/recovery-form": { default: () => null },
      "./reset-form": { default: () => null },
      "@/lib/request-language": { getRequestLanguage: async () => language },
      "@/lib/locales/recovery": locales,
    });
    const spanish = await page.generateMetadata();
    assert.match(spanish.title, new RegExp(spanishTitle));
    assert.match(spanish.description, /contraseña|nombre de usuario/);
    assert.equal(spanish.openGraph.title, spanish.title);
    assert.equal(spanish.openGraph.description, spanish.description);
    assert.equal(spanish.twitter.title, spanish.title);
    assert.equal(spanish.twitter.description, spanish.description);
    assert.equal(spanish.referrer, referrer);
    const content = await page.default().props.children.type();
    assert.equal(content.props.language, "es");
    language = "en";
    assert.match((await page.generateMetadata()).title, new RegExp(englishTitle));
  }
});

test("recovery forms render Spanish success, error and reset states", () => {
  const locale = loadModule("lib/locales/recovery.ts");
  let state = {}, token = "token";
  const shell = loadModule("app/account-recovery/recovery-shell.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
    "@/lib/locales/recovery": locale,
  }).default;
  const fakeReact = { ...React, useActionState: () => [state, () => {}, false], useEffect: () => {},
    useRef: () => ({ current: false }), useState: () => [token, () => {}] };
  const dependencies = {
    react: fakeReact, "react/jsx-runtime": jsxRuntime,
    "@/app/actions/account-recovery": {},
    "@/app/account-recovery/recovery-shell": { default: shell },
    "./recovery-shell": { default: shell },
    "@/lib/locales/recovery": locale,
    "@/app/password-input": { default: ({ showLabel }) => React.createElement("button", { "aria-label": showLabel }) },
  };
  const recovery = loadModule("app/account-recovery/recovery-form.tsx", dependencies).default;
  state = { error: "Introduce una dirección de correo electrónico válida." };
  let html = renderToStaticMarkup(recovery({ purpose: "username", language: "es" }));
  assert.match(html, /¿Olvidaste tu nombre de usuario\?/);
  assert.match(html, /correo electrónico válida/);
  state = { message: "Se han enviado las instrucciones." };
  html = renderToStaticMarkup(recovery({ purpose: "password", language: "es" }));
  assert.match(html, /Si existe una cuenta/);
  assert.match(html, /Volver a iniciar sesión/);
  state = { error: "Las contraseñas no coinciden." };
  const reset = loadModule("app/reset-password/reset-form.tsx", dependencies).default;
  html = renderToStaticMarkup(reset({ language: "es" }));
  assert.match(html, /Mostrar nueva contraseña/);
  assert.match(html, /Las contraseñas no coinciden/);
  token = "";
  html = renderToStaticMarkup(reset({ language: "es" }));
  assert.match(html, /Este enlace de restablecimiento no es válido/);
  token = null;
  state = {};
  html = renderToStaticMarkup(reset({ language: "es" }));
  assert.match(html, /Comprobando tu enlace de restablecimiento/);
  state = { message: "Tu contraseña se ha restablecido. Ahora puedes iniciar sesión." };
  html = renderToStaticMarkup(reset({ language: "es" }));
  assert.match(html, /Tu contraseña se ha restablecido/);
});

test("recovery email browser validation follows the selected language and clears after correction", () => {
  const recovery = loadModule("app/account-recovery/recovery-form.tsx", {
    react: { ...React, useActionState: () => [{}, () => {}, false] },
    "react/jsx-runtime": jsxRuntime,
    "@/app/actions/account-recovery": {},
    "./recovery-shell": { default: () => null },
    "@/lib/locales/recovery": loadModule("lib/locales/recovery.ts"),
  }).default;
  for (const purpose of ["username", "password"]) {
    for (const [language, expected] of [["en", "Enter a valid email address."], ["es", "Introduce una dirección de correo electrónico válida."]]) {
      const formElement = recovery({ purpose, language }).props.children;
      const field = React.Children.toArray(formElement.props.children)[0];
      const input = React.Children.toArray(field.props.children)[1];
      let validationMessage;
      const event = { currentTarget: { setCustomValidity: (value) => { validationMessage = value; } } };
      input.props.onInvalid(event);
      assert.equal(validationMessage, expected);
      input.props.onInput(event);
      assert.equal(validationMessage, "");
    }
  }
});

test("signup verification browser validation follows the selected language", () => {
  const recoveryMessages = loadModule("lib/locales/recovery.ts");
  const signupMessages = loadModule("lib/locales/signup-verification.ts");
  for (const [language, emailMessage, passwordMessage] of [
    ["en", "Enter a valid email address.", "Your password must be between 8 and 128 characters."],
    ["es", "Introduce una dirección de correo electrónico válida.", "Tu contraseña debe tener entre 8 y 128 caracteres."],
  ]) {
    for (const token of ["", "token"]) {
      const verification = loadModule("app/verify-email/verification-form.tsx", {
        react: { ...React, useActionState: () => [{}, () => {}, false], useEffect: () => {}, useRef: () => ({ current: null }), useState: () => [token, () => {}] },
        "react/jsx-runtime": jsxRuntime,
        "next/link": { default: () => null },
        "@/app/actions/signup-verification": {},
        "@/app/account-recovery/recovery-shell": { default: () => null },
        "@/app/password-input": { default: () => null },
        "@/lib/locales/recovery": recoveryMessages,
        "@/lib/locales/signup-verification": signupMessages,
      }).default;
      const fields = [];
      function visit(node) {
        if (!React.isValidElement(node)) return;
        if (typeof node.type === "function" && node.type.name === "ResendForm") return visit(node.type(node.props));
        if (node.props.onInvalid) fields.push(node);
        React.Children.forEach(node.props.children, visit);
      }
      visit(verification({ language }));
      assert.equal(fields.length, token ? 3 : 2);
      for (const field of fields) {
        let validationMessage;
        const event = { currentTarget: { setCustomValidity: (value) => { validationMessage = value; } } };
        field.props.onInvalid(event);
        assert.equal(validationMessage, field.props.name === "email" ? emailMessage : passwordMessage);
        field.props.onInput(event);
        assert.equal(validationMessage, "");
      }
    }
  }
});

test("reset password browser validation follows the selected language for both fields", () => {
  const reset = loadModule("app/reset-password/reset-form.tsx", {
    react: { ...React, useActionState: () => [{}, () => {}, false], useEffect: () => {},
      useRef: () => ({ current: false }), useState: () => ["token", () => {}] },
    "react/jsx-runtime": jsxRuntime, "@/app/actions/account-recovery": {},
    "@/app/account-recovery/recovery-shell": { default: () => null },
    "@/app/password-input": { default: () => null },
    "@/lib/locales/recovery": loadModule("lib/locales/recovery.ts"),
  }).default;
  for (const [language, expected] of [["en", "Your password must be between 8 and 128 characters."], ["es", "Tu contraseña debe tener entre 8 y 128 caracteres."]]) {
    const formElement = reset({ language }).props.children;
    const fields = React.Children.toArray(formElement.props.children).slice(1, 3);
    for (const field of fields) {
      const input = React.Children.toArray(field.props.children)[1];
      let validationMessage;
      const event = { currentTarget: { setCustomValidity: (value) => { validationMessage = value; } } };
      input.props.onInvalid(event);
      assert.equal(validationMessage, expected);
      input.props.onInput(event);
      assert.equal(validationMessage, "");
    }
  }
});

test("reset database failures return a localized error instead of success", async () => {
  for (const [language, expected] of [["en", /could not process your request/], ["es", /No pudimos procesar tu solicitud/]]) {
    for (const stage of ["lookup", "update"]) {
      const { actions, state } = createHarness("en", language);
      await actions.recoverPassword({}, form({ email: "person@example.test" }));
      const token = state.emails[0].text.match(/#token=([A-Za-z0-9_-]+)/)[1];
      state.failReset = stage;
      const result = await actions.resetPassword({}, form({ token, password: "new-password", confirmPassword: "new-password" }));
      assert.match(result.error, expected);
      assert.equal(result.message, undefined);
      assert.equal(state.passwordHash, "old");
      assert.equal(state.sessions, 1);
    }
  }
});

test("a successful Spanish password reset retains token and session protections", async () => {
  const { actions, state } = createHarness("es", "es");
  await actions.recoverPassword({}, form({ email: "person@example.test" }));
  const token = state.emails[0].text.match(/#token=([A-Za-z0-9_-]+)/)[1];
  const values = { token, password: "new-password", confirmPassword: "new-password" };
  assert.match((await actions.resetPassword({}, form(values))).message, /Tu contraseña se ha restablecido/);
  assert.equal(state.tokenHash, null);
  assert.equal(state.sessions, 0);
  assert.match((await actions.resetPassword({}, form(values))).error, /no es válido o ha vencido/);
});

test("username recovery sends the username without revealing unknown accounts", async () => {
  const { actions, state } = createHarness();
  const known = await actions.recoverUsername({}, form({ email: "PERSON@example.test" }));
  const unknown = await actions.recoverUsername({}, form({ email: "missing@example.test" }));
  assert.equal(known.message, "Username recovery instructions have been sent.");
  assert.equal(unknown.message, known.message);
  assert.equal(state.emails.length, 1);
  assert.match(state.emails[0].text, /person_1/);
});

test("reset tokens are hashed, single-use, and revoke sessions", async () => {
  const { actions, state } = createHarness();
  const request = await actions.recoverPassword({}, form({ email: "person@example.test" }));
  assert.equal(request.message, "Password reset instructions have been sent.");
  const token = state.emails[0].text.match(/#token=([A-Za-z0-9_-]+)/)[1];
  assert.equal(token.length, 43);
  assert.equal(state.tokenHash, crypto.createHash("sha256").update(token).digest("hex"));
  assert.notEqual(state.tokenHash, token);
  assert.ok(state.queries.some((query) => query.includes("INTERVAL '30 minutes'")));

  const invalid = await actions.resetPassword(
    {},
    form({ token, password: "new-password", confirmPassword: "different" }),
  );
  assert.equal(invalid.error, "Your passwords do not match.");
  assert.notEqual(state.tokenHash, null);

  const values = { token, password: "new-password", confirmPassword: "new-password" };
  const result = await actions.resetPassword({}, form(values));
  assert.equal(result.message, "Your password has been reset. You can now sign in.");
  assert.equal(state.passwordHash, "hashed:new-password");
  assert.equal(state.sessions, 0);
  const replay = await actions.resetPassword({}, form(values));
  assert.equal(replay.error, "This reset link is invalid or has expired.");
});

test("expired tokens cannot reset a password", async () => {
  const { actions, state } = createHarness();
  await actions.recoverPassword({}, form({ email: "person@example.test" }));
  const token = state.emails[0].text.match(/#token=([A-Za-z0-9_-]+)/)[1];
  state.expired = true;
  const result = await actions.resetPassword(
    {},
    form({ token, password: "new-password", confirmPassword: "new-password" }),
  );
  assert.equal(result.error, "This reset link is invalid or has expired.");
  assert.equal(state.passwordHash, "old");
  assert.equal(state.sessions, 1);
});

test("concurrent uses of a reset token cannot both succeed", async () => {
  const { actions, state } = createHarness();
  await actions.recoverPassword({}, form({ email: "person@example.test" }));
  const token = state.emails[0].text.match(/#token=([A-Za-z0-9_-]+)/)[1];
  const values = { token, password: "new-password", confirmPassword: "new-password" };
  const results = await Promise.all([
    actions.resetPassword({}, form(values)),
    actions.resetPassword({}, form(values)),
  ]);
  assert.equal(results.filter((result) => result.message).length, 1);
  assert.equal(results.filter((result) => result.error).length, 1);
  assert.equal(state.sessions, 0);
});

test("repeated requests are throttled without revealing account existence", async () => {
  const { actions, state } = createHarness();
  const first = await actions.recoverPassword({}, form({ email: "person@example.test" }));
  const repeated = await actions.recoverPassword({}, form({ email: "person@example.test" }));
  assert.equal(repeated.message, first.message);
  assert.equal(state.emails.length, 1);
});

test("existing email and new username both work as login identifiers", async () => {
  const validation = loadModule("lib/account-validation.ts");
  for (const [identifier, enabled] of [["PERSON@example.test", false], ["PERSON_1", true]]) {
    const calls = [];
    let sessionUser = null;
    const actions = loadModule("app/actions/auth.ts", {
      "node:crypto": crypto,
      "next/navigation": {
        redirect: (destination) => {
          assert.equal(destination, enabled ? "/moments-for-us" : "/dashboard");
          throw new Error("redirect");
        },
      },
      "@/lib/auth": {
        createSession: async (id) => { sessionUser = id; },
        deleteCurrentSession: async () => {},
      },
      "@/lib/db": {
        getSql: () => async (strings, ...values) => {
          calls.push({ text: strings.join("?"), values });
          return [{ id: "user-1", email: "person@example.test", passwordHash: "stored" }];
        },
      },
      "@/lib/password": {
        hashSecret: async () => "stored",
        verifySecret: async (password, hash) => password === "password" && hash === "stored",
      },
      "@/lib/account-validation": validation,
      "@/lib/family-calendar": loadModule("lib/family-calendar.ts"),
      "@/lib/site-analytics": { attributeSignup: async () => {} },
      "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => enabled },
      "@/lib/start-page": { getUserStartPage: async () => enabled ? "/moments-for-us" : "/dashboard" },
      "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/connected-lives-invitations": {
        getConnectedLivesInvitationFromCookie: async () => null,
        linkConnectedLivesInvitationToUser: async () => ({ status: "none" }),
      },
      "@/lib/locales/connected-lives-invitation": loadModule("lib/locales/connected-lives-invitation.ts"),
      "@/lib/locales/auth": loadModule("lib/locales/auth.ts"),
      "@/lib/locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts"),
    });
    await assert.rejects(
      actions.loginAction({}, form({ identifier, password: "password" })),
      /redirect/,
    );
    assert.equal(sessionUser, "user-1");
    assert.match(calls[0].text, /LOWER\(email\).*OR LOWER\(username\)/);
    assert.ok(calls[0].values.every((value) => value === identifier.toLowerCase()));
  }
});
