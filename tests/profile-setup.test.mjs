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

function loadModule(relativePath, dependencies) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => {
      if (name === "@/lib/locales/profile-setup" && !(name in dependencies)) return loadModule("lib/locales/profile-setup.ts", {});
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
    Date,
    Buffer,
  });
  return exports;
}

const profile = {
  displayName: "Jane Doe", discoverability: "private",
  descriptorOne: "Kind", descriptorTwo: "Curious", descriptorThree: "Patient",
  birthplace: "Boston", location: "Seattle", personalMotto: "Be kind",
};

function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function createActions(authenticated = true, userExists = true, language = "en") {
  const queries = [];
  const revalidated = [];
  const actions = loadModule("app/actions/profile.ts", {
    "next/cache": { revalidatePath: (path) => revalidated.push(path) },
    "@/lib/auth": {
      requireUser: async () => {
        if (!authenticated) throw new Error("Not authenticated");
        return { id: "user-1", preferredLanguage: language };
      },
    },
    "@/lib/db": {
      getSql: () => async (strings, ...values) => {
        queries.push({ text: strings.join("?"), values });
        return userExists ? [{ id: "user-1" }] : [];
      },
    },
    "@/lib/profile-photo": loadModule("lib/profile-photo.ts", { "server-only": {} }),
    "@/lib/family-calendar": loadModule("lib/family-calendar.ts", {}),
    "@/lib/locales/profile-editor": loadModule("lib/locales/profile-editor.ts", {}),
  });
  return { actions, queries, revalidated };
}

test("profile photo validation still accepts supported images and rejects invalid data", async () => {
  const { actions, queries, revalidated } = createActions();
  const invalid = await actions.saveProfilePhoto("data:text/html;base64,AAAA");
  assert.ok(invalid.error);
  assert.equal(queries.length, 0);
  const valid = await actions.saveProfilePhoto("data:image/png;base64,iVBORw0KGgo=");
  assert.ok(valid.success);
  assert.equal(queries.length, 1);
  assert.ok(revalidated.includes("/dashboard"));
});

test("profile editor validation, photo rejection and success follow account language", async () => {
  const { actions, queries } = createActions(true, true, "es");
  assert.match((await actions.saveProfilePhoto("data:text/html;base64,AAAA")).error, /Elige una imagen JPG/);
  assert.equal(queries.length, 0);
  assert.match((await actions.saveProfile(form({}))).error, /Completa los campos del perfil/);
  const fields = { displayName: "Jane", descriptorOne: "", descriptorTwo: "", descriptorThree: "", bio: "", location: "", personalMotto: "" };
  assert.match((await actions.saveProfile(form({ ...fields, displayName: "" }))).error, /nombre visible debe tener/);
  assert.match((await actions.saveProfile(form(fields))).success, /Se guardó tu perfil/);
  assert.equal(queries.length, 1);
});

test("profile setup is prefilled with all requested fields and visibility", () => {
  const components = loadModule("app/my-profile/setup/profile-setup-form.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: React,
    "next/link": { default: (props) => React.createElement("a", props) },
    "@/app/actions/profile": { saveProfileSetup: async () => ({}) },
    "@/app/searchability-warning": { default: () => null },
  });
  const html = renderToStaticMarkup(React.createElement(components.default, { profile, language: "en" }));
  for (const [field, value] of Object.entries(profile)) {
    assert.match(html, new RegExp(`name="${field}"`));
    assert.match(html, new RegExp(`value="${value}"`));
  }
  const privateOption = html.match(/<input[^>]*value="private"[^>]*>/)?.[0];
  assert.ok(privateOption);
  assert.match(privateOption, /checked=""/);
});

test("choosing a hidden profile in setup opens the warning and respects either choice", () => {
  const updates = [];
  const warning = () => null;
  const component = loadModule("app/my-profile/setup/profile-setup-form.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: {
      useState: (initial) => [initial, (value) => updates.push(value)],
      useTransition: () => [false, () => {}],
    },
    "next/link": { default: () => null },
    "@/app/actions/profile": { saveProfileSetup: async () => ({}) },
    "@/app/searchability-warning": { default: warning },
  }).default;
  const elements = [];
  function visit(element) {
    if (Array.isArray(element)) return element.forEach(visit);
    if (!element || typeof element !== "object" || !element.props) return;
    elements.push(element);
    visit(element.props.children);
  }
  visit(component({ profile: { ...profile, discoverability: "searchable" }, language: "en" }));
  const privateOption = elements.find((element) => element.type === "input" && element.props.value === "private");
  privateOption.props.onChange();
  assert.deepEqual(updates, ["private", true]);
  const modal = elements.find((element) => element.type === warning);
  updates.length = 0;
  modal.props.onChoose("searchable");
  assert.deepEqual(updates, ["searchable", false]);
  updates.length = 0;
  modal.props.onChoose("private");
  assert.deepEqual(updates, ["private", false]);
});

test("saving setup updates only the signed-in user's requested fields", async () => {
  const { actions, queries } = createActions();
  const result = await actions.saveProfileSetup(form(profile));
  assert.equal(result.success, "Your profile setup has been saved.");
  assert.equal(queries.length, 1);
  const query = queries[0];
  for (const value of Object.values(profile)) assert.ok(query.values.includes(value));
  assert.match(query.text, /WHERE id = \?/);
  assert.ok(query.values.includes("user-1"));
  assert.match(query.text, /birthplace = \?/);
  assert.doesNotMatch(query.text, /(?:profile_photo_data|public_profile_bio|featured)\s*=/);
});

