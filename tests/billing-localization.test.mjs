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

function loadModule(relativePath, dependencies = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

const messages = loadModule("lib/locales/billing-status.ts");

test("payment return uses account language and verifies session before displaying status", async () => {
  let user = { preferredLanguage: "es" };
  const page = loadModule("app/billing/return/page.tsx", {
    react: React, "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
    "@/lib/auth": { requireUser: async () => user },
    "@/app/billing/checkout-status": { default: () => null },
    "@/lib/locales/billing-status": messages,
  }).default;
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

test("payment status translations preserve confirmation, past-due, failure and error distinctions", () => {
  for (const [status, error, expected] of [
    ["active", undefined, /Pago confirmado.*compra está activa/],
    ["past_due", undefined, /Pago confirmado.*requiere atención/],
    ["failed", undefined, /Compra no activa.*No se concedió acceso/],
    ["unavailable", "failure", /No se puede verificar este pago/],
    ["pending", undefined, /Confirmando tu pago.*Stripe confirme/],
  ]) {
    const Component = loadModule("app/billing/checkout-status.tsx", {
      react: { useEffect: () => {}, useState: () => [{ status, error }, () => {}] },
      "react/jsx-runtime": jsxRuntime, "@/lib/locales/billing-status": messages,
    }).default;
    assert.match(renderToStaticMarkup(Component({ sessionId: "cs_test", language: "es" })), expected);
  }
});
