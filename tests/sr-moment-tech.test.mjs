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
const academySource = fs.readFileSync(path.join(root, "lib", "moment-tech-academy.ts"), "utf8");
const academy = {};
vm.runInNewContext(ts.transpileModule(academySource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: academy });

test("Lesson 1 matches representative questions in both languages", () => {
  for (const [id, english, spanish] of [
    ["gettingStarted", "How do I get started?", "¿Cómo empiezo?"],
    ["registration", "How do I create an account?", "¿Cómo me registro?"],
    ["signIn", "How do I sign in?", "¿Cómo iniciar sesión?"],
    ["signOut", "How do I sign out?", "¿Cómo cerrar sesión?"],
    ["emailVerification", "How do I verify my email?", "¿Cómo verifico mi correo?"],
    ["password", "I forgot my password", "Olvidé mi contraseña"],
    ["dashboard", "Where is my dashboard?", "¿Dónde está mi panel principal?"],
    ["profile", "Where is my profile?", "¿Dónde está mi perfil?"],
    ["profileSetup", "How do I set up my profile?", "¿Cómo configurar mi perfil?"],
    ["name", "How do I change my name?", "¿Cómo cambio mi nombre?"],
    ["language", "How do I switch to Spanish?", "¿Cómo cambio el idioma?"],
    ["navigation", "How do I navigate NSG?", "¿Cómo puedo navegar?"],
    ["moments", "Where do I find my moments?", "¿Dónde están mis momentos?"],
    ["personal", "How do I create a Personal Moment?", "¿Cómo creo un momento personal?"],
    ["settings", "Where are my account settings?", "¿Dónde están mis ajustes?"],
    ["membership", "How do I check my membership?", "¿Dónde consulto mi membresía?"],
    ["forever", "What is Legacy Forever?", "¿Qué es Legacy Forever?"],
  ]) {
    for (const question of [english, spanish]) assert.equal(academy.findAcademyLesson(question, "/dashboard"), id, question);
    const lesson = academy.academyLessons[id];
    for (const language of ["en", "es"]) {
      const text = lesson[language];
      for (const field of ["title", "purpose", "requirements", "troubleshooting", "link"]) assert.ok(text[field], `${id}.${language}.${field}`);
      assert.ok(text.steps.length > 0, `${id}.${language}.steps`);
    }
    const route = lesson.href.split("#")[0].slice(1).split("/");
    assert.ok(fs.existsSync(path.join(root, "app", ...route, "page.tsx")), `${id} links to an existing page`);
  }
});

test("page context helps only ambiguous questions and never overrides explicit requests", () => {
  for (const [question, route, expected] of [
    ["help here", "/my-profile", "profile"],
    ["¿Cómo hago esto?", "/my-profile/setup", "profileSetup"],
    ["What can I do here?", "/my-profile/membership", "membership"],
    ["help", "/create-moment/personal", "personal"],
    ["help", "/personal-moments/123", "moments"],
    ["help", "/dashboard", "dashboard"],
    ["help", "/family-calendar", null],
    ["Where is my profile?", "/my-profile/membership", "profile"],
    ["How do I sign in with my password?", "/dashboard", "signIn"],
    ["I cannot sign in because I forgot my password", "/dashboard", "password"],
    ["¿Cómo inicio sesión?", "/dashboard", "signIn"],
    ["Where can I find available NSG features?", "/dashboard", "navigation"],
    ["¿Qué funciones hay?", "/dashboard", "navigation"],
    ["How do I create a Cannot Open Until video?", "/dashboard", null],
    ["How do I change a calendar event?", "/my-profile", null],
  ]) assert.equal(academy.findAcademyLesson(question, route), expected, `${question} on ${route}`);
});

test("lessons preserve verified feature limits and do not invent account verification", () => {
  assert.match(academy.academyLessons.emailVerification.en.purpose, /registration.*does not have a separate email-verification step/i);
  assert.match(academy.academyLessons.personal.en.requirements, /sending and media depend on account access/i);
  assert.match(academy.academyLessons.forever.en.requirements, /permissions still apply/i);
  assert.match(academy.academyLessons.registration.en.requirements, /sign out/i);
  assert.ok(!fs.existsSync(path.join(root, "app", "verify-email", "page.tsx")));
});

