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
  vm.runInNewContext(compiled, { exports, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  return exports;
}

const searchMessages = loadModule("lib/locales/search.ts", {});

function loadSearch(user, results, calls, guestLanguage = "en") {
  const dependencies = {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children) },
    "next/image": { default: () => null },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/request-language": { getGuestLanguage: async () => guestLanguage, getRequestLanguage: async () => user ? user.preferredLanguage : guestLanguage },
    "@/lib/locales/search": searchMessages,
    "@/lib/db": { getSql: () => async () => results.people ?? [] },
    "@/lib/moment-access": { searchAccessibleMoments: async (...args) => { calls.push(["moments", ...args]); return results.moments ?? []; } },
    "@/lib/legacy-search": { searchOwnedLegacy: async (...args) => { calls.push(["legacy", ...args]); return results.legacy; } },
    "@/app/moments/moment-card": { default: ({ moment }) => React.createElement("li", null, moment.title) },
    "./search-form": { default: () => React.createElement("form", { action: "/search" }, "Search form") },
  };
  return loadModule("app/search/page.tsx", dependencies);
}

test("legacy search shows scoped result categories and existing destination links", async () => {
  const calls = [];
  const { default: page } = loadSearch({ id: "owner", preferredLanguage: "en" }, {
    people: [{ id: "person", displayName: "Jane", bio: "", location: "", descriptorOne: "", descriptorTwo: "", descriptorThree: "" }],
    moments: [{ id: "moment", title: "Shared memory" }],
    legacy: {
      trees: [{ id: "tree/id", name: "Family tree" }],
      futureMakers: [{ id: "future/id", name: "Future person" }],
      drafts: [{ id: "draft/id", title: "Family draft" }],
    },
  }, calls);
  const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve({ name: " Family " }) }));
  assert.deepEqual(calls, [["moments", "owner", "Family"], ["legacy", "owner", "Family"]]);
  assert.match(html, /People[\s\S]*Jane/);
  assert.match(html, /Shared Moments[\s\S]*Shared memory/);
  assert.match(html, /href="\/legacy-tree#legacy-tree-item-tree%2Fid"[^>]*>Family tree/);
  assert.match(html, /href="\/future-moment-maker\/future%2Fid"[^>]*>Future person/);
  assert.match(html, /href="\/drafts#draft-draft%2Fid"[^>]*>Family draft/);
  assert.doesNotMatch(html, /No results found/);
});

test("Spanish search preserves user content and scopes private results to the account", async () => {
  const calls = [];
  const { default: page, generateMetadata } = loadSearch({ id: "owner", preferredLanguage: "es" }, {
    people: [{ id: "person", displayName: "Jane", bio: "My story", location: "", descriptorOne: "", descriptorTwo: "", descriptorThree: "" }],
    moments: [{ id: "moment", title: "Shared memory" }],
    legacy: {
      trees: [{ id: "tree", name: "Family tree" }],
      futureMakers: [{ id: "future", name: "Future person" }],
      drafts: [{ id: "draft", title: "Family draft" }],
    },
  }, calls, "en");
  const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve({ name: "Family" }) }));
  assert.match(html, /lang="es"/);
  assert.match(html, /Resultados de búsqueda para “Family”/);
  assert.match(html, /Personas[\s\S]*Jane[\s\S]*My story[\s\S]*Ver perfil/);
  assert.match(html, /Momentos compartidos[\s\S]*Shared memory/);
  assert.match(html, /Legacy Trees™[\s\S]*Family tree/);
  assert.match(html, /Future Moment Makers™[\s\S]*Future person/);
  assert.match(html, /Borradores[\s\S]*Family draft/);
  assert.deepEqual(calls, [["moments", "owner", "Family"], ["legacy", "owner", "Family"]]);
  const metadata = await generateMetadata();
  assert.equal(metadata.title, "Buscar legados | Never Say Goodbye");
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.title, metadata.title);
});

test("guest and empty searches never request private categories", async () => {
  const calls = [];
  const { default: page } = loadSearch(null, {}, calls);
  const emptyResults = renderToStaticMarkup(await page({ searchParams: Promise.resolve({ name: "Jane" }) }));
  assert.match(emptyResults, /No results found/);
  await page({ searchParams: Promise.resolve({}) });
  assert.deepEqual(calls, []);
});

test("search browser validation uses Spanish and clears on correction", () => {
  const inputs = [];
  const capture = (factory) => (type, props, key) => {
    if (type === "input") inputs.push(props);
    return factory(type, props, key);
  };
  const SearchForm = loadModule("app/search/search-form.tsx", {
    "react/jsx-runtime": { ...jsxRuntime, jsx: capture(jsxRuntime.jsx), jsxs: capture(jsxRuntime.jsxs) },
    react: { useState: (value) => [value, () => {}], useTransition: () => [false, () => {}] },
    "next/navigation": { useRouter: () => ({ push() {} }) },
    "@/lib/locales/search": searchMessages,
  }).default;
  const props = { initialName: "", initialBirthYear: "", initialBirthLocation: "", initialHomeLocation: "" };
  SearchForm({ ...props, language: "es" });
  for (const [name, expected] of [["name", "Introduce un nombre para buscar."], ["birthYear", "Introduce un año válido."]]) {
    let message = null;
    const event = { currentTarget: { setCustomValidity: (value) => { message = value; } } };
    const input = inputs.find((item) => item.name === name);
    input.onInvalid(event);
    assert.equal(message, expected);
    input.onInput(event);
    assert.equal(message, "");
  }
  inputs.length = 0;
  SearchForm({ ...props, language: "en" });
  let message = null;
  inputs.find((item) => item.name === "birthYear").onInvalid({
    currentTarget: { setCustomValidity: (value) => { message = value; } },
  });
  assert.equal(message, null);
});

test("guest language and search form labels use Spanish", async () => {
  const calls = [];
  const { default: page } = loadSearch(null, {}, calls, "es");
  const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve({ name: "Jane" }) }));
  assert.match(html, /No se encontraron resultados/);
  assert.deepEqual(calls, []);
  const SearchForm = loadModule("app/search/search-form.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: React,
    "next/navigation": { useRouter: () => ({ push() {} }) },
    "@/lib/locales/search": searchMessages,
  }).default;
  const form = renderToStaticMarkup(React.createElement(SearchForm, {
    language: "es", initialName: "Jane", initialBirthYear: "", initialBirthLocation: "", initialHomeLocation: "",
  }));
  for (const text of ["Buscar legados", "Filtros opcionales", "Año de nacimiento", "Lugar de nacimiento", "Lugar de residencia", "Ciudad o región"]) {
    assert.ok(form.includes(text), text);
  }
});
