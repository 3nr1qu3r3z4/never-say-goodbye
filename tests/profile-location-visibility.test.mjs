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
      if (name === "@/lib/locales/shared-moments") return loadModule("lib/locales/shared-moments.ts", {});
      if (name === "@/lib/locales/profile-preview") return loadModule("lib/locales/profile-preview.ts", {});
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
    Date, Error, process: { env: {} },
  });
  return exports;
}

const ProfileLocations = loadModule("app/profile-locations.tsx", {
  "react/jsx-runtime": jsxRuntime,
}).default;

const MomentCard = loadModule("app/moments/moment-card.tsx", {
  "react/jsx-runtime": jsxRuntime,
  "@/lib/moment-card-style": loadModule("lib/moment-card-style.ts", {}),
  "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
  "./moment-actions-menu": { default: ({ momentId, isAuthor }) =>
    React.createElement("button", { "data-owner": String(isAuthor) }, `Actions for ${momentId}`) },
  "./video-preview": { default: ({ momentId }) => React.createElement("span", { "data-video": momentId }, "▶") },
}).default;

const profile = {
  id: "person", displayName: "Jane", bio: "", location: "Seattle",
  birthplace: "Boston", descriptorOne: "Kind", descriptorTwo: "",
  descriptorThree: "", profilePhoto: null, personalMotto: "",
  publicProfilePhoto: false, publicProfileBio: false, publicSharedMoments: false,
  publicPersonalMoments: false, publicConnectedLives: false,
  publicLegacyTree: false, publicFutureMomentMakers: false,
  discoverability: "public",
};

const basicDependencies = {
  "react/jsx-runtime": jsxRuntime,
  "next/link": { default: ({ children }) => React.createElement("a", null, children) },
  "next/image": { default: () => null },
  "@/app/profile-locations": { default: ProfileLocations },
  "@/app/moments/moment-card": { default: MomentCard },
  "@/lib/moment-access": { getPublicProfileSharedMoments: async () => [] },
  "@/lib/moment-card-style": loadModule("lib/moment-card-style.ts", {}),
  "@/lib/frequent-visits": { frequentVisitsEnabled: () => false },
  "@/lib/request-language": { getGuestLanguage: async () => "en", getRequestLanguage: async () => "en" },
  "./visit-tracker": { default: () => null },
};

test("owner profile preview localizes visibility, sections and metadata without translating saved content", async () => {
  let visibility = "public";
  const sql = async (strings) => {
    const query = strings.join("");
    if (query.includes("FROM users AS u")) return [{
      ...profile, discoverability: visibility, publicBirthplace: true, publicLocation: true,
      publicPersonalMoments: true, publicConnectedLives: true,
    }];
    if (query.includes("FROM moments")) return [{ id: "m", title: "Original title", kind: "personal", audience: "public", hasAccessCode: false }];
    if (query.includes("FROM connected_lives")) return [{ id: "c", displayName: "Alex", relationship: "Custom relationship" }];
    return [];
  };
  const page = loadModule("app/my-profile/preview/page.tsx", {
    ...basicDependencies,
    "@/lib/auth": { requireUser: async () => ({ id: "person", preferredLanguage: "es" }) },
    "@/lib/db": { getSql: () => sql },
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
  });
  const html = renderToStaticMarkup(await page.default());
  for (const text of ["Visibilidad del perfil: Público", "Lugar de nacimiento", "Vive en", "Momentos personales",
    "Siempre conectados", "Original title", "Custom relationship", "Boston", "Seattle"]) assert.ok(html.includes(text), text);
  const metadata = await page.generateMetadata();
  assert.match(metadata.title, /Vista previa del perfil/);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.title, metadata.title);
  assert.doesNotMatch(JSON.stringify(metadata), /Jane|Original title/);
  visibility = "private";
  const privateHtml = renderToStaticMarkup(await page.default());
  assert.match(privateHtml, /Tu perfil es privado/);
  assert.doesNotMatch(privateHtml, /Original title|Custom relationship|Boston/);
});

