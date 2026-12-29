import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import crypto from "node:crypto";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadModule(relativePath, dependencies, globals = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports, Date, Buffer, Response, ...globals,
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const createLocale = loadModule("lib/locales/honored-life-create.ts", {});
const detailLocale = loadModule("lib/locales/honored-life-detail.ts", {});
const profileLocale = loadModule("lib/locales/profile-editor.ts", {});

test("Honored Life form provides the requested fields and explains tree visibility", () => {
  const component = loadModule("app/honored-lives/honored-life-form.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: React,
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "@/app/actions/honored-lives": { createHonoredLife: async () => ({}) },
    "@/lib/convert-image": { toSupportedImage: async (file) => file },
    "@/lib/locales/honored-life-create": createLocale,
    "@/lib/locales/profile-editor": profileLocale,
  }).default;
  const html = renderToStaticMarkup(React.createElement(component, {
    trees: [{ id: "tree", name: "Family" }],
    placeholders: [{ id: "person", treeId: "tree", name: "Grandmother", relationship: "Grandmother", birthDate: "", birthYear: null, deathYear: null }],
    language: "en",
  }));
  for (const label of ["Legacy Tree", "Family Placeholder", "Name", "Relationship", "Birth Date", "Passing Date", "Short Story", "Profile Photo"]) {
    assert.ok(html.includes(label), label);
  }
  assert.match(html, /Create a new placeholder/);
  assert.match(html, /Grandmother/);
  assert.match(html, /All members of this tree can see/);
});

test("Honored Lives list and form localize Spanish without changing authored content", async () => {
  const deps = {
    "react/jsx-runtime": jsxRuntime, react: React,
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "@/app/actions/honored-lives": { createHonoredLife: async () => ({}) },
    "@/lib/convert-image": { toSupportedImage: async (file) => file },
    "@/lib/locales/honored-life-create": createLocale, "@/lib/locales/profile-editor": profileLocale, "@/lib/locales/honored-life-detail": detailLocale,
  };
  const component = loadModule("app/honored-lives/honored-life-form.tsx", deps).default;
  const html = renderToStaticMarkup(React.createElement(component, {
    trees: [{ id: "tree", name: "Family" }], placeholders: [], language: "es",
  }));
  for (const value of ["Family", "Crear un nuevo familiar sin cuenta", "Nombre", "Relación",
    "Fecha de nacimiento", "Fecha de fallecimiento", "Foto de perfil", "Crear Honored Life"]) assert.ok(html.includes(value), value);
  assert.match(html, /Todos los miembros de este árbol pueden ver/);
  const missingTree = renderToStaticMarkup(React.createElement(component, { trees: [], placeholders: [], language: "es" }));
  assert.match(missingTree, /El propietario o administrador/);
  const page = loadModule("app/honored-lives/page.tsx", {
    "react/jsx-runtime": jsxRuntime, "next/link": deps["next/link"],
    "@/lib/auth": { requireUser: async () => ({ id: "owner", preferredLanguage: "es" }) },
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
    "@/lib/locales/honored-life-create": createLocale,
    "@/lib/db": { getSql: () => async (strings) => strings.join("").includes("FROM honored_lives h")
      ? [{ id: "one", name: "Aunt Jane", relationship: "Aunt", treeName: "Family", showOnTree: false, hasTreeEntry: true }] : [] },
    "./honored-life-form": { default: () => null },
  });
  const rendered = renderToStaticMarkup(await page.default());
  for (const value of ["Mi legado", "Aunt Jane", "Aunt", "Family", "Oculto en Legacy Tree", "Ver Honored Life"]) assert.ok(rendered.includes(value), value);
  const metadata = await page.generateMetadata();
  assert.match(metadata.description, /Conserva y administra/);
  assert.equal(metadata.twitter.description, metadata.description);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.robots.index, false);
});

test("Honored Life creation returns localized validation errors", async () => {
  let user = { id: "owner", preferredLanguage: "es" };
  let saved = false;
  let failure = null;
  const actions = loadModule("app/actions/honored-lives.ts", {
    "node:crypto": crypto, "next/cache": { revalidatePath: () => {} },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/db": { getSql: () => async () => {
      if (failure) throw failure;
      return saved ? [{ id: "one" }] : [];
    } },
    "@/lib/family-calendar": loadModule("lib/family-calendar.ts", {}),
    "@/lib/profile-photo": loadModule("lib/profile-photo.ts", { "server-only": {} }),
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
    "@/lib/locales/honored-life-create": createLocale, "@/lib/locales/profile-editor": profileLocale, "@/lib/locales/honored-life-detail": detailLocale,
  });
  assert.match((await actions.createHonoredLife({}, form({}))).error, /Elige un árbol/);
  const valid = { treeId: "tree", name: "Jane", relationship: "Aunt" };
  assert.match((await actions.createHonoredLife({}, form({ ...valid, birthDate: "2020-01-01", passingDate: "2019-01-01" }))).error, /Introduce fechas válidas/);
  assert.match((await actions.createHonoredLife({}, form({ ...valid, photoData: "bad" }))).error, /Elige una imagen JPG/);
  assert.match((await actions.createHonoredLife({}, form(valid))).error, /No se pudo guardar/);
  saved = true;
  assert.match((await actions.createHonoredLife({}, form(valid))).success, /Se añadió el Honored Life/);
  assert.match((await actions.updateHonoredLife({}, form({}))).error, /Introduce un nombre y una relación/);
  assert.match((await actions.updateHonoredLife({}, form({ id: "one", name: "Jane", relationship: "Aunt", birthYear: "abc" }))).error, /Introduce fechas y años válidos/);
  assert.match((await actions.updateHonoredLife({}, form({ id: "one", name: "Jane", relationship: "Aunt", relationshipTo: "bad" }))).error, /Elige una persona disponible/);
  assert.match((await actions.updateHonoredLife({}, form({ id: "one", name: "Jane", relationship: "Aunt", birthYear: "2000", deathYear: "1999" }))).error, /Comprueba que las fechas/);
  saved = false;
  assert.match((await actions.updateHonoredLife({}, form({ id: "one", name: "Jane", relationship: "Aunt" }))).error, /Solo el colaborador/);
  saved = true;
  assert.match((await actions.updateHonoredLife({}, form({ id: "one", name: "Jane", relationship: "Aunt" }))).success, /Se guardó el Honored Life/);
  failure = new Error("A parent relationship cannot create circular ancestry");
  assert.match((await actions.updateHonoredLife({}, form({ id: "one", name: "Jane", relationship: "Aunt" }))).error, /Elige una persona disponible/);
  failure = new Error("Unexpected database failure");
  await assert.rejects(actions.updateHonoredLife({}, form({ id: "one", name: "Jane", relationship: "Aunt" })), /Unexpected database failure/);
  failure = null;
  user = null;
  assert.match((await actions.createHonoredLife({}, form(valid))).error, /Inicia sesión/);
});

