import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToReadableStream } from "react-dom/server";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, "lib", "sr-moment-tech.ts"), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const exports = {};
vm.runInNewContext(compiled, { exports });

test("questions match supported guidance in English and Spanish without guessing unknown topics", () => {
  for (const [question, expected] of [
    ["How do I create a Cannot Open Until video?", 0], ["Who can receive this?", 0], ["¿Quién es el destinatario?", 0],
    ["How do I upload a video?", 1], ["¿Cómo subo un archivo?", 1],
    ["Can I write a message?", 2], ["¿Cómo escribo un mensaje?", 2],
    ["When does it open?", 3], ["¿Cuál es la fecha de apertura?", 3],
    ["How do I save a draft?", 4], ["¿Cómo guardo el borrador?", 4],
    ["How do I change my password?", null], ["What is Cannot Open Until?", null], ["", null],
  ]) assert.equal(exports.findMomentTechStep(question), expected, question);
});

test("video and review guidance reflect the existing editor and immediate upload", () => {
  const editor = fs.readFileSync(path.join(root, "app", "create-moment", "moment-editor.tsx"), "utf8");
  const steps = exports.momentTechCopy.en.steps;
  for (const label of ["Who is this for?", "Bring This Moment To Life", "Written Message", "Open on specific date and time", "Save Draft", "Preview", "Send Moment"]) {
    assert.ok(editor.includes(label), `editor should contain ${label}`);
  }
  assert.match(steps[1].text, /upload begins when you choose the file/i);
  assert.match(steps[1].text, /editor has no recorder/i);
  assert.match(steps[4].text, /recipient in the form/i);
});

test("the assistant is limited to signed-in users in enabled non-production environments", async () => {
  let user = { id: "member", preferredLanguage: "en", timeZone: "UTC" };
  let allowed = true;
  const env = {};
  const empty = { default: () => null };
  const dependencies = {
    "react/jsx-runtime": jsxRuntime,
    react: React,
    "next/font/google": { Geist: () => ({ variable: "" }), Geist_Mono: () => ({ variable: "" }) },
    "next/link": { default: ({ children }) => React.createElement("a", null, children) },
    "./site-navigation": empty, "./site-visit-tracker": empty, "./account-activity-tracker": empty,
    "./current-theme": empty, "./global-family-feed": empty, "./account-time-zone": empty,
    "./sr-moment-tech": { default: ({ canSend }) => React.createElement("div", { "data-assistant": String(canSend) }) },
    "./error-language": { ErrorLanguageProvider: ({ children }) => children },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => allowed },
    "@/lib/request-language": { getRequestLanguage: async () => "en" },
    "@/lib/translations": { getTranslations: () => ({ homepage: {}, navigation: {} }) },
    "./globals.css": {},
  };
  const layoutSource = fs.readFileSync(path.join(root, "app", "layout.tsx"), "utf8");
  const layoutCode = ts.transpileModule(layoutSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const layout = {};
  vm.runInNewContext(layoutCode, {
    exports: layout, process: { env },
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  const render = async () => new Response(await renderToReadableStream(await layout.default({ children: null }))).text();

  assert.doesNotMatch(await render(), /data-assistant/);
  env.SR_MOMENT_TECH_ENABLED = "true";
  assert.match(await render(), /data-assistant="true"/);
  allowed = false;
  assert.match(await render(), /data-assistant="false"/);
  user = null;
  assert.doesNotMatch(await render(), /data-assistant/);
  user = { id: "member", preferredLanguage: "en", timeZone: "UTC" };
  env.VERCEL_ENV = "production";
  assert.doesNotMatch(await render(), /data-assistant/);
});