test("public profile localizes guest and owner labels without changing visibility or authored content", async () => {
  let user = null;
  const sql = async (strings) => strings.join("").includes("FROM users AS u")
    ? [{ ...profile, publicPersonalMoments: true, publicProfilePhoto: true, profilePhoto: "data:image/png;base64,AA" }]
    : strings.join("").includes("FROM moments")
      ? [{ id: "m", title: "Original title", kind: "personal", audience: "public", hasAccessCode: false }]
      : [];
  const page = loadModule("app/moment-maker/[id]/page.tsx", {
    ...basicDependencies,
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "next/image": { default: ({ alt }) => React.createElement("img", { alt }) },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/db": { getSql: () => sql },
    "@/lib/request-language": { getGuestLanguage: async () => "es", getRequestLanguage: async () => "es" },
    "./connection-request-button": { default: () => null },
  });
  const props = { params: Promise.resolve({ id: "person" }) };
  const guest = renderToStaticMarkup(await page.default(props));
  for (const text of ["Mis momentos", "Lugar de nacimiento", "Vive en", "Momentos personales", "Original title", "Perfil de Jane"]) assert.ok(guest.includes(text), text);
  assert.doesNotMatch(guest, /Editar mi perfil/);
  user = { id: "person", preferredLanguage: "es" };
  assert.match(renderToStaticMarkup(await page.default(props)), /Editar mi perfil/);
  const metadata = await page.generateMetadata();
  assert.match(metadata.title, /Perfil de Moment Maker/);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.title, metadata.title);
  assert.doesNotMatch(JSON.stringify(metadata), /Jane|Original title/);
});

test("saved profile photo uses the same square framing in editor, preview and public profile", async () => {
  const photo = "data:image/png;base64,c2F2ZWQtY3JvcA==";
  const image = ({ src, alt, className }) => React.createElement("img", { src, alt, className });
  const dependencies = { ...basicDependencies, "next/image": { default: image } };
  const editor = loadModule("app/my-profile/profile-editor.tsx", {
    ...dependencies,
    react: React,
    "@/app/actions/profile": { saveProfile: () => {}, saveProfilePhoto: () => {} },
    "@/lib/convert-image": { isHeicFile: () => false, toSupportedImage: () => {} },
    "@/lib/photo-crop": loadModule("lib/photo-crop.ts", {}),
    "@/lib/locales/profile-editor": loadModule("lib/locales/profile-editor.ts", {}),
  }).default;
  const editorHtml = renderToStaticMarkup(React.createElement(editor, { ...profile, profilePhoto: photo, language: "en" }));
  const editorFrame = editorHtml.match(/<div class="[^"]*aspect-square[^"]*">[\s\S]*?<\/div>/)?.[0];
  assert.ok(editorFrame);

  const sql = async (strings) => strings.join("").includes("FROM users AS u")
    ? [{ ...profile, profilePhoto: photo, publicProfilePhoto: true }]
    : [];
  const preview = loadModule("app/my-profile/preview/page.tsx", {
    ...dependencies,
    "@/lib/auth": { requireUser: async () => ({ id: "person", preferredLanguage: "en" }) },
    "@/lib/db": { getSql: () => sql },
  }).default;
  const publicPage = loadModule("app/moment-maker/[id]/page.tsx", {
    ...dependencies,
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { getCurrentUser: async () => ({ id: "viewer", preferredLanguage: "en" }) },
    "@/lib/db": { getSql: () => sql },
    "./connection-request-button": { default: () => null },
  }).default;
  const previewHtml = renderToStaticMarkup(await preview());
  const publicHtml = renderToStaticMarkup(await publicPage({ params: Promise.resolve({ id: "person" }) }));
  for (const html of [previewHtml, publicHtml]) {
    const frame = html.match(/<figure[^>]*>[\s\S]*?<\/figure>/)?.[0];
    assert.ok(frame);
    assert.match(frame, /class="[^"]*\baspect-square\b/);
    assert.doesNotMatch(frame, /aspect-\[/);
    assert.match(frame, /src="data:image\/png;base64,c2F2ZWQtY3JvcA=="[^>]*class="object-cover object-center"/);
  }
  assert.match(editorFrame, /src="data:image\/png;base64,c2F2ZWQtY3JvcA=="[^>]*class="object-cover object-center"/);
  const spanish = renderToStaticMarkup(React.createElement(editor, { ...profile, profilePhoto: photo, language: "es" }));
  assert.match(spanish, /Nombre visible/);
  assert.match(spanish, /Subir foto de perfil/);
  assert.match(spanish, /Lugar de nacimiento/);
  assert.match(spanish, /Lugar de residencia/);
  assert.match(spanish, /Guardar perfil/);
  assert.match(spanish, /name="displayName"/);
});