test("Honored Life form localizes and clears native validation", () => {
  const component = loadModule("app/honored-lives/honored-life-form.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: { useActionState: () => [{}, () => {}, false], useState: (value) => [value, () => {}], useRef: (value) => ({ current: value }) },
    "next/link": { default: () => null }, "@/app/actions/honored-lives": { createHonoredLife: () => {} },
    "@/lib/convert-image": {}, "@/lib/locales/honored-life-create": createLocale, "@/lib/locales/profile-editor": profileLocale,
  }).default;
  const rootElement = component({ trees: [{ id: "tree", name: "Family" }], placeholders: [], language: "es" });
  const find = (element, name) => {
    if (!React.isValidElement(element)) return undefined;
    if (element.props.name === name) return element;
    for (const child of React.Children.toArray(element.props.children)) {
      const found = find(child, name);
      if (found) return found;
    }
  };
  for (const [name, expected] of [["name", "Introduce un nombre."], ["relationship", "Introduce una relación."], ["birthDate", "Introduce una fecha válida a partir del año 1000."]]) {
    const field = find(rootElement, name);
    let validity = "";
    const target = { value: "", setCustomValidity: (value) => { validity = value; } };
    field.props.onInvalid({ currentTarget: target });
    assert.equal(validity, expected);
    field.props.onChange({ currentTarget: target, target });
    assert.equal(validity, "");
  }
});

test("Honored Life management exposes editing and tree visibility to the contributor", () => {
  const Editor = loadModule("app/honored-lives/[id]/honored-life-editor.tsx", {
    "react/jsx-runtime": jsxRuntime, react: React,
    "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
    "@/app/actions/honored-lives": { updateHonoredLife: async () => ({}) },
    "@/lib/convert-image": { toSupportedImage: async (file) => file },
    "@/lib/photo-crop": loadModule("lib/photo-crop.ts", {}),
    "@/lib/locales/honored-life-create": createLocale, "@/lib/locales/honored-life-detail": detailLocale, "@/lib/locales/profile-editor": profileLocale,
  }).default;
  const life = { id: "p", name: "Person", relationship: "Parent", treeId: "tree", treeName: "Family",
    birthDate: null, birthYear: null, deathYear: null, passingDate: null, memorialDate: null, notes: "",
    story: "Memory", photo: "data:image/png;base64,abc", linePartnerType: null, linePartnerId: null,
    showOnTree: true, createdAt: "2026-01-01", contributorName: "Contributor", canEdit: true,
    canManagePosition: true, hasTreeEntry: true, canEditNotes: true };
  const html = renderToStaticMarkup(React.createElement(Editor, { life, options: [], language: "en" }));
  for (const label of ["Relationship to", "Birth Year", "Passing Date", "Memorial Date", "Short Story", "Family Notes", "Adjust photo", "Show this person on the Legacy Tree", "Save changes"]) assert.ok(html.includes(label), label);
  const readOnly = renderToStaticMarkup(React.createElement(Editor, { life: { ...life, canEdit: false }, options: [], language: "en" }));
  assert.match(readOnly, /<fieldset disabled=""/);
  assert.doesNotMatch(readOnly, /Save changes|Adjust photo/);
});

test("Honored Life detail localizes editing, read-only states and private metadata", async () => {
  const Editor = loadModule("app/honored-lives/[id]/honored-life-editor.tsx", {
    "react/jsx-runtime": jsxRuntime, react: React,
    "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
    "@/app/actions/honored-lives": { updateHonoredLife: async () => ({}) }, "@/lib/convert-image": {},
    "@/lib/photo-crop": loadModule("lib/photo-crop.ts", {}),
    "@/lib/locales/honored-life-create": createLocale, "@/lib/locales/honored-life-detail": detailLocale, "@/lib/locales/profile-editor": profileLocale,
  }).default;
  const life = { id: "p", name: "Aunt Jane", relationship: "Aunt", treeName: "Family",
    birthDate: null, birthYear: null, deathYear: null, passingDate: null, memorialDate: null, notes: "",
    story: "Personal story", photo: "data:image/png;base64,abc", linePartnerType: null, linePartnerId: null,
    showOnTree: true, createdAt: "2026-01-01", contributorName: null, canEdit: true,
    canManagePosition: true, hasTreeEntry: true, canEditNotes: true };
  const html = renderToStaticMarkup(React.createElement(Editor, { life, options: [], language: "es" }));
  for (const value of ["Aunt Jane", "Personal story", "Relación con", "Año de nacimiento", "Fecha conmemorativa", "Notas familiares", "Ajustar foto", "Guardar cambios", "Compartido por Honored Lives™"]) assert.ok(html.includes(value), value);
  assert.match(html, /alt="Foto de Aunt Jane"/);
  const readOnly = renderToStaticMarkup(React.createElement(Editor, { life: { ...life, canEdit: false, canManagePosition: false, hasTreeEntry: false }, options: [], language: "es" }));
  assert.match(readOnly, /Solo su colaborador puede hacer cambios/);
  assert.match(readOnly, /Tu homenaje permanece conservado/);
  assert.doesNotMatch(readOnly, /Guardar cambios/);
  const page = loadModule("app/honored-lives/[id]/page.tsx", {
    "react/jsx-runtime": jsxRuntime, "next/link": { default: () => null }, "next/navigation": {},
    "@/lib/auth": {}, "@/lib/db": {}, "./honored-life-editor": { default: () => null },
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
    "@/lib/locales/honored-life-detail": detailLocale,
  });
  const metadata = await page.generateMetadata();
  assert.match(metadata.description, /Consulta un Honored Life/);
  assert.doesNotMatch(JSON.stringify(metadata), /Aunt Jane|Personal story/);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.robots.index, false);
});

test("Honored Life detail localizes and clears year validation", () => {
  const component = loadModule("app/honored-lives/[id]/honored-life-editor.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: { useActionState: () => [{}, () => {}, false], useState: (value) => [value, () => {}], useRef: (value) => ({ current: value }), useEffect: () => {} },
    "next/image": { default: () => null }, "@/app/actions/honored-lives": { updateHonoredLife: () => {} },
    "@/lib/convert-image": {}, "@/lib/photo-crop": loadModule("lib/photo-crop.ts", {}),
    "@/lib/locales/honored-life-create": createLocale, "@/lib/locales/honored-life-detail": detailLocale, "@/lib/locales/profile-editor": profileLocale,
  }).default;
  const element = component({ life: { id: "p", name: "Jane", relationship: "Aunt", story: "", createdAt: "2026-01-01", canEdit: true, canManagePosition: false }, options: [], language: "es" });
  const find = (node) => {
    if (!React.isValidElement(node)) return undefined;
    if (node.props.name === "birthYear") return node;
    for (const child of React.Children.toArray(node.props.children)) {
      const found = find(child);
      if (found) return found;
    }
  };
  const input = find(element);
  let validity = "";
  const target = { value: "999", setCustomValidity: (value) => { validity = value; } };
  input.props.onInvalid({ currentTarget: target });
  assert.equal(validity, "Introduce un año entre 1000 y 9999.");
  input.props.onChange({ currentTarget: target, target });
  assert.equal(validity, "");
});