test("invalid setup data and unauthenticated requests cannot write", async () => {
  for (const invalid of [
    { displayName: " " },
    { descriptorOne: "x".repeat(41) },
    { birthplace: "x".repeat(121) },
    { location: "x".repeat(121) },
    { personalMotto: "x".repeat(121) },
    { discoverability: "everyone" },
    { birthDate: "2025-02-29" },
  ]) {
    const { actions, queries } = createActions();
    const result = await actions.saveProfileSetup(form({ ...profile, ...invalid }));
    assert.ok(result.error);
    assert.equal(queries.length, 0);
  }
  const { actions, queries } = createActions(false);
  await assert.rejects(actions.saveProfileSetup(form(profile)), /Not authenticated/);
  assert.equal(queries.length, 0);
});

test("birthday is optional and profile setup preserves existing sharing settings", async () => {
  const { actions, queries } = createActions();
  assert.ok((await actions.saveProfileSetup(form({ ...profile, birthDate: "2000-02-29" }))).success);
  assert.ok(queries[0].values.includes("2000-02-29"));
  assert.doesNotMatch(queries[0].text, /share_birthday\s*=/);
  assert.ok((await actions.saveProfileSetup(form({ ...profile, birthDate: "" }))).success);
});

test("optional setup values can be cleared without affecting other profile fields", async () => {
  const { actions, queries } = createActions();
  const result = await actions.saveProfileSetup(form({
    ...profile, birthplace: " ", location: "", personalMotto: "",
  }));
  assert.ok(result.success);
  assert.deepEqual(queries[0].values.slice(4, 7), [null, null, null]);
});

test("saving reports an error if the profile no longer exists", async () => {
  const { actions } = createActions(true, false);
  const result = await actions.saveProfileSetup(form(profile));
  assert.match(result.error, /profile could not be saved/);
});

test("Spanish setup localizes controls, browser validation, metadata and action results", async () => {
  const warning = () => null;
  const component = loadModule("app/my-profile/setup/profile-setup-form.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: { useState: (initial) => [initial, () => {}], useTransition: () => [false, () => {}] },
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "@/app/actions/profile": { saveProfileSetup: async () => ({}) },
    "@/app/searchability-warning": { default: warning },
  }).default;
  const elements = [];
  function visit(element) {
    if (Array.isArray(element)) return element.forEach(visit);
    if (!element || typeof element !== "object" || !element.props) return;
    elements.push(element);
    visit(element.props.children);
  }
  const tree = component({ profile, language: "es" });
  visit(tree);
  const html = renderToStaticMarkup(tree);
  for (const text of ["Nombre visible", "Lugar de nacimiento", "Cumpleaños", "(Opcional)", "Guardar configuración del perfil"]) {
    assert.ok(html.includes(text), text);
  }
  assert.equal(elements.find((element) => element.type === warning).props.language, "es");
  let custom = "";
  const nameInput = elements.find((element) => element.type === "input" && element.props.name === "displayName");
  nameInput.props.onInvalid({ currentTarget: { setCustomValidity: (value) => { custom = value; } } });
  assert.match(custom, /Introduce un nombre visible/);
  nameInput.props.onInput({ currentTarget: { setCustomValidity: (value) => { custom = value; } } });
  assert.equal(custom, "");
  const birthdayInput = elements.find((element) => element.type === "input" && element.props.name === "birthDate");
  birthdayInput.props.onInvalid({ currentTarget: { setCustomValidity: (value) => { custom = value; } } });
  assert.match(custom, /cumpleaños válido/);

  const { actions, queries } = createActions(true, true, "es");
  assert.match((await actions.saveProfileSetup(form({ ...profile, birthDate: "2025-02-29" }))).error, /cumpleaños válido/);
  assert.match((await actions.saveProfileSetup(form({ ...profile, discoverability: "invalid" }))).error, /opción válida/);
  assert.match((await actions.saveProfileSetup(form({ ...profile, birthplace: "x".repeat(121) }))).error, /120 caracteres/);
  assert.match((await actions.saveProfileSetup(form({ ...profile, displayName: "" }))).error, /nombre visible/);
  assert.equal(queries.length, 0);
  assert.match((await actions.saveProfileSetup(form(profile))).success, /Se guardó/);
  const missing = createActions(true, false, "es");
  assert.match((await missing.actions.saveProfileSetup(form(profile))).error, /No se pudo guardar tu perfil/);

  const page = loadModule("app/my-profile/setup/page.tsx", {
    "react/jsx-runtime": jsxRuntime, "next/link": { default: () => null },
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
    "@/lib/auth": { requireUser: async () => ({ id: "owner", preferredLanguage: "es" }) },
    "@/lib/db": { getSql: () => async () => [profile] },
    "./profile-setup-form": { default: () => null },
  });
  assert.match(renderToStaticMarkup(await page.default()), /Editar configuración del perfil/);
  const metadata = await page.generateMetadata();
  assert.match(metadata.title, /Editar configuración del perfil/);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.title, metadata.title);
});