test("Spanish profile validation and photo dialog use localized accessible text", () => {
  let stateIndex = 0;
  const overrides = { 1: "blob:photo", 2: { width: 200, height: 200 }, 3: 100 };
  const locale = loadModule("lib/locales/profile-editor.ts", {});
  const Editor = loadModule("app/my-profile/profile-editor.tsx", {
    ...basicDependencies,
    react: {
      useRef: () => ({ current: null }),
      useState: (initial) => [stateIndex in overrides ? overrides[stateIndex++] : (stateIndex++, initial), () => {}],
      useEffect: () => {},
      useTransition: () => [false, () => {}],
    },
    "@/app/actions/profile": { saveProfile: () => {}, saveProfilePhoto: () => {} },
    "@/lib/convert-image": { isHeicFile: () => false, toSupportedImage: () => {} },
    "@/lib/photo-crop": loadModule("lib/photo-crop.ts", {}),
    "@/lib/locales/profile-editor": locale,
  }).default;
  const elements = [];
  function visit(element) {
    if (Array.isArray(element)) return element.forEach(visit);
    if (!element || typeof element !== "object" || !element.props) return;
    elements.push(element);
    visit(element.props.children);
  }
  visit(Editor({ ...profile, language: "es" }));
  const name = elements.find((element) => element.type === "input" && element.props.name === "displayName");
  let validation;
  const input = { setCustomValidity: (value) => { validation = value; } };
  name.props.onInvalid({ currentTarget: input });
  assert.equal(validation, "Introduce un nombre visible.");
  name.props.onInput({ currentTarget: input });
  assert.equal(validation, "");
  assert.ok(elements.some((element) => element.props["aria-label"] === "Cancelar edición de la foto"));
  assert.ok(elements.some((element) => element.props["aria-label"] === "Vista previa del recorte cuadrado"));
  assert.ok(elements.some((element) => element.type === "span" && element.props.children?.[0] === "1,0" && element.props.children?.[1] === "×"));
  stateIndex = 0;
  assert.match(renderToStaticMarkup(Editor({ ...profile, language: "en" })), /1\.0×/);
  assert.equal(locale.profilePhotoError(new Error("Photo cropping is unavailable in this browser."), "es", "fallback"), "Este navegador no permite recortar fotos.");
  assert.equal(locale.profilePhotoError(new Error("This iPhone photo could not be converted. Please try again."), "es", "fallback"), "No se pudo convertir esta foto de iPhone. Inténtalo de nuevo.");
  assert.equal(locale.profilePhotoError(new Error("unknown failure"), "es", "fallback"), "fallback");
  assert.equal(locale.profilePhotoError(new Error("toString"), "es", "fallback"), "fallback");
});