test("shared photo crop applies zoom and positioning to the saved square", async () => {
  const calls = [];
  const crop = loadModule("lib/photo-crop.ts", {}, {
    document: { createElement: () => ({
      getContext: () => ({ drawImage: (...args) => calls.push(args) }),
      toBlob: (callback) => callback({ type: "image/webp", size: 12 }),
    }) },
    FileReader: class { readAsDataURL() { this.result = "data:image/webp;base64,AAAA"; this.onload(); } },
  });
  const dimensions = { width: 800, height: 400 };
  const offset = crop.constrainOffset({ x: 120, y: 0 }, dimensions, 240, 2);
  assert.equal(offset.x, 120);
  assert.equal(await crop.createCroppedPhoto({}, dimensions, offset, 240, 2, () => {}), "data:image/webp;base64,AAAA");
  assert.deepEqual(calls[0].slice(1), [200, 100, 200, 200, 0, 0, 512, 512]);
});

test("scrapbook shows Honored Lives without inventing legacy contributors", () => {
  const Scrapbook = loadModule("app/moments-for-us/scrapbook.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: React,
    "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
    "@/app/family-feed": { default: () => null },
    "@/app/moments/moment-actions-menu": { default: ({ title }) => React.createElement("span", null, `Actions for ${title}`) },
    "@/app/moments/muted-people": { default: () => null },
    "@/lib/locales/scrapbook": loadModule("lib/locales/scrapbook.ts", {}),
    "@/lib/moments-for-us-sort": loadModule("lib/moments-for-us-sort.ts", {
      "@/lib/family-calendar": loadModule("lib/family-calendar.ts", {}),
    }),
  }).default;
  const common = { source: "honored-life", treeId: "tree", story: "Memory", hasPhoto: true, photoRevision: "revision",
    createdAt: "2026-01-01", tags: "", dateTaken: null, photoUploadedAt: null, videoUploadedAt: null };
  const html = renderToStaticMarkup(React.createElement(Scrapbook, {
    language: "en", mutedAuthors: [], viewerId: "viewer",
    moments: [
      { ...common, id: "known", title: "Known", authorId: "admin", authorName: "Contributor" },
      { ...common, id: "legacy", title: "Legacy", authorId: null, authorName: null },
      { source: "moment", id: "audio/id", title: "A voice", authorId: "admin", authorName: "Contributor",
        story: "", hasPhoto: false, hasVideo: false, hasAudio: true, audioRevision: "audio-revision",
        createdAt: "2026-01-01", tags: "", dateTaken: null, photoUploadedAt: null, videoUploadedAt: null },
      { source: "moment", id: "own", title: "Own memory", authorId: "viewer", authorName: "Viewer",
        story: "", hasPhoto: false, hasVideo: false, hasAudio: false,
        createdAt: "2026-01-01", tags: "", dateTaken: null, photoUploadedAt: null, videoUploadedAt: null },
    ],
  }));
  assert.match(html, /Actions for Known/);
  assert.doesNotMatch(html, /Actions for Legacy|Actions for Own memory|Edit Moment|Delete Moment/);
  assert.match(html, /By Contributor/);
  assert.match(html, /Honored Lives™/);
  assert.match(html, /href="\/honored-lives\/legacy"/);
  assert.match(html, /href="\/moments\/own"/);
  assert.match(html, /src="\/api\/honored-lives\/legacy\/photo\?v=revision"/);
  assert.match(html, /<audio[^>]*src="\/api\/moments\/audio%2Fid\/audio\?v=audio-revision"[^>]*aria-label="Audio for A voice"/);
  assert.match(html, /<summary[^>]*>Sort By<\/summary>/);
  assert.doesNotMatch(html, /<summary[^>]*>Filter<\/summary>|Uploader|Topic/);
  for (const label of ["Newest First", "Oldest First", "Date Taken", "Date Uploaded"]) {
    assert.ok(html.includes(label), label);
  }
  const spanish = renderToStaticMarkup(React.createElement(Scrapbook, {
    language: "es", mutedAuthors: [], viewerId: "viewer",
    moments: [
      { ...common, id: "known", title: "Family day", story: "My memory", authorId: "admin", authorName: "Contributor" },
      { ...common, id: "legacy", title: "Legacy", authorId: null, authorName: null },
      { source: "moment", id: "audio", title: "A voice", authorId: "admin", authorName: "Contributor",
        story: "", hasPhoto: false, hasVideo: false, hasAudio: true, audioRevision: "revision",
        createdAt: "2026-01-01", tags: "", dateTaken: null, photoUploadedAt: null, videoUploadedAt: null },
      { source: "moment", id: "video", title: "Family film", authorId: "admin", authorName: "Contributor",
        story: "", hasPhoto: false, hasVideo: true, hasAudio: false,
        createdAt: "2026-01-01", tags: "", dateTaken: null, photoUploadedAt: null, videoUploadedAt: null },
    ],
  }));
  for (const text of ["Moments for Us.", "Ordenar por", "Más recientes primero", "Family day", "My memory", "Por Contributor", "Honored Lives™", "Foto de Family day", "Volver arriba"]) {
    assert.ok(spanish.includes(text), text);
  }
  assert.doesNotMatch(spanish, /Actions for Legacy|Mute user|Muted users/);
  assert.match(spanish, /aria-label="Audio de A voice"/);
  assert.match(spanish, /aria-label="Video de Family film"/);
});

test("scrapbook combines original sources and localizes sharing metadata", async () => {
  let enabled = true;
  const pageModule = loadModule("app/moments-for-us/page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { requireUser: async () => ({ id: "viewer" }) },
    "@/lib/moment-access": { getMomentsForUs: async () => [
      { id: "shared", authorId: "visible", createdAt: "2026-02-01T00:00:00Z" },
      { id: "hidden", authorId: "muted", createdAt: "2026-04-01T00:00:00Z" },
    ] },
    "@/lib/moments-for-us": {
      getHonoredMemoriesForUs: async () => [
        { id: "honored", source: "honored-life", authorId: null, createdAt: "2026-03-01T00:00:00Z" },
        { id: "hidden-honored", source: "honored-life", authorId: "muted", createdAt: "2026-05-01T00:00:00Z" },
      ],
      getMutedMomentAuthors: async () => [{ id: "muted", name: "Person" }],
    },
    "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => enabled },
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
    "@/lib/locales/scrapbook": loadModule("lib/locales/scrapbook.ts", {}),
    "./scrapbook": { default: () => null },
  });
  const element = await pageModule.default();
  assert.deepEqual(Array.from(element.props.moments, (item) => `${item.source}:${item.id}`), [
    "honored-life:honored", "moment:shared",
  ]);
  assert.equal(element.props.mutedAuthors[0].name, "Person");
  assert.equal(element.props.viewerId, "viewer");
  const metadata = await pageModule.generateMetadata();
  assert.match(metadata.description, /recuerdos compartidos/);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.description, metadata.description);
  enabled = false;
  await assert.rejects(pageModule.default(), /not found/);
});

