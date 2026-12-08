import assert from "node:assert/strict";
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

function loadModule(relativePath, dependencies = {}, globals = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports, URL, ...globals,
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

const messages = loadModule("lib/locales/billing-status.ts");
const metadataMessages = loadModule("lib/locales/metadata.ts");
const billingMessages = loadModule("lib/locales/billing.ts");

test("payment return uses account language and verifies session before displaying status", async () => {
  let user = { preferredLanguage: "es" };
  const pageModule = loadModule("app/billing/return/page.tsx", {
    react: React, "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
    "@/lib/auth": { requireUser: async () => user },
    "@/app/billing/checkout-status": { default: () => null },
    "@/lib/locales/billing-status": messages,
    "@/lib/locales/metadata": metadataMessages,
    "@/lib/request-language": { getRequestLanguage: async () => user.preferredLanguage },
  });
  const page = pageModule.default;
  const metadata = await pageModule.generateMetadata();
  assert.match(metadata.title, /Estado del pago/);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.title, metadata.title);
  const renderResult = async (session_id) => {
    const rootElement = page({ searchParams: Promise.resolve({ session_id }) });
    const content = await rootElement.props.children.type(rootElement.props.children.props);
    const result = content.props.children.props.children[2].props.children;
    return { content, result: await result.type(result.props) };
  };
  const valid = await renderResult("cs_test_123");
  assert.equal(valid.content.props.lang, "es");
  assert.equal(valid.result.props.language, "es");
  assert.equal(valid.result.props.sessionId, "cs_test_123");
  const invalid = await renderResult("x".repeat(256));
  assert.match(renderToStaticMarkup(invalid.result), /No pudimos verificar/);
  user = { preferredLanguage: "en" };
  assert.match(renderToStaticMarkup((await renderResult(undefined)).result), /could not verify/);
});

test("billing actions localize validation, typed failures and cancellation without changing outcomes", async () => {
  class BillingError extends Error { constructor(message, code) { super(message); this.code = code; } }
  class BillingConfigurationError extends Error { constructor(message, code) { super(message); this.code = code; } }
  let user = null, checkoutError = null, cancelError = null;
  const logged = [];
  const actions = loadModule("app/actions/billing.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": { redirect: (url) => { throw new Error(`redirect: ${url}`); } },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/billing": {
      BillingError,
      createCheckout: async () => { if (checkoutError) throw checkoutError; return "https://checkout.test"; },
      cancelMembershipAtPeriodEnd: async () => { if (cancelError) throw cancelError; return Date.UTC(2027, 0, 15, 12) / 1000; },
    },
    "@/lib/billing-catalog": { isBillingProductKey: (value) => value === "legacy-plus" },
    "@/lib/stripe": { BillingConfigurationError },
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
    "@/lib/locales/billing": billingMessages,
  }, { console: { error: (...args) => logged.push(args) } });
  const form = new FormData();
  form.set("product", "legacy-plus");
  assert.match((await actions.beginCheckout({}, form)).error, /Inicia sesión/);
  user = { id: "local", preferredLanguage: "es" };
  form.set("product", "invalid");
  assert.match((await actions.beginCheckout({}, form)).error, /compra válida/);
  form.set("product", "legacy-plus");
  checkoutError = new BillingError("Your account already has Legacy Forever access.", "alreadyForever");
  assert.match((await actions.beginCheckout({}, form)).error, /ya tiene acceso a Legacy Forever/);
  checkoutError = new BillingConfigurationError("Payments are not configured yet.", "notConfigured");
  assert.match((await actions.beginCheckout({}, form)).error, /pagos no están disponibles/i);
  assert.equal(logged.at(-1)[1].code, "notConfigured");
  checkoutError = null;
  await assert.rejects(actions.beginCheckout({}, form), /redirect: https/);
  assert.match((await actions.cancelMembership({}, form)).error, /Confirma la cancelación/);
  form.set("confirm", "on");
  cancelError = new BillingError("There is no active membership subscription to cancel.", "noSubscription");
  assert.match((await actions.cancelMembership({}, form)).error, /No hay una suscripción/);
  cancelError = null;
  assert.match((await actions.cancelMembership({}, form)).success, /Tu membresía terminará el.*2027/);
  user.preferredLanguage = "en";
  checkoutError = new BillingConfigurationError("The return URL must use HTTPS.", "insecureReturnUrl");
  assert.match((await actions.beginCheckout({}, form)).error, /contact support/);
  assert.equal(logged.at(-1)[1].message, checkoutError.message);
  checkoutError = new BillingError("The Stripe Price is not configured.", "priceNotConfigured");
  assert.match((await actions.beginCheckout({}, form)).error, /contact support/);
  assert.equal(logged.at(-1)[1].code, "priceNotConfigured");
  checkoutError = new Error("unexpected failure");
  await assert.rejects(actions.beginCheckout({}, form), /unexpected failure/);
  checkoutError = new BillingError("Your account already has Legacy Forever access.", "alreadyForever");
  assert.equal((await actions.beginCheckout({}, form)).error, checkoutError.message);
});