test("profile Shared Moments use the shared cards and respect profile visibility", async () => {
  let visible = true;
  let discoverability = "public";
  const sql = async (strings) => {
    const text = strings.join("");
    if (text.includes("FROM users AS u")) {
      return [{ ...profile, publicSharedMoments: visible, discoverability }];
    }
    return [];
  };
  const calls = [];
  const dependencies = {
    ...basicDependencies,
    "@/lib/moment-access": { getPublicProfileSharedMoments: async (viewer, author) => {
      calls.push([viewer, author]);
      return [
        { id: "photo", audience: "public", title: "Photo story", story: "", writtenMessage: null, hasPhoto: true, hasVideo: false, authorName: "Jane", isAuthor: viewer === author },
        { id: "video", audience: "public", title: "Family video", story: "", writtenMessage: null, hasPhoto: false, hasVideo: true, authorName: "Jane", isAuthor: viewer === author },
        { id: "text", audience: "public", title: "Text story", story: "A family memory.", writtenMessage: null, hasPhoto: false, hasVideo: false, authorName: "Jane", isAuthor: viewer === author },
      ];
    } },
    "@/lib/db": { getSql: () => sql },
  };
  for (const [currentUser, expected] of [[{ id: "person", preferredLanguage: "en" }, "true"], [null, "false"]]) {
    const page = loadModule("app/moment-maker/[id]/page.tsx", {
      ...dependencies,
      "next/navigation": { notFound: () => { throw new Error("not found"); } },
      "@/lib/auth": { getCurrentUser: async () => currentUser },
      "./connection-request-button": { default: () => null },
    }).default;
    const html = renderToStaticMarkup(await page({ params: Promise.resolve({ id: "person" }) }));
    assert.match(html, new RegExp(`data-owner="${expected}">Actions for photo`));
    assert.match(html, /href="\/moments\/photo"[\s\S]*?src="\/api\/moments\/photo\/photo"[\s\S]*?Photo story[\s\S]*?<\/a>/);
    assert.match(html, /href="\/moments\/video"[\s\S]*?data-video="video"[\s\S]*?Video Moment[\s\S]*?<\/a>/);
    assert.match(html, /href="\/moments\/text"[\s\S]*?A family memory\.[\s\S]*?<\/a>/);
  }
  const spanishPage = loadModule("app/moment-maker/[id]/page.tsx", {
    ...dependencies,
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { getCurrentUser: async () => ({ id: "person", preferredLanguage: "es" }) },
    "./connection-request-button": { default: () => null },
  }).default;
  assert.match(renderToStaticMarkup(await spanishPage({ params: Promise.resolve({ id: "person" }) })), /Momentos compartidos/);
  const preview = loadModule("app/my-profile/preview/page.tsx", {
    ...dependencies,
    "@/lib/auth": { requireUser: async () => ({ id: "person", preferredLanguage: "en" }) },
  }).default;
  const previewHtml = renderToStaticMarkup(await preview());
  assert.match(previewHtml, /data-owner="true">Actions for photo/);
  assert.match(previewHtml, /href="\/moments\/photo"[\s\S]*?src="\/api\/moments\/photo\/photo"[\s\S]*?Photo story[\s\S]*?<\/a>/);
  assert.match(previewHtml, /href="\/moments\/video"[\s\S]*?data-video="video"[\s\S]*?Video Moment[\s\S]*?<\/a>/);
  assert.match(previewHtml, /href="\/moments\/text"[\s\S]*?A family memory\.[\s\S]*?<\/a>/);
  assert.deepEqual(calls, [["person", "person"], [null, "person"], ["person", "person"], ["person", "person"]]);
  visible = false;
  assert.doesNotMatch(renderToStaticMarkup(await preview()), /Photo story/);
  visible = true;
  discoverability = "private";
  assert.doesNotMatch(renderToStaticMarkup(await preview()), /Photo story/);
});