test("questions match supported guidance in English and Spanish without guessing unknown topics", () => {
  for (const [question, expected] of [
    ["How do I create a Cannot Open Until video?", 0], ["Who can receive this?", 0], ["¿Quién es el destinatario?", 0],
    ["How do I upload a video?", 1], ["¿Cómo subo un archivo?", 1],
    ["Can I write a message?", 2], ["¿Cómo escribo un mensaje?", 2],
    ["When does it open?", 3], ["¿Cuál es la fecha de apertura?", 3],
    ["How do I save a draft?", 4], ["¿Cómo guardo el borrador?", 4],
    ["How do I change my password?", null], ["How do I upload a photo?", null], ["When is my calendar event?", null],
    ["¿Cómo subo una foto?", null], ["What is Cannot Open Until?", null], ["", null],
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

function assistantHarness(language, canSend, pathname = "/dashboard") {
  const states = [];
  let index = 0;
  const componentSource = fs.readFileSync(path.join(root, "app", "sr-moment-tech.tsx"), "utf8");
  const componentCode = ts.transpileModule(componentSource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const component = {};
  const dependencies = {
    "react/jsx-runtime": jsxRuntime,
    react: {
      useState: (initial) => {
        const position = index++;
        if (!(position in states)) states[position] = initial;
        return [states[position], (value) => { states[position] = value; }];
      },
      useRef: () => ({ current: null }),
    },
    "next/link": { default: () => null },
    "next/image": { default: () => null },
    "next/navigation": { usePathname: () => pathname },
    "@/lib/sr-moment-tech": exports,
    "@/lib/moment-tech-academy": academy,
  };
  vm.runInNewContext(componentCode, {
    exports: component,
    requestAnimationFrame: () => {},
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return () => {
    index = 0;
    return component.default({ language, canSend });
  };
}

function elements(tree) {
  if (Array.isArray(tree)) return tree.flatMap(elements);
  if (!React.isValidElement(tree)) return [];
  return [tree, ...elements(tree.props.children)];
}

test("the bilingual panel answers submitted phrases and hides navigation for unknown topics", () => {
  for (const language of ["en", "es"]) {
    const render = assistantHarness(language, true);
    const copy = exports.momentTechCopy[language];
    elements(render()).find((element) => element.props["aria-label"] === copy.open).props.onClick();
    let panel = elements(render());
    assert.ok(panel.some((element) => element.type === "p" && element.props.children === copy.greeting));
    assert.ok(panel.some((element) => element.type === "p" && element.props.children === copy.tagline));
    assert.ok(panel.some((element) => element.type === "label" && element.props.children === copy.question));
    assert.equal(panel.filter((element) => element.type === "input").length, 1);
    assert.ok(!panel.some((element) => element.props.href));

    panel.find((element) => element.type === "input").props.onChange({ target: { value: language === "en" ? "upload a video" : "subir un video" } });
    panel = elements(render());
    panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "h3" && element.props.children === copy.steps[1].title));
    assert.ok(panel.some((element) => element.props.href === "/create-moment/cannot-open-until"));
    panel.find((element) => element.type === "button" && element.props.children === copy.next).props.onClick();
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "h3" && element.props.children === copy.steps[2].title));
    panel.find((element) => element.type === "button" && element.props.children === copy.restart).props.onClick();
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "h3" && element.props.children === copy.steps[0].title));

    panel.find((element) => element.type === "input").props.onChange({ target: { value: "How do I draw a landscape?" } });
    panel = elements(render());
    panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "p" && element.props.children === copy.noMatch));
    assert.ok(!panel.some((element) => element.props.href));
    assert.ok(!panel.some((element) => element.type === "h3"));
  }
});

test("the input remains available without exposing gated guidance or navigation", () => {
  const render = assistantHarness("en", false);
  const copy = exports.momentTechCopy.en;
  elements(render()).find((element) => element.props["aria-label"] === copy.open).props.onClick();
  let panel = elements(render());
  panel.find((element) => element.type === "input").props.onChange({ target: { value: "upload a video" } });
  panel = elements(render());
  panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
  panel = elements(render());
  assert.ok(panel.some((element) => element.type === "p" && element.props.children === copy.unavailable));
  assert.ok(!panel.some((element) => element.type === "h3" || element.props.href));
  panel.find((element) => element.type === "input").props.onChange({ target: { value: "Where is my profile?" } });
  panel = elements(render());
  panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
  panel = elements(render());
  assert.ok(panel.some((element) => element.type === "h3" && element.props.children === academy.academyLessons.profile.en.title));
  assert.ok(panel.some((element) => element.props.href === "/my-profile"));
  assert.ok(!panel.some((element) => element.props.href === "/create-moment/cannot-open-until"));
  panel.find((element) => element.type === "button" && element.props.children === copy.next).props.onClick();
  panel = elements(render());
  assert.ok(panel.some((element) => element.type === "p" && element.props.children === academy.academyLessons.profile.en.steps[1]));
});

test("Spanish contextual help remains available without video access", () => {
  const render = assistantHarness("es", false, "/my-profile/setup");
  const copy = exports.momentTechCopy.es;
  elements(render()).find((element) => element.props["aria-label"] === copy.open).props.onClick();
  let panel = elements(render());
  panel.find((element) => element.type === "input").props.onChange({ target: { value: "¿Cómo hago esto?" } });
  panel = elements(render());
  panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
  panel = elements(render());
  assert.ok(panel.some((element) => element.type === "h3" && element.props.children === academy.academyLessons.profileSetup.es.title));
  assert.ok(panel.some((element) => element.props.href === "/my-profile/setup"));
});

test("the assistant is limited to signed-in users in enabled environments", async () => {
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
  assert.match(await render(), /data-assistant="false"/);
  env.SR_MOMENT_TECH_ENABLED = "false";
  assert.doesNotMatch(await render(), /data-assistant/);
});