test("muted people control lets a viewer restore content without changing relationships", async () => {
  const calls = [];
  let refreshed = 0;
  const jsx = (type, props) => ({ type, props });
  const MutedPeople = loadModule("app/moments/muted-people.tsx", {
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
    react: { useState: (initial) => [initial, () => {}] },
    "next/navigation": { useRouter: () => ({ refresh: () => { refreshed++; } }) },
    "@/app/actions/moments-for-us": { unmuteMomentAuthor: async (id) => { calls.push(id); return { success: true }; } },
    "@/lib/locales/scrapbook": loadModule("lib/locales/scrapbook.ts", {}),
  }).default;
  const tree = MutedPeople({ authors: [{ id: "author", name: "Family" }], language: "en" });
  function find(node, predicate) {
    if (!node || typeof node !== "object") return undefined;
    if (predicate(node)) return node;
    for (const child of [node.props?.children].flat(Infinity)) {
      const match = find(child, predicate);
      if (match) return match;
    }
  }
  assert.ok(find(tree, (node) => node.props?.children === "Muting hides their content in Shared Moments and Moments for Us. Your relationships stay the same."));
  find(tree, (node) => node.type === "button" && node.props.children === "Show content again").props.onClick();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, ["author"]);
  assert.equal(refreshed, 1);
});

test("scrapbook keeps Family Feed and scroll-to-top controls available for long timelines", () => {
  let reducedMotion = false;
  const calls = [];
  const FamilyFeed = () => null;
  const Scrapbook = loadModule("app/moments-for-us/scrapbook.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: { ...React, useState: () => ["newest", () => {}], useEffect: () => {} },
    "next/image": { default: () => null },
    "next/link": { default: () => null },
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
    "@/app/family-feed": { default: FamilyFeed },
    "@/app/moments/moment-actions-menu": { default: () => null },
    "@/app/moments/muted-people": { default: () => null },
    "@/lib/locales/scrapbook": loadModule("lib/locales/scrapbook.ts", {}),
    "@/lib/moments-for-us-sort": { sortMomentsForUs: (moments) => moments },
  }, {
    window: {
      matchMedia: (query) => {
        assert.equal(query, "(prefers-reduced-motion: reduce)");
        return { matches: reducedMotion };
      },
      scrollTo: (options) => calls.push(options),
    },
  }).default;
  const content = Scrapbook({ moments: [], mutedAuthors: [], viewerId: "viewer", language: "en" }).props.children;
  const nav = content.props.children.find((child) => child?.type === "nav");
  assert.match(nav.props.className, /\bfixed\b/);
  const [feed, button] = nav.props.children;
  assert.equal(feed.type, FamilyFeed);
  assert.equal(feed.props.inline, true);
  assert.equal(button.props["aria-label"], "Scroll to Top");
  assert.equal(button.props.children[1].props.children, "Scroll to Top");
  button.props.onClick();
  reducedMotion = true;
  button.props.onClick();
  assert.deepEqual(calls.map(({ top, behavior }) => [top, behavior]), [[0, "smooth"], [0, "instant"]]);
});