test("public profile Moment cards use neutral borders unless access-code protected", async () => {
  const sql = async (strings) => {
    const text = strings.join("");
    if (text.includes("FROM users AS u")) return [{ ...profile, publicPersonalMoments: true }];
    if (text.includes("FROM moments")) return [
      { id: "public", title: "Public story", kind: "personal", audience: "public", hasAccessCode: false },
      { id: "protected", title: "Protected story", kind: "personal", audience: "public", hasAccessCode: true },
    ];
    return [];
  };
  for (const isPreview of [true, false]) {
    const page = loadModule(isPreview ? "app/my-profile/preview/page.tsx" : "app/moment-maker/[id]/page.tsx", {
      ...basicDependencies,
      "next/navigation": { notFound: () => { throw new Error("not found"); } },
      "@/lib/auth": { requireUser: async () => ({ id: "person", preferredLanguage: "en" }), getCurrentUser: async () => null },
      "@/lib/db": { getSql: () => sql },
      "./connection-request-button": { default: () => null },
    }).default;
    const html = renderToStaticMarkup(await page({ params: Promise.resolve({ id: "person" }) }));
    assert.match(html, /border-\[color:var\(--nsg-border\)\]\/10[^"]*"[^>]*>.*?Public story/);
    assert.match(html, /border-\[#d8a35b\]\/50[^"]*"[^>]*>.*?Protected story/);
    assert.doesNotMatch(html, /Private Moment|🔒/);
  }
});

test("profile preview displays each location only when its visibility is enabled", async () => {
  for (const [showBirth, showLocation] of [[false, false], [true, false], [false, true], [true, true]]) {
    const sql = async (strings) => strings.join("").includes("FROM users AS u")
      ? [{ ...profile, publicBirthplace: showBirth, publicLocation: showLocation }]
      : [];
    const page = loadModule("app/my-profile/preview/page.tsx", {
      ...basicDependencies,
      "@/lib/auth": { requireUser: async () => ({ id: "person", preferredLanguage: "en" }) },
      "@/lib/db": { getSql: () => sql },
    }).default;
    const html = renderToStaticMarkup(await page());
    assert.equal(html.includes("Boston"), showBirth);
    assert.equal(html.includes("Seattle"), showLocation);
    if (showBirth) assert.ok(html.indexOf("Kind") < html.indexOf("Born In"));
    if (showLocation) assert.ok(html.indexOf("Kind") < html.indexOf("Lives In"));
  }
});

test("public profile displays enabled locations beneath the descriptors", async () => {
  for (const [showBirth, showLocation] of [[false, false], [true, false], [false, true], [true, true]]) {
    const sql = async (strings) => strings.join("").includes("FROM users AS u")
      ? [{ ...profile, birthplace: showBirth ? "Boston" : "", location: showLocation ? "Seattle" : "" }]
      : [];
    const page = loadModule("app/moment-maker/[id]/page.tsx", {
      ...basicDependencies,
      "next/navigation": { notFound: () => { throw new Error("not found"); } },
      "@/lib/auth": { getCurrentUser: async () => null },
      "@/lib/db": { getSql: () => sql },
      "./connection-request-button": { default: () => null },
    }).default;
    const html = renderToStaticMarkup(await page({ params: Promise.resolve({ id: "person" }) }));
    assert.equal(html.includes("Boston"), showBirth);
    assert.equal(html.includes("Seattle"), showLocation);
    if (showBirth) assert.ok(html.indexOf("Kind") < html.indexOf("Born In"));
    if (showLocation) assert.ok(html.indexOf("Kind") < html.indexOf("Lives In"));
  }
});

test("empty or whitespace locations do not create empty labels", () => {
  const html = renderToStaticMarkup(React.createElement(ProfileLocations, {
    birthplace: " ", location: "",
  }));
  assert.equal(html, "");
});

test("public profile and search queries suppress disabled values before rendering", async () => {
  const publicQueries = [];
  const sql = async (strings) => {
    const text = strings.join("?");
    publicQueries.push(text);
    return text.includes("FROM users AS u")
      ? [{ ...profile, birthplace: "", location: "" }]
      : [];
  };
  const page = loadModule("app/moment-maker/[id]/page.tsx", {
    ...basicDependencies,
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { getCurrentUser: async () => null },
    "@/lib/db": { getSql: () => sql },
    "./connection-request-button": { default: () => null },
  }).default;
  const html = renderToStaticMarkup(await page({ params: Promise.resolve({ id: "person" }) }));
  assert.doesNotMatch(html, /Boston|Seattle/);
  assert.match(publicQueries[0], /CASE WHEN u\.public_birthplace THEN COALESCE\(u\.birthplace, ''\) ELSE '' END AS birthplace/);
  assert.match(publicQueries[0], /CASE WHEN u\.public_location THEN COALESCE\(u\.location, ''\) ELSE '' END AS location/);

  const searchQueries = [];
  const search = loadModule("app/search/page.tsx", {
    ...basicDependencies,
    "@/lib/auth": { getCurrentUser: async () => null },
    "@/lib/request-language": { getGuestLanguage: async () => "en" },
    "@/lib/locales/search": loadModule("lib/locales/search.ts", {}),
    "@/lib/moment-access": { searchAccessibleMoments: async () => [] },
    "@/lib/legacy-search": { searchOwnedLegacy: async () => ({ trees: [], futureMakers: [], drafts: [] }) },
    "@/app/moments/moment-card": { default: () => null },
    "@/lib/db": { getSql: () => async (strings) => {
      searchQueries.push(strings.join("?"));
      return [];
    } },
    "./search-form": { default: () => null },
  }).default;
  await search({ searchParams: Promise.resolve({ name: "Jane" }) });
  assert.match(searchQueries[0], /CASE WHEN u\.public_location THEN COALESCE\(u\.location, ''\) ELSE '' END AS location/);
});

test("owners receive their actual location values independently of visitor settings", async () => {
  const page = loadModule("app/my-profile/page.tsx", {
    ...basicDependencies,
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children) },
    "@/lib/auth": { requireUser: async () => ({ id: "person", displayName: "Jane", preferredLanguage: "en" }) },
    "@/lib/db": { getSql: () => async () => [profile] },
    "@/lib/successor": { canManageSuccessor: async () => false },
    "@/lib/entitlements": { getEntitlements: async () => { throw new Error("Unexpected entitlement lookup"); } },
    "@/lib/site-themes": { siteThemes: [{ id: "classic" }] },
    "@/lib/translations": { getTranslations: () => ({ languageSettings: {} }) },
    "@/lib/locales/metadata": loadModule("lib/locales/metadata.ts", {}),
    "@/lib/locales/my-profile": loadModule("lib/locales/my-profile.ts", {}),
    "../language-settings": { default: () => null },
    "./profile-editor": { default: ({ birthplace, location }) =>
      React.createElement(ProfileLocations, { birthplace, location }) },
    "./appearance": { default: () => null },
    "../account-time-zone": { default: () => null },
  }).default;
  const html = renderToStaticMarkup(await page());
  assert.match(html, /Boston/);
  assert.match(html, /Seattle/);
  assert.match(html, /href="\/email-preferences"[^>]*>Email Preferences<\/a>/);
});

test("Legacy Controls save both visibility settings for the authenticated user", async () => {
  for (const [showBirth, showLocation] of [[false, false], [true, false], [false, true], [true, true]]) {
    const calls = [];
    const actions = loadModule("app/actions/legacy-controls.ts", {
      "next/cache": { revalidatePath: () => {} },
      "next/navigation": { redirect: () => {} },
      "@/lib/auth": { requireUser: async () => ({ id: "person" }) },
      "@/lib/db": { getSql: () => async (strings, ...values) =>
        calls.push({ text: strings.join("?"), values }) },
      "@/lib/start-page": { isStartPage: (value) => value === "my-legacy" },
      "@/lib/locales/legacy-controls": loadModule("lib/locales/legacy-controls.ts", {}),
    });
    const data = new FormData();
    data.set("discoverability", "public");
    data.set("treeParticipation", "owner");
    data.set("defaultStartPage", "my-legacy");
    if (showBirth) data.set("publicBirthplace", "on");
    if (showLocation) data.set("publicLocation", "on");
    await actions.saveLegacyControls(data);
    assert.match(calls[0].text, /public_birthplace = \?,\s*public_location = \?/);
    assert.deepEqual(calls[0].values.slice(4, 6), [showBirth, showLocation]);
    assert.equal(calls[0].values.at(-1), "person");
  }
});