test("Spanish cancellation confirmation localizes native validation and scheduled status", () => {
  const inputs = [];
  const capture = (factory) => (type, props, key) => {
    if (type === "input") inputs.push(props);
    return factory(type, props, key);
  };
  const { CancelMembershipButton } = loadModule("app/billing/billing-buttons.tsx", {
    react: { useActionState: () => [{}, () => {}, false] },
    "react/jsx-runtime": { ...jsxRuntime, jsx: capture(jsxRuntime.jsx), jsxs: capture(jsxRuntime.jsxs) },
    "@/app/actions/billing": { beginCheckout() {}, cancelMembership() {} },
    "@/lib/locales/billing": billingMessages,
  });
  const form = CancelMembershipButton({ cancelAtPeriodEnd: false, language: "es" });
  assert.match(renderToStaticMarkup(form), /Cancelar esta membresía/);
  let message = null;
  const event = { currentTarget: { setCustomValidity: (value) => { message = value; } } };
  inputs.find((input) => input.name === "confirm").onInvalid(event);
  assert.equal(message, "Confirma la cancelación para continuar.");
  inputs.find((input) => input.name === "confirm").onInput(event);
  assert.equal(message, "");
  assert.match(renderToStaticMarkup(CancelMembershipButton({ cancelAtPeriodEnd: true, language: "es" })), /programada para cancelarse/);
});

test("payment status translations preserve confirmation, past-due, failure and error distinctions", () => {
  for (const [status, error, expected] of [
    ["active", undefined, /Pago confirmado.*compra está activa/],
    ["past_due", undefined, /Pago confirmado.*requiere atención/],
    ["failed", undefined, /Compra no activa.*No se concedió acceso/],
    ["unavailable", "failure", /No se puede verificar este pago/],
    ["unavailable", messages.billingStatusMessages.es.unreachable, /No se pudo conectar con el servicio/],
    ["pending", undefined, /Confirmando tu pago.*Stripe confirme/],
  ]) {
    const Component = loadModule("app/billing/checkout-status.tsx", {
      react: { useEffect: () => {}, useState: () => [{ status, error }, () => {}] },
      "react/jsx-runtime": jsxRuntime, "@/lib/locales/billing-status": messages,
    }).default;
    assert.match(renderToStaticMarkup(Component({ sessionId: "cs_test", language: "es" })), expected);
  }
});

test("payment status distinguishes service failure from account errors in Spanish", async () => {
  for (const [response, expected] of [
    [{ status: 503, ok: false, json: async () => ({ error: "Internal error" }) }, /No se pudo conectar/],
    [{ status: 401, ok: false, json: async () => ({ error: "Debes iniciar sesión." }) }, /Inicia sesión en la cuenta/],
  ]) {
    let effect, state = null;
    const react = {
      useEffect: (callback) => { effect = callback; },
      useState: () => [state, (value) => { state = value; }],
    };
    const Component = loadModule("app/billing/checkout-status.tsx", {
      react, "react/jsx-runtime": jsxRuntime, "@/lib/locales/billing-status": messages,
    }, { fetch: async () => response }).default;
    Component({ sessionId: "cs_test", language: "es" });
    effect();
    await new Promise((resolve) => setImmediate(resolve));
    assert.match(renderToStaticMarkup(Component({ sessionId: "cs_test", language: "es" })), expected);
  }
});

test("payment status API returns localized errors without exposing other accounts", async () => {
  let user = null;
  const route = loadModule("app/api/billing/checkout-status/route.ts", {
    "next/server": { NextResponse: { json: (body, options) => ({ body, ...options }) } },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/db": { getSql: () => async () => [] },
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
    "@/lib/locales/billing-status": messages,
  });
  let result = await route.GET(new Request("https://example.test/api/billing/checkout-status"));
  assert.equal(result.status, 401);
  assert.match(result.body.error, /iniciar sesión/);
  user = { id: "local", preferredLanguage: "es" };
  result = await route.GET(new Request("https://example.test/api/billing/checkout-status"));
  assert.equal(result.status, 400);
  assert.match(result.body.error, /no es válida/);
  result = await route.GET(new Request("https://example.test/api/billing/checkout-status?session_id=cs_test"));
  assert.equal(result.status, 404);
  assert.match(result.body.error, /No se encontró/);
});