test("existing memorials migrate without changing IDs and survive removal", {
  skip: process.env.HONORED_LIVES_TEST_PGLITE ? false : "Set HONORED_LIVES_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.HONORED_LIVES_TEST_PGLITE);
  const db = new PGlite();
  try {
    const migrations = fs.readdirSync(path.join(root, "db", "migrations")).filter((file) => /^\d+_.+\.sql$/.test(file)).sort();
    for (const file of migrations.filter((file) => file < "054_")) {
      await db.exec(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"));
    }
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('creator', 'creator@example.test', 'hash', 'Creator', 'Person', 'Creator', 'full-name', 'free', '2026-01-01', '2026-01-01');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'creator', 'Family', '2026-01-01', '2026-01-01');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, birth_year, notes, created_at, updated_at)
      VALUES ('original', 'tree', 'creator', 'Original Name', 'Parent', 1940, 'Notes', '2026-01-01', '2026-01-01'),
             ('old-client', 'tree', 'creator', 'Another', 'Parent', NULL, NULL, '2026-01-01', '2026-01-01');
      INSERT INTO honored_lives (family_placeholder_id, contributor_user_id, short_story, profile_photo_data)
      VALUES ('original', 'creator', 'Original story', 'data:image/png;base64,iVBORw0KGgo=');
    `);
    const migration = fs.readFileSync(path.join(root, "db", "migrations", "054_independent_honored_lives.sql"), "utf8");
    await db.exec(migration);
    const original = (await db.query("SELECT id, family_placeholder_id, short_story FROM honored_lives WHERE id = 'original'")).rows[0];
    assert.equal(original.family_placeholder_id, "original");
    assert.equal(original.short_story, "Original story");
    await db.exec("INSERT INTO honored_lives (family_placeholder_id, contributor_user_id) VALUES ('old-client', 'creator')");
    assert.equal((await db.query("SELECT id FROM honored_lives WHERE family_placeholder_id = 'old-client'")).rows[0].id, "old-client");
    await db.exec(`
      WITH created AS (
        INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
        VALUES ('old-cte', 'tree', 'creator', 'Created by old client', 'Parent', '2026-01-01', '2026-01-01')
        RETURNING id
      )
      INSERT INTO honored_lives (family_placeholder_id, contributor_user_id)
      SELECT id, 'creator' FROM created
    `);
    assert.equal((await db.query("SELECT name FROM honored_lives WHERE id = 'old-cte'")).rows[0].name, "Created by old client");
    await db.exec(`
      BEGIN;
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('short-lived', 'tree', 'creator', 'Short-lived entry', 'Parent', '2026-01-01', '2026-01-01');
      INSERT INTO honored_lives (family_placeholder_id, contributor_user_id) VALUES ('short-lived', 'creator');
      DELETE FROM family_placeholders WHERE id = 'short-lived';
      COMMIT;
    `);
    assert.equal((await db.query("SELECT name FROM honored_lives WHERE id = 'short-lived'")).rows[0].name, "Short-lived entry");
    await db.exec("UPDATE family_placeholders SET name = 'Changed tree entry', birth_year = 1941 WHERE id = 'original'");
    const independent = (await db.query("SELECT name, birth_year FROM honored_lives WHERE id = 'original'")).rows[0];
    assert.equal(independent.name, "Original Name");
    assert.equal(independent.birth_year, 1940);
    await db.exec("DELETE FROM family_placeholders WHERE id = 'original'");
    await db.exec(migration);
    const preserved = (await db.query("SELECT family_placeholder_id, name, birth_year, detached_notes, short_story, profile_photo_data FROM honored_lives WHERE id = 'original'")).rows[0];
    assert.equal(preserved.family_placeholder_id, null);
    assert.equal(preserved.name, "Original Name");
    assert.equal(preserved.birth_year, 1940);
    assert.equal(preserved.detached_notes, "Notes");
    assert.equal(preserved.short_story, "Original story");
    assert.equal(preserved.profile_photo_data, "data:image/png;base64,iVBORw0KGgo=");
  } finally {
    await db.close();
  }
});

test("Honored Lives creation, access and atomicity in PostgreSQL", {
  skip: process.env.HONORED_LIVES_TEST_PGLITE ? false : "Set HONORED_LIVES_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.HONORED_LIVES_TEST_PGLITE);
  const db = new PGlite();
  const bootstrap = new PGlite();
  try {
    const migrations = fs.readdirSync(path.join(root, "db", "migrations"))
      .filter((file) => /^\d+_.+\.sql$/.test(file)).sort();
    for (const file of migrations) await db.exec(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "db", "migrations", "020_honored_lives.sql"), "utf8"));
    await bootstrap.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
    const schema = `SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns WHERE table_name = 'honored_lives' ORDER BY ordinal_position`;
    assert.deepEqual((await db.query(schema)).rows, (await bootstrap.query(schema)).rows);
    for (const id of ["owner", "admin", "member", "outsider"]) {
      await db.query(`INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
        VALUES ($1, $2, 'hash', $1, 'Person', $1, 'full-name', 'free', '2026-01-01', '2026-01-01')`, [id, `${id}@example.test`]);
    }
    await db.exec(`
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('tree', 'owner', 'Family', '2026-01-01', '2026-01-01'),
             ('other-tree', 'outsider', 'Other', '2026-01-01', '2026-01-01');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('tree', 'owner', 'owner', '2026-01-01'), ('tree', 'admin', 'admin', '2026-01-01'),
             ('tree', 'member', 'member', '2026-01-01'), ('other-tree', 'outsider', 'owner', '2026-01-01');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, birth_year, death_year, birth_date, memorial_date, created_at, updated_at)
      VALUES ('existing', 'tree', 'owner', 'Existing Relative', 'Grandparent', 1940, 2020, '1940-05-04', '2020-06-08', '2026-01-01', '2026-01-01'),
             ('other', 'other-tree', 'outsider', 'Other Relative', 'Parent', NULL, NULL, NULL, NULL, '2026-01-01', '2026-01-01');
    `);
    const sql = (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return db.query(text, values).then((result) => result.rows);
    };
    sql.transaction = (queries) => Promise.all(queries);
    let user = { id: "owner" };
    const dependencies = {
      "node:crypto": crypto,
      "next/cache": { revalidatePath: () => {} },
      "@/lib/auth": { getCurrentUser: async () => user && ({ ...user, preferredLanguage: "en" }) },
      "@/lib/db": { getSql: () => sql },
      "@/lib/family-calendar": loadModule("lib/family-calendar.ts", {}),
      "@/lib/profile-photo": loadModule("lib/profile-photo.ts", { "server-only": {} }),
      "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/locales/honored-life-create": createLocale,
      "@/lib/locales/profile-editor": profileLocale,
      "@/lib/locales/honored-life-detail": detailLocale,
    };
    const actions = loadModule("app/actions/honored-lives.ts", dependencies);
    const existing = {
      treeId: "tree", placeholderId: "existing", name: "Existing Relative",
      relationship: "Grandparent", birthDate: "1940-05-04", passingDate: "2020-03-04",
      story: "A private family story.", photoData: "data:image/png;base64,iVBORw0KGgo=",
    };
    user = { id: "member" };
    assert.ok((await actions.createHonoredLife({}, form(existing))).error);
    assert.ok((await actions.createHonoredLife({}, form({ ...existing, placeholderId: "" }))).error);
    user = { id: "outsider" };
    assert.ok((await actions.createHonoredLife({}, form(existing))).error);
    user = { id: "owner" };
    assert.ok((await actions.createHonoredLife({}, form({ ...existing, placeholderId: "other" }))).error);
    assert.ok((await actions.createHonoredLife({}, form({ ...existing, birthDate: "1941-05-04" }))).error);
    assert.ok((await actions.createHonoredLife({}, form({ ...existing, passingDate: "1930-01-01" }))).error);
    assert.ok((await actions.createHonoredLife({}, form({ ...existing, photoData: "data:text/html;base64,AAAA" }))).error);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM honored_lives")).rows[0].count, 0);

    user = { id: "admin" };
    const created = await actions.createHonoredLife({}, form(existing));
    assert.match(created.success, /added/);
    assert.equal(created.treeId, "tree");
    assert.equal((await db.query("SELECT contributor_user_id FROM honored_lives WHERE family_placeholder_id = 'existing'")).rows[0].contributor_user_id, "admin");
    const duplicate = await actions.createHonoredLife({}, form({ ...existing, name: "Must not overwrite" }));
    assert.match(duplicate.error, /already has an Honored Life/);
    assert.equal((await db.query("SELECT name FROM family_placeholders WHERE id = 'existing'")).rows[0].name, "Existing Relative");
    user = { id: "owner" };
    assert.ok((await actions.createHonoredLife({}, form({
      treeId: "tree", name: "Dates Unknown", relationship: "Family",
    }))).success);
    assert.ok((await actions.createHonoredLife({}, form({
      treeId: "tree", name: "New Relative", relationship: "Aunt",
      birthDate: "1950-01-01", passingDate: "2021-02-01", story: "A new story.",
    }))).success);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM honored_lives")).rows[0].count, 3);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM family_placeholders WHERE legacy_tree_id = 'tree'")).rows[0].count, 3);

    const navigation = { default: ({ children, href, ...props }) => React.createElement("a", { href, ...props }, children) };
    const auth = { requireUser: async () => ({ ...user, preferredLanguage: "en" }) };
    const dashboard = loadModule("app/honored-lives/page.tsx", {
      "react/jsx-runtime": jsxRuntime, "next/link": navigation, "@/lib/auth": auth,
      "@/lib/db": dependencies["@/lib/db"], "./honored-life-form": { default: () => null },
      "@/lib/request-language": { getRequestLanguage: async () => "en" },
      "@/lib/locales/honored-life-create": createLocale,
    }).default;
    user = { id: "admin" };
    const adminDashboard = renderToStaticMarkup(await dashboard());
    assert.match(adminDashboard, /Existing Relative/);
    assert.doesNotMatch(adminDashboard, /New Relative|Dates Unknown/);
    user = { id: "owner" };
    const ownerDashboard = renderToStaticMarkup(await dashboard());
    assert.match(ownerDashboard, /New Relative/);
    assert.doesNotMatch(ownerDashboard, /Existing Relative/);
    const detail = loadModule("app/honored-lives/[id]/page.tsx", {
      "react/jsx-runtime": jsxRuntime, "next/link": navigation,
      "next/navigation": { notFound: () => { throw new Error("not found"); } },
      "@/lib/auth": auth, "@/lib/db": dependencies["@/lib/db"],
      "./honored-life-editor": { default: ({ life }) => React.createElement("p", null, life.canEdit ? "editable" : "read-only") },
      "@/lib/request-language": { getRequestLanguage: async () => "en" },
      "@/lib/locales/honored-life-detail": detailLocale,
    }).default;
    const detailParams = { params: Promise.resolve({ id: "existing" }) };
    assert.match(renderToStaticMarkup(await detail(detailParams)), /read-only/);
    user = { id: "admin" };
    assert.match(renderToStaticMarkup(await detail(detailParams)), /editable/);
    user = { id: "outsider" };
    await assert.rejects(() => detail(detailParams), /not found/);

    const family = loadModule("app/legacy-tree/family-members.tsx", {
      "react/jsx-runtime": jsxRuntime,
      react: React,
      "next/link": { default: ({ children, href, ...props }) => React.createElement("a", { href, ...props }, children) },
      "next/image": { default: ({ alt }) => React.createElement("span", { "aria-label": alt }) },
      "@/app/actions/family-tree": { createLegacyTree: async () => {} },
      "@/lib/auth": dependencies["@/lib/auth"],
      "@/lib/request-language": { getGuestLanguage: async () => "en" },
      "@/lib/locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts", {}),
      "@/lib/db": dependencies["@/lib/db"],
      "@/lib/tree-positioning": loadModule("lib/tree-positioning.ts", {}),
      "@/lib/legacy-tree-label": loadModule("lib/legacy-tree-label.ts", {
        "./family-relationship-graph": loadModule("lib/family-relationship-graph.ts", {}),
        "./locales/legacy-tree": loadModule("lib/locales/legacy-tree.ts", {}),
      }),
      "./interactive-family-tree": { default: ({ people }) => React.createElement("ul", null, people.map((person) => person.detail)) },
      "./family-member-form": { default: () => null },
      "./family-date-link": { default: () => null },
      "./tree-milestones-panel": { default: () => null },
      "./print-tree-button": { default: () => null },
      "./tree-transfer": { default: () => null },
      "./restore-placeholder": { default: () => null },
    }).default;
    async function renderTree() {
      let element = await family();
      if (element.type.name === "FamilyMembersForUser") element = await element.type(element.props);
      return renderToStaticMarkup(element);
    }
    user = { id: "member" };
    const html = await renderTree();
    assert.match(html, /A private family story\./);
    assert.match(html, /Born: 1940-05-04/);
    assert.match(html, /Passed: 2020-03-04/);
    assert.equal((html.match(/Existing Relative/g) ?? []).length, 1);
    assert.equal((html.match(/Honored Life™/g) ?? []).length, 3);
    user = { id: "outsider" };
    assert.doesNotMatch(await renderTree(), /A private family story|Existing Relative/);
    user = null;
    assert.doesNotMatch(await renderTree(), /A private family story|Existing Relative/);
    assert.ok((await actions.createHonoredLife({}, form(existing))).error);

    user = { id: "owner" };
    assert.ok((await actions.createHonoredLife({}, form({
      treeId: "tree", name: "Same Year", relationship: "Family",
      birthDate: "2000-01-01", passingDate: "2000-06-01",
    }))).success);
    const [{ id: sameYearId }] = (await db.query("SELECT id FROM family_placeholders WHERE name = 'Same Year'")).rows;
    const calendar = loadModule("app/actions/family-calendar.ts", {
      "node:crypto": crypto,
      "next/cache": dependencies["next/cache"],
      "@/lib/auth": { requireUser: async () => user },
      "@/lib/db": dependencies["@/lib/db"],
      "@/lib/family-calendar": dependencies["@/lib/family-calendar"],
      "@/lib/family-calendar-data": {},
      "@/lib/tree-milestones-data": {},
      "@/lib/family-activity": {},
      "@/lib/locales/family-feed": {},
      "@/lib/locales/family-calendar": loadModule("lib/locales/family-calendar.ts", {}),
      "@/lib/request-language": {},
    });
    const invalidUpdate = await calendar.saveTreeSourceDate({}, form({
      treeId: "tree", sourceId: sameYearId, sourceType: "placeholder",
      firstDate: "2000-12-01", secondDate: "",
    }));
    assert.ok(invalidUpdate.error);
    assert.equal((await db.query("SELECT birth_date::text AS date FROM family_placeholders WHERE id = $1", [sameYearId])).rows[0].date, "2000-01-01");

    await db.exec(`
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('legacy', 'tree', 'owner', 'Legacy Relative', 'Family', '2026-01-01', '2026-01-01');
      INSERT INTO honored_lives (family_placeholder_id, short_story)
      VALUES ('legacy', 'An older memory.');
    `);
    await db.query("UPDATE family_placeholders SET notes = 'Research note' WHERE id IN ($1, 'existing')", [sameYearId]);
    const scrapbook = loadModule("lib/moments-for-us.ts", {
      "server-only": {}, "@/lib/db": dependencies["@/lib/db"],
    });
    const initial = await scrapbook.getHonoredMemoriesForUs("member");
    const known = initial.find((item) => item.id === "existing");
    const legacy = initial.find((item) => item.id === "legacy");
    assert.equal(known.authorId, "admin");
    assert.equal(known.authorName, "admin");
    assert.equal(known.story, "A private family story.");
    assert.equal(known.hasPhoto, true);
    assert.equal(legacy.authorId, null);
    assert.equal(legacy.authorName, null);
    assert.equal(initial.some((item) => item.id === sameYearId), false);
    assert.equal(JSON.stringify(initial).includes("Research note"), false);
    assert.equal((await scrapbook.getHonoredMemoriesForUs("outsider")).length, 0);

    const photoRoute = loadModule("app/api/honored-lives/[id]/photo/route.ts", {
      "@/lib/auth": dependencies["@/lib/auth"],
      "@/lib/moments-for-us": scrapbook,
      "@/lib/profile-photo": dependencies["@/lib/profile-photo"],
    });
    const photoParams = { params: Promise.resolve({ id: "existing" }) };
    user = { id: "member" };
    const response = await photoRoute.GET(null, photoParams);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    user = { id: "outsider" };
    assert.equal((await photoRoute.GET(null, photoParams)).status, 404);
    user = null;
    assert.equal((await photoRoute.GET(null, photoParams)).status, 404);

    const mute = loadModule("app/actions/moments-for-us.ts", {
      "next/cache": dependencies["next/cache"],
      "@/lib/auth": dependencies["@/lib/auth"],
      "@/lib/db": dependencies["@/lib/db"],
      "@/lib/moment-access": { getMomentsForUs: async () => [] },
      "@/lib/moments-for-us": scrapbook,
      "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => true },
      "@/lib/locales/scrapbook": loadModule("lib/locales/scrapbook.ts", {
        "@/lib/locales/contributor-mute": loadModule("lib/locales/contributor-mute.ts", {}),
      }),
      "@/lib/locales/contributor-mute": loadModule("lib/locales/contributor-mute.ts", {}),
      "@/lib/request-language": { getGuestLanguage: async () => "en" },
    });
    user = { id: "outsider", preferredLanguage: "en" };
    assert.ok((await mute.muteMomentAuthor("existing", "day", "honored-life")).error);
    user = { id: "member", preferredLanguage: "en" };
    assert.ok((await mute.muteMomentAuthor("legacy", "day", "honored-life")).error);
    assert.equal((await mute.muteMomentAuthor("existing", "week", "honored-life")).success, true);
    assert.equal((await scrapbook.getHonoredMemoriesForUs("member")).some((item) => item.id === "existing"), true);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM moments_for_us_mutes WHERE viewer_user_id = 'member' AND author_user_id = 'admin'")).rows[0].count, 1);
    assert.equal((await scrapbook.getHonoredMemoriesForUs("member")).some((item) => item.id === "legacy"), true);
    assert.equal((await scrapbook.getHonoredMemoriesForUs("owner")).some((item) => item.id === "existing"), true);
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'member'");
    assert.equal((await scrapbook.getHonoredMemoriesForUs("member")).length, 0);
    await db.exec("INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('tree', 'member', 'member', '2026-01-01')");
    assert.equal((await mute.unmuteMomentAuthor("admin")).success, true);
    await db.exec("UPDATE honored_lives SET short_story = 'Updated story' WHERE family_placeholder_id = 'existing'");
    assert.equal((await scrapbook.getHonoredMemoriesForUs("member", "existing"))[0].story, "Updated story");
    await db.exec("UPDATE honored_lives SET profile_photo_data = 'changed' WHERE family_placeholder_id = 'existing'");
    assert.notEqual((await scrapbook.getHonoredMemoriesForUs("member", "existing"))[0].photoRevision, known.photoRevision);
    const updatedLife = {
      id: "existing", name: "Updated Relative", relationship: "Grandparent",
      birthDate: "1940-05-04", birthYear: "1940", passingDate: "2020-03-04",
      deathYear: "2020", memorialDate: "2020-06-08", story: "Revised memory",
      notes: "Family notes", photoData: existing.photoData, relationshipTo: "owner", showOnTree: "on",
    };
    for (const id of ["member", "outsider", "owner"]) {
      user = { id };
      assert.ok((await actions.updateHonoredLife({}, form(updatedLife))).error);
    }
    user = { id: "admin" };
    assert.ok((await actions.updateHonoredLife({}, form({ ...updatedLife, photoData: "bad" }))).error);
    assert.ok((await actions.updateHonoredLife({}, form({ ...updatedLife, birthYear: "1941" }))).error);
    assert.ok((await actions.updateHonoredLife({}, form({ ...updatedLife, relationshipTo: "placeholder:other" }))).error);
    assert.equal((await db.query("SELECT name FROM family_placeholders WHERE id = 'existing'")).rows[0].name, "Existing Relative");
    assert.match((await actions.updateHonoredLife({}, form(updatedLife))).success, /saved/);
    assert.equal((await db.query("SELECT name, notes FROM family_placeholders WHERE id = 'existing'")).rows[0].notes, "Family notes");
    assert.equal((await scrapbook.getHonoredMemoriesForUs("member", "existing"))[0].story, "Revised memory");

    await db.exec("UPDATE family_placeholders SET line_partner_type = 'placeholder', line_partner_id = 'existing' WHERE id = 'legacy'");
    assert.ok((await actions.updateHonoredLife({}, form({ ...updatedLife, relationshipTo: "placeholder:legacy" }))).error);
    const hidden = { ...updatedLife };
    delete hidden.showOnTree;
    assert.ok((await actions.updateHonoredLife({}, form(hidden))).error);
    assert.equal((await db.query("SELECT show_on_tree FROM honored_lives WHERE family_placeholder_id = 'existing'")).rows[0].show_on_tree, true);
    await db.exec("UPDATE family_placeholders SET line_partner_type = NULL, line_partner_id = NULL WHERE id = 'legacy'");
    assert.ok((await actions.updateHonoredLife({}, form(hidden))).success);
    user = { id: "member" };
    assert.doesNotMatch(await renderTree(), /Updated Relative/);
    assert.equal((await scrapbook.getHonoredMemoriesForUs("member", "existing"))[0].story, "Revised memory");
    user = { id: "admin" };
    assert.ok((await actions.updateHonoredLife({}, form(updatedLife))).success);
    await db.exec("UPDATE legacy_tree_members SET role = 'member' WHERE tree_id = 'tree' AND user_id = 'admin'");
    assert.match(renderToStaticMarkup(await detail(detailParams)), /editable/);
    assert.ok((await actions.updateHonoredLife({}, form({ ...updatedLife, story: "Edited as a member" }))).success);
    await db.exec("UPDATE family_placeholders SET line_partner_type = 'placeholder', line_partner_id = 'legacy' WHERE id = 'existing'");
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'admin'");
    const formerDashboard = renderToStaticMarkup(await dashboard());
    assert.match(formerDashboard, /Updated Relative/);
    assert.doesNotMatch(formerDashboard, /Family<\/p>/);
    const formerPage = await detail(detailParams);
    assert.match(renderToStaticMarkup(formerPage), /editable/);
    const formerEditor = formerPage.props.children.props.children.find((child) => child?.props?.life);
    assert.equal(formerEditor.props.life.canManagePosition, false);
    assert.equal(formerEditor.props.life.treeName, null);
    assert.equal(formerEditor.props.life.linePartnerId, null);
    assert.equal(formerEditor.props.life.notes, null);
    assert.equal(formerEditor.props.life.treeId, undefined);
    assert.equal(formerEditor.props.options.length, 0);
    assert.equal((await photoRoute.GET(null, photoParams)).status, 200);
    assert.equal((await scrapbook.getHonoredMemoriesForUs("admin", "existing")).length, 0);
    assert.ok((await actions.updateHonoredLife({}, form(updatedLife))).error);
    const formerUpdate = { ...updatedLife, story: "Edited after leaving the tree", photoData: "data:image/jpeg;base64,/9j/" };
    delete formerUpdate.relationshipTo;
    delete formerUpdate.notes;
    delete formerUpdate.showOnTree;
    await db.exec("UPDATE family_placeholders SET name = 'Tree-only name', birth_year = 1941, birth_date = '1941-05-04' WHERE id = 'existing'");
    assert.equal((await detail(detailParams)).props.children.props.children.find((child) => child?.props?.life).props.life.name, "Updated Relative");
    assert.ok((await actions.updateHonoredLife({}, form({ ...formerUpdate, notes: "Forged note" }))).error);
    assert.ok((await actions.updateHonoredLife({}, form({ ...formerUpdate, relationshipTo: "owner" }))).error);
    assert.ok((await actions.updateHonoredLife({}, form(formerUpdate))).success);
    const saved = (await db.query("SELECT line_partner_type, line_partner_id, notes, name, birth_year FROM family_placeholders WHERE id = 'existing'")).rows[0];
    assert.equal(saved.line_partner_type, "placeholder");
    assert.equal(saved.line_partner_id, "legacy");
    assert.equal(saved.notes, "Family notes");
    assert.equal(saved.name, "Tree-only name");
    assert.equal(saved.birth_year, 1941);
    assert.equal((await db.query("SELECT show_on_tree FROM honored_lives WHERE family_placeholder_id = 'existing'")).rows[0].show_on_tree, false);
    assert.equal((await scrapbook.getHonoredMemoriesForUs("owner", "existing"))[0].story, formerUpdate.story);
    assert.equal((await photoRoute.GET(null, photoParams)).headers.get("content-type"), "image/jpeg");
    await db.exec("DELETE FROM family_placeholders WHERE id = 'existing'");
    const detached = (await db.query("SELECT id, family_placeholder_id, name, birth_date::text AS birth_date, detached_notes, show_on_tree FROM honored_lives WHERE id = 'existing'")).rows[0];
    assert.equal(detached.family_placeholder_id, null);
    assert.equal(detached.name, "Updated Relative");
    assert.equal(detached.birth_date, "1940-05-04");
    assert.equal(detached.detached_notes, "Family notes");
    assert.equal(detached.show_on_tree, false);
    assert.match(renderToStaticMarkup(await dashboard()), /Updated Relative/);
    const detachedPage = await detail(detailParams);
    const detachedEditor = detachedPage.props.children.props.children.find((child) => child?.props?.life);
    assert.equal(detachedEditor.props.life.hasTreeEntry, false);
    assert.equal(detachedEditor.props.life.name, "Updated Relative");
    assert.equal(detachedEditor.props.life.notes, null);
    assert.equal(detachedEditor.props.life.canEdit, true);
    assert.ok((await actions.updateHonoredLife({}, form({ ...formerUpdate, name: "Memorial after removal" }))).success);
    assert.equal((await db.query("SELECT name FROM honored_lives WHERE id = 'existing'")).rows[0].name, "Memorial after removal");
    assert.equal((await photoRoute.GET(null, photoParams)).status, 200);
    user = { id: "owner" };
    await assert.rejects(() => detail(detailParams), /not found/);
    assert.ok((await actions.updateHonoredLife({}, form(formerUpdate))).error);
    assert.equal((await photoRoute.GET(null, photoParams)).status, 404);
    user = { id: "admin" };
    assert.ok((await actions.updateHonoredLife({}, form({ ...formerUpdate, showOnTree: "on" }))).error);
    user = null;
    assert.ok((await actions.updateHonoredLife({}, form(formerUpdate))).error);
    assert.equal((await photoRoute.GET(null, photoParams)).status, 404);
    await db.exec(`
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('temporary-tree', 'outsider', 'Temporary', '2026-01-01', '2026-01-01');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, notes, created_at, updated_at)
      VALUES ('temporary-person', 'temporary-tree', 'admin', 'Preserved Person', 'Parent', 'Owned note', '2026-01-01', '2026-01-01'),
             ('dependent', 'temporary-tree', 'outsider', 'Dependent', 'Child', NULL, '2026-01-01', '2026-01-01');
      UPDATE family_placeholders SET line_partner_type = 'placeholder', line_partner_id = 'temporary-person' WHERE id = 'dependent';
      INSERT INTO honored_lives (family_placeholder_id, contributor_user_id, short_story)
      VALUES ('temporary-person', 'admin', 'Preserved story');
    `);
    await assert.rejects(() => db.exec("DELETE FROM family_placeholders WHERE id = 'temporary-person'"), /positioned relative/);
    await db.exec("DELETE FROM legacy_trees WHERE id = 'temporary-tree'");
    const savedAfterTree = (await db.query("SELECT family_placeholder_id, name, detached_notes, detached_notes_visible FROM honored_lives WHERE id = 'temporary-person'")).rows[0];
    assert.equal(savedAfterTree.family_placeholder_id, null);
    assert.equal(savedAfterTree.name, "Preserved Person");
    assert.equal(savedAfterTree.detached_notes, "Owned note");
    assert.equal(savedAfterTree.detached_notes_visible, true);
    user = { id: "admin" };
    const treeDeletedDetail = await detail({ params: Promise.resolve({ id: "temporary-person" }) });
    const treeDeletedEditor = treeDeletedDetail.props.children.props.children.find((child) => child?.props?.life);
    assert.equal(treeDeletedEditor.props.life.notes, "Owned note");
    assert.ok((await actions.updateHonoredLife({}, form({ id: "temporary-person", name: "Edited Person", relationship: "Parent", story: "Revised", notes: "Updated owned note" }))).success);
    assert.equal((await db.query("SELECT detached_notes FROM honored_lives WHERE id = 'temporary-person'")).rows[0].detached_notes, "Updated owned note");
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('placeholder-owner', 'placeholder-owner@example.test', 'hash', 'Placeholder', 'Owner', 'Placeholder Owner', 'full-name', 'free', '2026-01-01', '2026-01-01'),
             ('tree-owner', 'tree-owner@example.test', 'hash', 'Tree', 'Owner', 'Tree Owner', 'full-name', 'free', '2026-01-01', '2026-01-01');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('owner-tree', 'tree-owner', 'Owned tree', '2026-01-01', '2026-01-01');
      INSERT INTO family_placeholders (id, legacy_tree_id, created_by_user_id, name, relationship, created_at, updated_at)
      VALUES ('owner-entry', 'owner-tree', 'placeholder-owner', 'Survives either owner', 'Parent', '2026-01-01', '2026-01-01'),
             ('owner-dependent', 'owner-tree', 'tree-owner', 'Dependent', 'Child', '2026-01-01', '2026-01-01');
      UPDATE family_placeholders SET line_partner_type = 'placeholder', line_partner_id = 'owner-entry' WHERE id = 'owner-dependent';
      INSERT INTO honored_lives (family_placeholder_id, contributor_user_id, short_story) VALUES ('owner-entry', 'admin', 'Still theirs');
    `);
    await db.exec("DELETE FROM users WHERE id = 'placeholder-owner'");
    const afterPlaceholderOwner = (await db.query("SELECT family_placeholder_id, name, short_story FROM honored_lives WHERE id = 'owner-entry'")).rows[0];
    assert.equal(afterPlaceholderOwner.family_placeholder_id, null);
    assert.equal(afterPlaceholderOwner.name, "Survives either owner");
    assert.equal(afterPlaceholderOwner.short_story, "Still theirs");
    await db.exec("DELETE FROM users WHERE id = 'tree-owner'");
    assert.equal((await db.query("SELECT name FROM honored_lives WHERE id = 'owner-entry'")).rows[0].name, "Survives either owner");
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'tree' AND user_id = 'member'");
    assert.equal((await scrapbook.getHonoredMemoriesForUs("member")).length, 0);
    assert.equal(await scrapbook.getHonoredLifePhoto("member", "existing"), null);
    await db.exec("DELETE FROM honored_lives WHERE id = 'existing'");
    assert.equal((await scrapbook.getHonoredMemoriesForUs("owner", "existing")).length, 0);
    assert.equal(await scrapbook.getHonoredLifePhoto("owner", "existing"), null);
  } finally {
    await db.close();
    await bootstrap.close();
  }
});
