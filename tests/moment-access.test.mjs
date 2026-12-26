import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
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
    exports,
    Buffer, ...globals,
    process, Request, Response, console,
    require: (name) => {
      if (name === "@/lib/locales/shared-moments") return loadModule("lib/locales/shared-moments.ts", {});
      if (name === "@/lib/locales/contributor-mute") return loadModule("lib/locales/contributor-mute.ts", {});
      if (name === "@/lib/locales/moment-edit") return loadModule("lib/locales/moment-edit.ts", {});
      if (name === "@/lib/locales/moment-detail") return loadModule("lib/locales/moment-detail.ts", {});
      if (name === "@/lib/locales/future-record") return loadModule("lib/locales/future-record.ts", {});
      if (name === "@/lib/locales/scrapbook") return loadModule("lib/locales/scrapbook.ts", {});
      if (name === "@/lib/request-language" && !(name in dependencies)) return { getGuestLanguage: async () => "en", getRequestLanguage: async () => "en" };
      if (name === "@/lib/locales/quota") return loadModule("lib/locales/quota.ts", {});
      if (name === "@/lib/membership-quota" && !(name in dependencies)) return { membershipQuotaError: () => null };
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

test("scrapbook sorts recorded dates without filtering memories and keeps unknown dates last", () => {
  const { sortMomentsForUs } = loadModule("lib/moments-for-us-sort.ts", {
    "@/lib/family-calendar": loadModule("lib/family-calendar.ts", {}),
  });
  const moments = [
    { id: "unknown", authorId: "a", tags: "", dateTaken: null, photoUploadedAt: null, videoUploadedAt: null },
    { id: "invalid", authorId: "a", tags: "", dateTaken: "2025-02-29", photoUploadedAt: "2026-02-31T10:00:00Z", videoUploadedAt: "invalid" },
    { id: "old", authorId: "b", tags: "Trip", dateTaken: "2019-01-01", photoUploadedAt: null, videoUploadedAt: "2026-02-01T10:00:00Z" },
    { id: "new", authorId: "a", tags: "Family, Holiday", dateTaken: "2020-02-29", photoUploadedAt: "2026-01-01T10:00:00Z", videoUploadedAt: "2026-03-02T10:00:00Z" },
    { id: "tied", authorId: "a", tags: "Family", dateTaken: "2020-02-29", photoUploadedAt: "2026-03-02T10:00:00Z", videoUploadedAt: null },
  ];
  const ids = (order) => Array.from(sortMomentsForUs(moments, order), (item) => item.id);
  assert.deepEqual(ids("newest"), ["unknown", "invalid", "old", "new", "tied"]);
  assert.deepEqual(ids("oldest"), ["tied", "new", "old", "invalid", "unknown"]);
  assert.deepEqual(ids("taken"), ["new", "tied", "old", "unknown", "invalid"]);
  assert.deepEqual(ids("uploaded"), ["new", "tied", "old", "unknown", "invalid"]);
  assert.deepEqual(Array.from(moments, (item) => item.id), ["unknown", "invalid", "old", "new", "tied"]);
});

test("moment page authorizes before rendering and hides denied or missing moments", async () => {
  let allowed = false;
  let signedIn = true;
  let photoData = null;
  let hasVideo = false;
  let hasAudio = false;
  let language = "en";
  const calls = [];
  const detail = loadModule("app/moments/[id]/page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/image": { default: (props) => React.createElement("img", { src: props.src, alt: props.alt }) },
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { getCurrentUser: async () => signedIn ? { id: "viewer", preferredLanguage: language } : null },
    "@/lib/request-language": { getRequestLanguage: async () => language, getGuestLanguage: async () => language },
    "@/lib/family-activity": { getUnreadFamilyFeedActivity: async () => [] },
    "@/app/mark-family-activity-read": { default: () => null },
    "@/lib/moment-access": {
      getAccessibleMoment: async (...args) => {
        calls.push(args);
        return allowed
          ? {
            id: "moment", title: "A story", authorName: "Author", authorId: "author", hasVideo, hasAudio,
            updatedAt: "2026-01-02T03:04:00Z", isAuthor: false,
            story: "Memory", writtenMessage: "Message", tags: "family",
            photoName: "photo.jpg", photoData, videoName: "video.mp4", voiceName: "old.mp3",
          }
          : null;
      },
    },
  });
  const page = detail.default;

  await assert.rejects(page({ params: Promise.resolve({ id: "moment" }) }), /not found/);
  assert.deepEqual(calls[0], ["viewer", "moment"]);
  allowed = true;
  const html = renderToStaticMarkup(await page({ params: Promise.resolve({ id: "moment" }) }));
  assert.match(html, /A story/);
  assert.match(html, /Memory/);
  assert.match(html, /Message/);
  assert.match(html, /Tags: family/);
  assert.match(html, /Last updated:/);
  assert.match(html, /2026-01-02T03:04:00Z/);
  assert.doesNotMatch(html, /Edit Moment/);
  assert.match(html, /Photo: photo.jpg/);
  assert.match(html, /Audio: old.mp3/);
  assert.match(html, /files were not uploaded/);
  photoData = "data:image/jpeg;base64,/9j/2Q==";
  const withPhoto = renderToStaticMarkup(await page({ params: Promise.resolve({ id: "moment" }) }));
  assert.match(withPhoto, /src="data:image\/jpeg;base64,\/9j\/2Q=="/);
  assert.doesNotMatch(withPhoto, /Photo: photo.jpg/);
  assert.match(withPhoto, /Video: video.mp4/);
  assert.match(withPhoto, /files were not uploaded/);
  hasVideo = true;
  const withVideo = renderToStaticMarkup(await page({ params: Promise.resolve({ id: "moment" }) }));
  assert.match(withVideo, /<video[^>]*src="\/api\/moments\/moment\/video"/);
  assert.doesNotMatch(withVideo, /Video: video.mp4/);
  hasAudio = true;
  const withAudio = renderToStaticMarkup(await page({ params: Promise.resolve({ id: "moment" }) }));
  assert.match(withAudio, /<audio[^>]*controls=""/);
  assert.match(withAudio, /src="\/api\/moments\/moment\/audio"/);
  assert.doesNotMatch(withAudio, /Audio: old.mp3/);
  language = "es";
  const spanish = renderToStaticMarkup(await page({ params: Promise.resolve({ id: "moment" }) }));
  assert.match(spanish, /Por Author/);
  assert.match(spanish, /Última actualización:/);
  assert.match(spanish, /Etiquetas: family/);
  assert.match(spanish, /Foto de A story/);
  assert.match(spanish, /Video de A story/);
  assert.match(spanish, /Audio de A story/);
  assert.match(spanish, /Memory/);
  const metadata = await detail.generateMetadata();
  assert.equal(metadata.title, "Momento compartido | Never Say Goodbye");
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.title, metadata.title);
  signedIn = false;
  photoData = null;
  hasVideo = false;
  hasAudio = false;
  const spanishGuest = renderToStaticMarkup(await page({ params: Promise.resolve({ id: "moment" }) }));
  assert.match(spanishGuest, /photo\.jpg/);
  assert.match(spanishGuest, /video\.mp4/);
  assert.match(spanishGuest, /old\.mp3/);
  assert.match(spanishGuest, /no se cargaron/i);
  assert.doesNotMatch(spanishGuest, /Editar momento/);
  assert.deepEqual(calls[6], [null, "moment"]);
});

test("activity read failures offer a localized retry", async () => {
  const calls = [];
  const read = loadModule("app/mark-family-activity-read.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: {
      useState: () => [true, () => {}],
      useCallback: (fn) => fn,
      useEffect() {},
      startTransition: (fn) => fn(),
    },
    "@/app/actions/family-activity": { markFamilyFeedActivityRead: async (id) => { calls.push(id); } },
  }, { window: { dispatchEvent() {} }, Event }).default;
  const alert = read({ notificationIds: ["activity"], language: "es" });
  const html = renderToStaticMarkup(alert);
  assert.match(html, /No se pudo marcar esta actividad como leída/);
  assert.match(html, /Intentar de nuevo/);
  alert.props.children[2].props.onClick();
  await Promise.resolve();
  assert.deepEqual(calls, ["activity"]);
});

test("shared moment cards link their previews and titles without enclosing the actions menu", async () => {
  const rows = [
    { id: "photo/id", audience: "public", title: "Turning 5", story: "", writtenMessage: null, hasPhoto: true, hasVideo: false, authorName: "Alex", authorId: "viewer", isAuthor: true },
    { id: "video", audience: "family", title: "Family video", story: "", writtenMessage: null, hasPhoto: false, hasVideo: true, authorName: "Sam", authorId: "other", isAuthor: false },
    { id: "text", audience: "private", title: "A story", story: "Today we celebrated together.", writtenMessage: null, hasPhoto: false, hasVideo: false, authorName: "Lee", isAuthor: true },
    { id: "message", audience: "connections", title: "A note", story: " ", writtenMessage: "Thinking of you.", hasPhoto: false, hasVideo: false, authorName: "Lee", isAuthor: true },
    { id: "audio", audience: "public", title: "Family recording", story: "", writtenMessage: null, hasPhoto: false, hasVideo: false, hasAudio: true, authorName: "Sam", isAuthor: false },
  ];
  const card = loadModule("app/moments/moment-card.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
    "@/lib/moment-card-style": loadModule("lib/moment-card-style.ts", {}),
    "./moment-actions-menu": { default: ({ title, allowMute }) => React.createElement("button", { "data-mute": String(allowMute) }, `Actions for ${title}`) },
    "./video-preview": { default: ({ momentId }) => React.createElement("span", { "data-video": momentId }, "▶") },
  }).default;
  let language = "en";
  const momentsPage = loadModule("app/moments/page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children }) => React.createElement("a", { href }, children) },
    "@/lib/auth": { requireUser: async () => ({ id: "viewer", preferredLanguage: language }) },
    "@/lib/request-language": { getRequestLanguage: async () => language },
    "@/lib/moment-access": { getAccessibleMoments: async (id) => { assert.equal(id, "viewer"); return rows; } },
    "@/lib/moments-for-us": { getMutedMomentAuthors: async () => [] },
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
    "./moment-card": { default: card },
    "./muted-people": { default: () => null },
  });
  const page = momentsPage.default;
  const html = renderToStaticMarkup(await page());
  const cards = html.match(/<li class="relative[^"]*">/g);
  assert.match(cards[0], /border-\[color:var\(--nsg-border\)\]\/10/);
  for (const cardHtml of cards.slice(1, 4)) assert.match(cardHtml, /border-\[#d8a35b\]\/50/);
  assert.match(cards[4], /border-\[color:var\(--nsg-border\)\]\/10/);
  assert.match(html, /🎵 Audio/);
  assert.match(html, /<button data-mute="false">Actions for Turning 5<\/button><a href="\/moments\/photo%2Fid"[\s\S]*?<img[^>]*src="\/api\/moments\/photo%2Fid\/photo"[\s\S]*?Turning 5[\s\S]*?<\/a>/);
  assert.match(html, /<button data-mute="true">Actions for Family video<\/button>/);
  assert.match(html, /href="\/moments\/video"[\s\S]*?data-video="video"[\s\S]*?Family video[\s\S]*?Video Moment[\s\S]*?<\/a>/);
  assert.match(html, /href="\/moments\/text"[\s\S]*?Today we celebrated together\.[\s\S]*?<\/a>/);
  assert.match(html, /href="\/moments\/message"[\s\S]*?Thinking of you\.[\s\S]*?<\/a>/);
  assert.doesNotMatch(html, /<a[^>]*>[^<]*<button/);
  language = "es";
  const spanish = renderToStaticMarkup(await page());
  assert.match(spanish, /Momentos compartidos/);
  assert.match(spanish, /Momento en video/);
  assert.match(spanish, /Por Sam/);
  const metadata = await momentsPage.generateMetadata();
  assert.equal(metadata.title, "Momentos compartidos | Never Say Goodbye");
  assert.equal(metadata.twitter.description, metadata.description);
});

test("Spanish shared Moment cards retain authored text and localize the deletion dialog", async () => {
  const Menu = loadModule("app/moments/moment-actions-menu.tsx", {
    "react/jsx-runtime": jsxRuntime, react: React,
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
    "@/app/actions/moments": { deleteSharedMoment() {} },
    "@/app/actions/moments-for-us": { muteMomentAuthor() {} },
  }).default;
  const Card = loadModule("app/moments/moment-card.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/image": { default: () => null },
    "@/lib/moment-card-style": loadModule("lib/moment-card-style.ts", {}),
    "./moment-actions-menu": { default: Menu },
    "./video-preview": { default: () => null },
  }).default;
  const html = renderToStaticMarkup(React.createElement(Card, {
    language: "es",
    moment: { id: "m", title: "Family day", story: "My story", authorName: "Jane", audience: "public", isAuthor: true, hasVideo: false, hasPhoto: false, hasAudio: false },
  }));
  for (const text of ["Family day", "My story", "Por Jane", "Acciones para Family day", "Editar momento", "¿Eliminar momento?", "¿Seguro que deseas eliminar este momento permanentemente?", "Cancelar"]) {
    assert.ok(html.includes(text), text);
  }
});

test("shared Moment deletion errors use guest and owner languages", async () => {
  let user = null;
  const actions = loadModule("app/actions/moments.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
    "@/lib/db": { getSql: () => async () => [] },
    "@/lib/moment-access": {}, "@/lib/future-moment-edit": {},
  });
  assert.equal((await actions.deleteSharedMoment("m")).error, "Inicia sesión para eliminar un momento.");
  user = { id: "owner", preferredLanguage: "es" };
  assert.equal((await actions.deleteSharedMoment("")).error, "No se encontró este momento.");
  assert.equal((await actions.deleteSharedMoment("m")).error, "Este momento ya no está disponible para eliminarlo.");
});

test("mute action validation respects the guest or account language", async () => {
  let user = null;
  const actions = loadModule("app/actions/moments-for-us.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
    "@/lib/db": { getSql: () => async () => [] },
    "@/lib/moment-access": { getAccessibleMoment: async () => null },
    "@/lib/moments-for-us": { getHonoredMemoriesForUs: async () => [] },
    "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => true },
  });
  assert.equal((await actions.muteMomentAuthor("m", "day")).error, "Esta acción no está disponible.");
  user = { id: "owner", preferredLanguage: "es" };
  assert.equal((await actions.muteMomentAuthor("m", "invalid")).error, "Elige un período válido para silenciar.");
  assert.equal((await actions.muteMomentAuthor("m", "day")).error, "Este recuerdo ya no está disponible.");
  assert.equal((await actions.unmuteMomentAuthor("")).error, "Elige una persona válida.");
  assert.equal((await actions.unmuteMomentAuthor("other")).error, "Esta persona ya no está silenciada.");
});

test("Moment edits localize validation, conflicts and success without changing submitted text", async () => {
  let user = null;
  const saved = [];
  const moment = { isAuthor: true, updatedAt: "version", hasMessage: false, hasPhoto: false, hasAudio: false, hasVideo: false };
  const actions = loadModule("app/actions/moments.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/request-language": { getGuestLanguage: async () => "es" },
    "@/lib/db": { getSql: () => async (_strings, ...values) => { saved.push(values); return [{ updatedAt: "new-version" }]; } },
    "@/lib/moment-access": { getAccessibleMoment: async () => moment },
    "@/lib/future-moment-edit": { getEditableFutureMoment: async () => moment },
  });
  const form = (version = "version", story = "My story") => {
    const data = new FormData();
    for (const [key, value] of Object.entries({ id: "m", version, title: "Family day", story, tags: "family" })) data.set(key, value);
    return data;
  };
  for (const action of [actions.saveSharedMoment, actions.saveFutureMoment]) {
    user = null;
    assert.equal((await action({}, form())).error, "Inicia sesión para editar un momento.");
    user = { id: "owner", preferredLanguage: "es" };
    assert.match((await action({}, new FormData())).error, /Revisa el título/);
    assert.match((await action({}, form("old"))).error, /cambió en otro lugar/);
    assert.match((await action({}, form("version", ""))).error, /Conserva una historia/);
    const result = await action({}, form());
    assert.equal(result.success, "Cambios guardados.");
    assert.equal(result.version, "new-version");
  }
  for (const values of saved) {
    assert.ok(values.includes("Family day"));
    assert.ok(values.includes("My story"));
  }
});

test("photo previews recheck access and return private image data only for authorized moments", async () => {
  const photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
  let result = null;
  let viewer = { id: "viewer" };
  const calls = [];
  const route = loadModule("app/api/moments/[id]/photo/route.ts", {
    "@/lib/auth": { getCurrentUser: async () => viewer },
    "@/lib/moment-access": { getAccessibleMoment: async (...args) => { calls.push(args); return result; } },
    "@/lib/cannot-open-until": { getAccessibleTimeCapsule: async () => null },
    "@/lib/personal-moments": { getAccessiblePersonalMoment: async () => null },
    "@/lib/profile-photo": loadModule("lib/profile-photo.ts", { "server-only": {} }),
  });
  const get = () => route.GET(new Request("https://example.test/photo"), { params: Promise.resolve({ id: "moment" }) });
  assert.equal((await get()).status, 404);
  assert.deepEqual(calls[0], ["viewer", "moment"]);
  result = { photoData: photo };
  const response = await get();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), Buffer.from(photo.split(",")[1], "base64"));
  viewer = null;
  result = null;
  const denied = await get();
  assert.equal(denied.status, 404);
  assert.equal(denied.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(calls[2], [null, "moment"]);
});

test("video previews load the authorized first frame near the viewport", () => {
  let visible = false;
  let callback;
  let observed = false;
  let disconnected = false;
  class Observer {
    constructor(onIntersection) { callback = onIntersection; }
    observe() { observed = true; }
    disconnect() { disconnected = true; }
  }
  const jsx = (type, props) => ({ type, props });
  let effect;
  const VideoPreview = loadModule("app/moments/video-preview.tsx", {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    react: {
      useEffect: (fn) => { effect = fn; },
      useRef: () => ({ current: {} }),
      useState: () => [visible, (value) => { visible = value; }],
    },
  }, { window: { IntersectionObserver: Observer }, IntersectionObserver: Observer }).default;
  const initial = VideoPreview({ momentId: "video/id" });
  assert.equal(initial.props.children[0], false);
  const cleanup = effect();
  assert.equal(observed, true);
  callback([{ isIntersecting: false }]);
  assert.equal(visible, false);
  callback([{ isIntersecting: true }]);
  assert.equal(visible, true);
  assert.equal(disconnected, true);
  const loaded = VideoPreview({ momentId: "video/id" }).props.children[0];
  assert.equal(loaded.type, "video");
  assert.equal(loaded.props.src, "/api/moments/video%2Fid/video#t=0.001");
  assert.equal(loaded.props.preload, "metadata");
  assert.equal(loaded.props.muted, true);
  assert.equal(loaded.props["aria-hidden"], "true");
  assert.equal(loaded.props.tabIndex, -1);
  cleanup();
});

test("moment menu confirms deletion and hides management actions from non-authors", async () => {
  const states = [];
  const menu = { open: true, contains: () => false };
  let opened = 0;
  let closed = 0;
  let refreshed = 0;
  let calls = 0;
  let fail = true;
  const muted = [];
  const refs = [
    { current: menu },
    { current: { focus() {} } },
    { current: { showModal: () => { opened++; }, close: () => { closed++; } } },
  ];
  let refIndex = 0;
  const jsx = (type, props) => ({ type, props });
  const Menu = loadModule("app/moments/moment-actions-menu.tsx", {
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
    react: {
      useEffect() {},
      useId: () => "id",
      useRef: () => refs[refIndex++],
      useState: (initial) => {
        const index = states.length;
        states.push(initial);
        return [initial, (value) => { states[index] = value; }];
      },
    },
    "next/navigation": { useRouter: () => ({ refresh: () => { refreshed++; } }) },
    "@/app/actions/moments": { deleteSharedMoment: async (id) => {
      calls++;
      assert.equal(id, "moment");
      return fail ? { error: "Could not delete" } : { success: true };
    } },
    "@/app/actions/moments-for-us": { muteMomentAuthor: async (...args) => { muted.push(args); return { success: true }; } },
  }).default;
  function find(node, predicate) {
    if (!node || typeof node !== "object") return undefined;
    if (predicate(node)) return node;
    for (const child of [node.props?.children].flat(Infinity)) {
      const found = find(child, predicate);
      if (found) return found;
    }
  }
  const tree = Menu({ momentId: "moment", title: "Story", isAuthor: true, language: "en" });
  const deleteButton = find(tree, (node) => node.type === "button" && node.props.children === "Delete Moment");
  assert.ok(deleteButton);
  assert.equal(find(tree, (node) => node.type === "a" && node.props.children === "Edit Moment")?.props.href, "/moments/moment/edit");
  deleteButton.props.onClick();
  assert.equal(opened, 1);
  assert.equal(menu.open, false);
  assert.equal(calls, 0);
  find(tree, (node) => node.type === "button" && node.props.children === "Cancel").props.onClick();
  assert.equal(closed, 1);
  assert.equal(calls, 0);
  deleteButton.props.onClick();
  const form = find(tree, (node) => node.type === "form");
  await form.props.onSubmit({ preventDefault() {} });
  assert.equal(states[1], "Could not delete");
  assert.equal(refreshed, 0);
  fail = false;
  await form.props.onSubmit({ preventDefault() {} });
  assert.equal(calls, 2);
  assert.equal(closed, 2);
  assert.equal(refreshed, 1);

  refIndex = 0;
  states.length = 0;
  const visitorTree = Menu({ momentId: "moment", title: "Story", isAuthor: false, language: "en" });
  assert.ok(find(visitorTree, (node) => node.type === "a" && node.props.children === "View Moment"));
  assert.equal(find(visitorTree, (node) => node.type === "a" && node.props.children === "Edit Moment"), undefined);
  assert.equal(find(visitorTree, (node) => node.type === "button" && node.props.children === "Delete Moment"), undefined);
  assert.equal(find(visitorTree, (node) => node.type === "dialog"), undefined);
  refIndex = 0;
  states.length = 0;
  const muteTree = Menu({ momentId: "moment", title: "Story", isAuthor: false, language: "en", allowMute: true });
  assert.ok(find(muteTree, (node) => node.props?.children === "Mute content from this person"));
  for (const [label, duration] of [["1 day", "day"], ["1 week", "week"], ["1 month", "month"], ["Indefinitely", "indefinite"]]) {
    const option = find(muteTree, (node) => node.type === "button" && node.props.children === label);
    assert.ok(option, label);
    option.props.onClick();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(muted.at(-1), ["moment", duration, "moment"]);
  }
  refIndex = 0;
  states.length = 0;
  const spanishVisitor = Menu({ momentId: "moment", title: "Story", isAuthor: false, language: "es" });
  assert.ok(find(spanishVisitor, (node) => node.type === "a" && node.props.children === "Ver momento"));
  assert.equal(find(spanishVisitor, (node) => node.type === "a" && node.props.children === "Editar momento"), undefined);
  assert.equal(find(spanishVisitor, (node) => node.type === "button" && node.props.children === "Eliminar momento"), undefined);
});

test("Moment editor localizes required-title browser validation and clears it on correction", () => {
  const inputs = [];
  const capture = (factory) => (type, props, key) => {
    if (type === "input") inputs.push(props);
    return factory(type, props, key);
  };
  const Editor = loadModule("app/moments/[id]/edit/shared-moment-editor.tsx", {
    "react/jsx-runtime": { ...jsxRuntime, jsx: capture(jsxRuntime.jsx), jsxs: capture(jsxRuntime.jsxs) },
    react: { useState: (value) => [value, () => {}], useActionState: () => [{}, () => {}, false] },
    "@/app/actions/moments": { saveSharedMoment: async () => ({}) },
  }).default;
  const moment = { id: "m", title: "", story: "", tags: "", updatedAt: "version" };
  Editor({ moment, language: "es" });
  const title = inputs.find((input) => input.name === "title");
  let message = null;
  const event = { currentTarget: { setCustomValidity: (value) => { message = value; } } };
  title.onInvalid(event);
  assert.equal(message, "Introduce un título.");
  title.onInput(event);
  assert.equal(message, "");
  inputs.length = 0;
  Editor({ moment, language: "en" });
  message = null;
  inputs.find((input) => input.name === "title").onInvalid(event);
  assert.equal(message, null);
});

test("Shared Moment editor is owner-only and prefills only the approved fields", async () => {
  let user = { id: "author", preferredLanguage: "en" };
  let isAuthor = true;
  const moment = { id: "moment", title: "Original title", story: "Original story", tags: "family",
    updatedAt: "2026-01-01T00:00:00Z", isAuthor };
  const Editor = loadModule("app/moments/[id]/edit/shared-moment-editor.tsx", {
    "react/jsx-runtime": jsxRuntime, react: React,
    "@/app/actions/moments": { saveSharedMoment: async () => ({}) },
  }).default;
  const editPageModule = loadModule("app/moments/[id]/edit/page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/request-language": { getRequestLanguage: async () => user.preferredLanguage },
    "@/lib/moment-access": { getAccessibleMoment: async () => ({ ...moment, isAuthor }) },
    "./shared-moment-editor": { default: Editor },
  });
  const page = editPageModule.default;
  const props = { params: Promise.resolve({ id: "moment" }) };
  const html = renderToStaticMarkup(await page(props));
  assert.match(html, /name="title"[^>]*value="Original title"/);
  assert.match(html, /name="story"[^>]*>Original story/);
  assert.match(html, /name="tags"[^>]*value="family"/);
  assert.match(html, /name="version"[^>]*value="2026-01-01T00:00:00Z"/);
  assert.doesNotMatch(html, /type="file"|name="audience"|name="recipient"/);
  assert.equal((await editPageModule.generateMetadata()).title, "Edit Shared Moment | Never Say Goodbye");
  user.preferredLanguage = "es";
  const spanish = renderToStaticMarkup(await page(props));
  assert.match(spanish, /Editar momento compartido/);
  assert.match(spanish, /Título[\s\S]*Original title/);
  assert.match(spanish, /Historia[\s\S]*Original story/);
  assert.match(spanish, /Etiquetas[\s\S]*family/);
  assert.match(spanish, /Guardar cambios/);
  const spanishMetadata = await editPageModule.generateMetadata();
  assert.equal(spanishMetadata.title, "Editar momento compartido | Never Say Goodbye");
  assert.equal(spanishMetadata.openGraph.description, spanishMetadata.description);
  assert.equal(spanishMetadata.twitter.title, spanishMetadata.title);
  isAuthor = false;
  await assert.rejects(page(props), /not found/);
  user = null;
  await assert.rejects(page(props), /not found/);
});

test("Future Moment editor is owner-only and linked from awaiting-claim records", async () => {
  let user = { id: "owner", preferredLanguage: "en" };
  let eligible = true;
  const moment = { id: "moment", title: "Original title", story: "Original story", tags: "family",
    updatedAt: "2026-01-01T00:00:00Z" };
  const Editor = loadModule("app/moments/[id]/edit/shared-moment-editor.tsx", {
    "react/jsx-runtime": jsxRuntime, react: React,
    "@/app/actions/moments": { saveSharedMoment: async () => ({}) },
  }).default;
  const futurePageModule = loadModule("app/future-moment-maker/[id]/edit/[momentId]/page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/request-language": { getRequestLanguage: async () => user.preferredLanguage },
    "@/lib/future-moment-edit": { getEditableFutureMoment: async (owner, id, future) =>
      eligible && owner === "owner" && id === "moment" && future === "future" ? moment : null },
    "@/app/actions/moments": { saveFutureMoment: async () => ({}) },
    "@/app/moments/[id]/edit/shared-moment-editor": { default: Editor },
  });
  const page = futurePageModule.default;
  const props = { params: Promise.resolve({ id: "future", momentId: "moment" }) };
  const html = renderToStaticMarkup(await page(props));
  assert.match(html, /name="title"[^>]*value="Original title"/);
  assert.match(html, /name="story"[^>]*>Original story/);
  assert.match(html, /name="tags"[^>]*value="family"/);
  assert.match(html, /name="version"[^>]*value="2026-01-01T00:00:00Z"/);
  assert.doesNotMatch(html, /type="file"|name="recipient"|name="audience"/);
  user.preferredLanguage = "es";
  const spanish = renderToStaticMarkup(await page(props));
  assert.match(spanish, /Editar momento futuro/);
  assert.match(spanish, /La edición termina cuando se reclame este Future Moment Maker/);
  assert.match(spanish, /Guardar cambios/);
  const spanishMetadata = await futurePageModule.generateMetadata();
  assert.equal(spanishMetadata.title, "Editar momento futuro | Never Say Goodbye");
  assert.equal(spanishMetadata.openGraph.description, spanishMetadata.description);
  assert.equal(spanishMetadata.twitter.title, spanishMetadata.title);
  eligible = false;
  await assert.rejects(page(props), /not found/);
  user = null;
  await assert.rejects(page(props), /not found/);

  let status = "awaiting-claim";
  let createdAt = "2026-01-01";
  let recordMoments = [{ ...moment, kind: "future-moment-maker", audience: "private", hasAccessCode: false }];
  const sql = (strings) => strings.join("").includes("SELECT f.name")
    ? Promise.resolve([{ name: "Future", relationship: "Child", status, createdAt, treeName: null }])
    : Promise.resolve(recordMoments);
  let recordLanguage = "en";
  const recordModule = loadModule("app/future-moment-maker/[id]/page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "@/lib/auth": { requireUser: async () => ({ id: "owner", preferredLanguage: recordLanguage }) },
    "@/lib/db": { getSql: () => sql },
    "@/lib/moment-card-style": loadModule("lib/moment-card-style.ts", {}),
    "@/lib/request-language": { getRequestLanguage: async () => recordLanguage },
  });
  const recordPage = recordModule.default;
  const record = () => recordPage({ params: Promise.resolve({ id: "future" }) });
  const awaiting = renderToStaticMarkup(await record());
  assert.match(awaiting, /href="\/future-moment-maker\/future\/edit\/moment"/);
  assert.match(awaiting, /Last updated:/);
  recordLanguage = "es";
  const spanishRecord = renderToStaticMarkup(await record());
  assert.match(spanishRecord, /href="\/future-moment-maker\/future\/edit\/moment"[^>]*>Editar momento<\/a>/);
  assert.match(spanishRecord, /Esperando ser reclamado/);
  assert.match(spanishRecord, /Última actualización:/);
  assert.match(spanishRecord, /Etiquetas: family/);
  const metadata = await recordModule.generateMetadata();
  assert.match(metadata.description, /Consulta un Future Moment Maker/);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.title, metadata.title);
  assert.doesNotMatch(JSON.stringify(metadata), /Original story|family/);
  status = "claimed";
  const claimed = renderToStaticMarkup(await record());
  assert.doesNotMatch(claimed, /Edit Moment|Editar momento/);
  assert.match(claimed, /Última actualización:/);
  assert.match(claimed, /Original story/);
  assert.match(claimed, /Etiquetas: family/);
  createdAt = "invalid";
  recordMoments = [];
  const empty = renderToStaticMarkup(await record());
  assert.match(empty, /No disponible/);
  assert.match(empty, /Aún no hay momentos de legado asociados/);
});

test("Future Moment edits preserve identity and reject unauthorized, claimed, archived, and stale saves", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  const oldEnforcement = process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED;
  try {
    delete process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED;
    for (const file of fs.readdirSync(path.join(root, "db", "migrations")).filter((name) => /^\d+_.+\.sql$/.test(name)).sort()) {
      await db.exec(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"));
    }
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', '2026-01-01', '2026-01-01'),
             ('viewer', 'viewer@example.test', 'hash', 'Viewer', 'Test', 'Viewer', 'full-name', 'free', '2026-01-01', '2026-01-01');
      INSERT INTO future_moment_makers (id, owner_user_id, name, relationship, created_at, updated_at)
      VALUES ('future', 'owner', 'Future', 'Child', '2026-01-01', '2026-01-01'),
             ('other-future', 'owner', 'Other', 'Child', '2026-01-01', '2026-01-01');
      INSERT INTO moments (id, user_id, future_moment_maker_id, kind, title, story, tags, details_json, audience, created_at, updated_at)
      VALUES ('future-moment', 'owner', 'future', 'future-moment-maker', 'Original', 'Original story', 'old',
        '{"photoData":"stored-photo","writtenMessage":"Keep me"}', 'private', '2026-01-01', '2026-01-01'),
        ('photo-only', 'owner', 'future', 'future-moment-maker', 'Photo', '', '',
          '{"photoData":"stored-photo"}', 'private', '2026-01-01', '2026-01-01'),
        ('capsule', 'owner', NULL, 'cannot-open-until', 'Capsule', 'Story', '', '{}', 'private', '2026-01-01', '2026-01-01');
      INSERT INTO moment_videos (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('video', 'owner', 'future-moment', 'moment-videos/original.mp4', 'original.mp4', 'video/mp4', 100, 'attached');
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('audio', 'owner', 'future-moment', 'moment-audio/original.mp3', 'original.mp3', 'audio/mpeg', 100, 'attached');
      INSERT INTO cannot_open_until_claims (id, moment_id, recipient_kind, recipient_id, token_hash, claimant_user_id, status, expires_at)
      VALUES ('claim', 'capsule', 'future', 'future', 'hash', 'viewer', 'approved', '2099-01-01');
      INSERT INTO notifications (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id, message, created_at, updated_at)
      VALUES ('activity', 'viewer', 'owner', 'shared_moment', 'moment', 'future-moment', '', '2026-01-01', '2026-01-01');
    `);
    const sql = (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return { then: (resolve, reject) => db.query(text, values).then((result) => resolve(result.rows), reject) };
    };
    sql.transaction = async (statements) => {
      await db.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement);
        await db.exec("COMMIT");
        return results;
      } catch (error) {
        await db.exec("ROLLBACK");
        throw error;
      }
    };
    const futureAccess = loadModule("lib/future-moment-edit.ts", { "server-only": {}, "@/lib/db": { getSql: () => sql } });
    const quota = loadModule("lib/membership-quota.ts", {
      "server-only": {}, "@/lib/membership-plans": { membershipPlans: [{
        id: "free", limits: { photos: 25, stories: 1, audioMoments: 5, cannotOpenUntil: 2, videos: { kind: "total", total: 5 } },
      }] },
    });
    let viewer = "owner";
    let afterRead = null;
    const actions = loadModule("app/actions/moments.ts", {
      "next/cache": { revalidatePath: () => {} },
      "@/lib/auth": { getCurrentUser: async () => viewer ? { id: viewer, preferredLanguage: "en" } : null },
      "@/lib/db": { getSql: () => sql }, "@/lib/moment-access": {},
      "@/lib/future-moment-edit": { getEditableFutureMoment: async (...args) => {
        const moment = await futureAccess.getEditableFutureMoment(...args);
        if (afterRead) await afterRead();
        return moment;
      } },
      "@/lib/membership-quota": quota,
    });
    const form = (version, title = "Revised", story = "Revised story") => {
      const data = new FormData();
      for (const [key, value] of Object.entries({ id: "future-moment", version, title, story, tags: "new" })) data.set(key, value);
      return data;
    };
    const before = (await db.query("SELECT * FROM moments WHERE id = 'future-moment'")).rows[0];
    const maker = (await db.query("SELECT * FROM future_moment_makers WHERE id = 'future'")).rows[0];
    const claim = (await db.query("SELECT * FROM cannot_open_until_claims WHERE id = 'claim'")).rows[0];
    const videos = (await db.query("SELECT * FROM moment_videos WHERE moment_id = 'future-moment'")).rows;
    const audio = (await db.query("SELECT * FROM moment_audio WHERE moment_id = 'future-moment'")).rows;
    const notifications = (await db.query("SELECT * FROM notifications WHERE related_entity_id = 'future-moment'")).rows;
    assert.equal(notifications.length, 1);
    assert.equal(await futureAccess.getEditableFutureMoment("owner", "future-moment", "other-future"), null);
    viewer = "viewer";
    assert.ok((await actions.saveFutureMoment({}, form(before.updated_at))).error);
    viewer = null;
    assert.ok((await actions.saveFutureMoment({}, form(before.updated_at))).error);
    viewer = "owner";
    assert.ok((await actions.saveFutureMoment({}, form(before.updated_at, " "))).error);
    const wrongKind = form("2026-01-01");
    wrongKind.set("id", "capsule");
    assert.ok((await actions.saveFutureMoment({}, wrongKind)).error);
    const submission = form(before.updated_at);
    for (const [key, value] of Object.entries({ future_moment_maker_id: "other-future", user_id: "viewer",
      details_json: "{}", audience: "public", created_at: "2026-02-01" })) submission.set(key, value);
    const result = await actions.saveFutureMoment({}, submission);
    assert.equal(result.success, "Changes saved.");
    assert.notEqual(result.version, before.updated_at);
    assert.deepEqual((await db.query("SELECT * FROM moments WHERE id = 'future-moment'")).rows[0],
      { ...before, title: "Revised", story: "Revised story", tags: "new", updated_at: result.version });
    assert.deepEqual((await db.query("SELECT * FROM future_moment_makers WHERE id = 'future'")).rows[0], maker);
    assert.deepEqual((await db.query("SELECT * FROM cannot_open_until_claims WHERE id = 'claim'")).rows[0], claim);
    assert.deepEqual((await db.query("SELECT * FROM moment_videos WHERE moment_id = 'future-moment'")).rows, videos);
    assert.deepEqual((await db.query("SELECT * FROM moment_audio WHERE moment_id = 'future-moment'")).rows, audio);
    assert.deepEqual((await db.query("SELECT * FROM notifications WHERE related_entity_id = 'future-moment'")).rows, notifications);
    assert.match((await actions.saveFutureMoment({}, form(before.updated_at))).error, /changed/);
    const concurrent = await Promise.all([
      actions.saveFutureMoment({}, form(result.version, "First")),
      actions.saveFutureMoment({}, form(result.version, "Second")),
    ]);
    assert.equal(concurrent.filter((item) => item.success).length, 1);
    assert.equal(concurrent.filter((item) => item.error).length, 1);
    const currentVersion = concurrent.find((item) => item.success).version;
    await db.exec("INSERT INTO beta_access_reviews (user_id, status) VALUES ('owner', 'not-grandfathered')");
    process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED = "true";
    const overQuota = form("2026-01-01");
    overQuota.set("id", "photo-only");
    assert.match((await actions.saveFutureMoment({}, overQuota)).error, /story limit/);
    assert.equal((await db.query("SELECT story FROM moments WHERE id = 'photo-only'")).rows[0].story, "");
    delete process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED;
    afterRead = async () => {
      await db.exec("UPDATE future_moment_makers SET status = 'claimed' WHERE id = 'future'");
      afterRead = null;
    };
    assert.ok((await actions.saveFutureMoment({}, form(currentVersion))).error);
    assert.equal((await db.query("SELECT updated_at FROM moments WHERE id = 'future-moment'")).rows[0].updated_at, currentVersion);
    await db.exec("UPDATE future_moment_makers SET status = 'awaiting-claim' WHERE id = 'future'");
    afterRead = async () => {
      await db.exec("UPDATE future_moment_makers SET archived_at = CURRENT_TIMESTAMP WHERE id = 'future'");
      afterRead = null;
    };
    assert.ok((await actions.saveFutureMoment({}, form(currentVersion))).error);
    await db.exec("UPDATE future_moment_makers SET archived_at = NULL WHERE id = 'future'");
    await db.exec("UPDATE future_moment_makers SET status = 'claimed' WHERE id = 'future'");
    assert.ok((await actions.saveFutureMoment({}, form(currentVersion))).error);
    await db.exec("UPDATE future_moment_makers SET status = 'awaiting-claim', archived_at = CURRENT_TIMESTAMP WHERE id = 'future'");
    assert.ok((await actions.saveFutureMoment({}, form(currentVersion))).error);
    await db.exec("UPDATE future_moment_makers SET archived_at = NULL WHERE id = 'future'; UPDATE moments SET archived_at = CURRENT_TIMESTAMP WHERE id = 'future-moment'");
    assert.ok((await actions.saveFutureMoment({}, form(currentVersion))).error);
  } finally {
    if (oldEnforcement === undefined) delete process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED;
    else process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED = oldEnforcement;
    await db.close();
  }
});

test("Shared Moment edits preserve content and activity and reject stale or unauthorized saves", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  const oldEnforcement = process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED;
  try {
    delete process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED;
    for (const file of fs.readdirSync(path.join(root, "db", "migrations")).filter((name) => /^\d+_.+\.sql$/.test(name)).sort()) {
      await db.exec(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"));
    }
    await db.exec(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
      VALUES ('owner', 'owner@example.test', 'hash', 'Owner', 'Test', 'Owner', 'full-name', 'free', '2026-01-01', '2026-01-01'),
             ('viewer', 'viewer@example.test', 'hash', 'Viewer', 'Test', 'Viewer', 'full-name', 'free', '2026-01-01', '2026-01-01');
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('connection', 'owner', 'viewer', 'Viewer', 'Friend', 'accepted', '2026-01-01', '2026-01-01');
      INSERT INTO moments (id, user_id, kind, title, story, tags, details_json, audience, created_at, updated_at)
      VALUES ('edit-me', 'owner', 'shared', 'Original', 'Original story', 'old',
        '{"photoData":"stored-photo","writtenMessage":"Keep me"}', 'connections', '2026-01-01', '2026-01-01'),
        ('text-only', 'owner', 'shared', 'Text', 'Only story', '', '{}', 'connections', '2026-01-01', '2026-01-01'),
        ('photo-only', 'owner', 'shared', 'Photo', '', '', '{"photoData":"stored-photo"}', 'connections', '2026-01-01', '2026-01-01'),
        ('personal', 'owner', 'personal', 'Personal', 'Private', '', '{}', 'private', '2026-01-01', '2026-01-01'),
        ('future', 'owner', 'future-moment-maker', 'Future', 'Private', '', '{}', 'private', '2026-01-01', '2026-01-01'),
        ('capsule', 'owner', 'cannot-open-until', 'Capsule', 'Private', '', '{}', 'private', '2026-01-01', '2026-01-01');
      INSERT INTO moment_videos (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('video', 'owner', 'edit-me', 'moment-videos/original.mp4', 'original.mp4', 'video/mp4', 100, 'attached');
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('audio', 'owner', 'edit-me', 'moment-audio/original.mp3', 'original.mp3', 'audio/mpeg', 100, 'attached');
    `);
    const sql = (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return { then: (resolve, reject) => db.query(text, values).then((result) => resolve(result.rows), reject) };
    };
    sql.transaction = async (statements) => {
      await db.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement);
        await db.exec("COMMIT");
        return results;
      } catch (error) {
        await db.exec("ROLLBACK");
        throw error;
      }
    };
    const access = loadModule("lib/moment-access.ts", { "server-only": {}, "@/lib/db": { getSql: () => sql } });
    const quota = loadModule("lib/membership-quota.ts", {
      "server-only": {}, "@/lib/membership-plans": { membershipPlans: [{
        id: "free", limits: { photos: 25, stories: 1, audioMoments: 5, cannotOpenUntil: 2, videos: { kind: "total", total: 5 } },
      }] },
    });
    let viewer = "owner";
    const revalidated = [];
    const actions = loadModule("app/actions/moments.ts", {
      "next/cache": { revalidatePath: (...args) => revalidated.push(args) },
      "@/lib/auth": { getCurrentUser: async () => viewer ? { id: viewer, preferredLanguage: "en" } : null },
      "@/lib/db": { getSql: () => sql }, "@/lib/moment-access": access,
      "@/lib/future-moment-edit": { getEditableFutureMoment: async () => null },
      "@/lib/membership-quota": quota,
    });
    const form = (id, version, title = "Revised", story = "Revised story", tags = "new") => {
      const data = new FormData();
      for (const [key, value] of Object.entries({ id, version, title, story, tags })) data.set(key, value);
      return data;
    };
    const before = (await db.query("SELECT * FROM moments WHERE id = 'edit-me'")).rows[0];
    const videos = (await db.query("SELECT * FROM moment_videos WHERE moment_id = 'edit-me'")).rows;
    const audio = (await db.query("SELECT * FROM moment_audio WHERE moment_id = 'edit-me'")).rows;
    const notifications = (await db.query("SELECT * FROM notifications WHERE related_entity_id = 'edit-me'")).rows;
    assert.equal(notifications.length, 1);
    viewer = "viewer";
    assert.ok((await actions.saveSharedMoment({}, form("edit-me", before.updated_at))).error);
    viewer = null;
    assert.ok((await actions.saveSharedMoment({}, form("edit-me", before.updated_at))).error);
    viewer = "owner";
    for (const id of ["personal", "future", "capsule"]) {
      assert.ok((await actions.saveSharedMoment({}, form(id, "2026-01-01"))).error);
    }
    assert.ok((await actions.saveSharedMoment({}, form("edit-me", before.updated_at, " ".repeat(1)))).error);
    assert.ok((await actions.saveSharedMoment({}, form("edit-me", before.updated_at, "x".repeat(201)))).error);
    assert.ok((await actions.saveSharedMoment({}, form("text-only", "2026-01-01", "Title", ""))).error);
    const submission = form("edit-me", before.updated_at);
    for (const [key, value] of Object.entries({ audience: "public", user_id: "viewer", details_json: "{}",
      archived_at: "2026-01-01", created_at: "2026-02-01" })) submission.set(key, value);
    const result = await actions.saveSharedMoment({}, submission);
    assert.equal(result.success, "Changes saved.");
    assert.ok(result.version);
    const after = (await db.query("SELECT * FROM moments WHERE id = 'edit-me'")).rows[0];
    assert.deepEqual(after, { ...before, title: "Revised", story: "Revised story", tags: "new", updated_at: result.version });
    assert.notEqual(after.updated_at, before.updated_at);
    assert.deepEqual((await db.query("SELECT * FROM moment_videos WHERE moment_id = 'edit-me'")).rows, videos);
    assert.deepEqual((await db.query("SELECT * FROM moment_audio WHERE moment_id = 'edit-me'")).rows, audio);
    assert.deepEqual((await db.query("SELECT * FROM notifications WHERE related_entity_id = 'edit-me'")).rows, notifications);
    assert.equal((await access.getAccessibleMoment("viewer", "edit-me")).story, "Revised story");
    assert.ok(revalidated.some(([path]) => path === "/moments/[id]"));
    assert.match((await actions.saveSharedMoment({}, form("edit-me", before.updated_at))).error, /changed/);
    assert.equal((await db.query("SELECT title FROM moments WHERE id = 'edit-me'")).rows[0].title, "Revised");
    const concurrent = await Promise.all([
      actions.saveSharedMoment({}, form("edit-me", result.version, "First")),
      actions.saveSharedMoment({}, form("edit-me", result.version, "Second")),
    ]);
    assert.equal(concurrent.filter((item) => item.success).length, 1);
    assert.equal(concurrent.filter((item) => item.error).length, 1);
    await db.exec("INSERT INTO beta_access_reviews (user_id, status) VALUES ('owner', 'not-grandfathered')");
    process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED = "true";
    assert.match((await actions.saveSharedMoment({}, form("photo-only", "2026-01-01"))).error, /story limit/);
    assert.equal((await db.query("SELECT story FROM moments WHERE id = 'photo-only'")).rows[0].story, "");
    delete process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED;
    await db.exec("UPDATE moments SET archived_at = CURRENT_TIMESTAMP WHERE id = 'edit-me'");
    assert.ok((await actions.saveSharedMoment({}, form("edit-me", concurrent.find((item) => item.success).version))).error);
  } finally {
    if (oldEnforcement === undefined) delete process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED;
    else process.env.MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED = oldEnforcement;
    await db.close();
  }
});

test("moment audiences are enforced against current relationships in PostgreSQL", {
  skip: process.env.LEGACY_TREE_TEST_PGLITE ? false : "Set LEGACY_TREE_TEST_PGLITE to an installed PGlite package path.",
}, async () => {
  const { PGlite } = createRequire(import.meta.url)(process.env.LEGACY_TREE_TEST_PGLITE);
  const db = new PGlite();
  try {
    const migrations = fs.readdirSync(path.join(root, "db", "migrations"))
      .filter((file) => /^\d+_.+\.sql$/.test(file)).sort();
    for (const file of migrations) {
      await db.exec(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"));
    }

    for (const id of ["author", "accepted", "reverse", "pending", "declined", "relative", "outsider"]) {
      await db.query(`INSERT INTO users (id, email, password_hash, first_name, last_name, display_name, display_style, membership, created_at, updated_at)
        VALUES ($1, $2, 'hash', $1, 'Person', $1, 'full-name', 'free', '2026-01-01', '2026-01-01')`, [id, `${id}@example.test`]);
    }
    await db.exec(`
      INSERT INTO connected_lives (id, owner_user_id, connected_user_id, display_name, relationship, status, created_at, updated_at)
      VALUES ('accepted', 'author', 'accepted', 'Accepted', 'Friend', 'accepted', '2026-01-01', '2026-01-01'),
             ('reverse', 'reverse', 'author', 'Author', 'Friend', 'accepted', '2026-01-01', '2026-01-01'),
             ('pending', 'author', 'pending', 'Pending', 'Friend', 'pending', '2026-01-01', '2026-01-01'),
             ('declined', 'author', 'declined', 'Declined', 'Friend', 'declined', '2026-01-01', '2026-01-01');
      INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
      VALUES ('shared-tree', 'author', 'Shared', '2026-01-01', '2026-01-01'),
             ('other-tree', 'outsider', 'Other', '2026-01-01', '2026-01-01');
      INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
      VALUES ('shared-tree', 'author', 'owner', '2026-01-01'),
             ('shared-tree', 'relative', 'member', '2026-01-01'),
             ('other-tree', 'outsider', 'owner', '2026-01-01');
      INSERT INTO moments (id, user_id, kind, title, story, details_json, audience, access_code_hash, created_at, updated_at)
      VALUES ('connections', 'author', 'shared', 'Connection title', 'Connection story', '{"writtenMessage":"Connection message"}', 'connections', NULL, '2026-01-01', '2026-01-01'),
             ('family', 'author', 'shared', 'Family title', 'Family story', '{}', 'family', NULL, '2026-01-01', '2026-01-01'),
             ('protected', 'author', 'personal', 'Protected', 'Secret', '{}', 'private', 'hash', '2026-01-01', '2026-01-01'),
             ('scheduled', 'author', 'cannot-open-until', 'Scheduled', 'Secret', '{}', 'private', NULL, '2026-01-01', '2026-01-01'),
             ('future', 'author', 'future-moment-maker', 'Future', 'Secret', '{}', 'private', NULL, '2026-01-01', '2026-01-01'),
             ('private', 'author', 'shared', 'Private', 'Secret', '{}', 'private', NULL, '2026-01-01', '2026-01-01'),
             ('public', 'author', 'shared', 'Public', 'Public story', '{}', 'public', NULL, '2026-01-01', '2026-01-01'),
             ('unexpected-code', 'author', 'shared', 'Protected', 'Secret', '{}', 'connections', 'hash', '2026-01-01', '2026-01-01');
      INSERT INTO moment_videos (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('public-video', 'author', 'public', 'moment-videos/public.mp4', 'public.mp4', 'video/mp4', 100, 'attached');
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('connection-audio', 'author', 'connections', 'moment-audio/connection.mp3', 'connection.mp3', 'audio/mpeg', 100, 'attached');
    `);
    const sql = async (strings, ...values) => {
      const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
      return (await db.query(text, values)).rows;
    };
    sql.transaction = async (statements) => Promise.all(statements);
    const access = loadModule("lib/moment-access.ts", {
      "server-only": {},
      "@/lib/db": { getSql: () => sql },
    });

    for (const viewer of ["author", "accepted", "reverse"]) {
      assert.equal((await access.getAccessibleMoment(viewer, "connections"))?.story, "Connection story", viewer);
    }
    assert.equal((await access.getAccessibleMoment("accepted", "connections"))?.writtenMessage, "Connection message");
    assert.equal(await access.getAccessibleMoment(null, "connections"), null);
    assert.equal(await access.getAccessibleMoment(null, "family"), null);
    for (const viewer of ["pending", "declined", "relative", "outsider"]) {
      assert.equal(await access.getAccessibleMoment(viewer, "connections"), null, viewer);
    }
    for (const viewer of ["author", "relative"]) {
      assert.equal((await access.getAccessibleMoment(viewer, "family"))?.story, "Family story", viewer);
    }
    for (const viewer of ["accepted", "pending", "outsider"]) {
      assert.equal(await access.getAccessibleMoment(viewer, "family"), null, viewer);
    }
    for (const id of ["protected", "scheduled", "future", "unexpected-code", "missing"]) {
      assert.equal(await access.getAccessibleMoment("author", id), null, id);
      assert.equal(await access.getAccessibleMoment("accepted", id), null, id);
    }
    assert.equal((await access.getAccessibleMoment("author", "private"))?.story, "Secret");
    assert.equal(await access.getAccessibleMoment("accepted", "private"), null);
    assert.equal((await access.getAccessibleMoment(null, "public"))?.story, "Public story");
    assert.equal((await access.getAccessibleMoment(null, "public"))?.hasVideo, true);
    assert.equal((await access.getAccessibleMoment("author", "public"))?.isAuthor, true);
    assert.deepEqual(Array.from(await access.getAccessibleMoments("relative"), (moment) => moment.id), ["family"]);
    const authorMoments = await access.getAccessibleMoments("author");
    assert.deepEqual(Array.from(authorMoments, (moment) => moment.id).sort(), ["connections", "family", "private", "public"]);
    assert.deepEqual(Array.from(authorMoments, (moment) => `${moment.id}:${moment.audience}`).sort(),
      ["connections:connections", "family:family", "private:private", "public:public"]);
    assert.deepEqual(Array.from(await access.getAccessibleMoments("outsider"), (moment) => moment.id), []);
    assert.deepEqual(Array.from(await access.getRecentOwnMoments("author"), (moment) => moment.id).sort(), ["connections", "family", "private", "public"]);
    assert.deepEqual(Array.from(await access.getRecentOwnMoments("relative"), (moment) => moment.id), []);
    assert.deepEqual(Array.from(await access.getOwnMoments("author"), (moment) => moment.id).sort(), ["connections", "family", "private", "public"]);
    assert.deepEqual(Array.from(await access.getOwnMoments("relative"), (moment) => moment.id), []);
    assert.deepEqual(Array.from(await access.searchAccessibleMoments("accepted", "connection message"), (moment) => moment.id), ["connections"]);
    assert.deepEqual(Array.from(await access.searchAccessibleMoments("pending", "connection message"), (moment) => moment.id), []);
    assert.deepEqual(Array.from(await access.searchAccessibleMoments("relative", "family story"), (moment) => moment.id), ["family"]);
    assert.deepEqual(Array.from(await access.searchAccessibleMoments("outsider", "family story"), (moment) => moment.id), []);
    assert.deepEqual(Array.from(await access.searchAccessibleMoments("outsider", "public story"), (moment) => moment.id), ["public"]);
    assert.deepEqual(Array.from(await access.searchAccessibleMoments("outsider", "secret"), (moment) => moment.id), []);
    assert.deepEqual(Array.from(await access.searchAccessibleMoments("author", "secret"), (moment) => moment.id), ["private"]);
    const legacySearch = loadModule("lib/legacy-search.ts", {
      "server-only": {},
      "@/lib/db": { getSql: () => sql },
    });
    await db.exec(`
      INSERT INTO future_moment_makers (id, owner_user_id, name, relationship, created_at, updated_at)
      VALUES ('author-future', 'author', 'Shared Future', 'Family', '2026-01-01', '2026-01-01'),
             ('outsider-future', 'outsider', 'Shared Future', 'Family', '2026-01-01', '2026-01-01');
      INSERT INTO drafts (id, user_id, kind, title, payload_json, created_at, updated_at)
      VALUES ('author-draft', 'author', 'shared', 'Shared Draft', '{}', '2026-01-01', '2026-01-01'),
             ('outsider-draft', 'outsider', 'shared', 'Shared Draft', '{}', '2026-01-01', '2026-01-01');
    `);
    const ownerSearch = await legacySearch.searchOwnedLegacy("author", "shared");
    assert.deepEqual(Array.from(ownerSearch.trees, (row) => row.id), ["shared-tree"]);
    assert.deepEqual(Array.from(ownerSearch.futureMakers, (row) => row.id), ["author-future"]);
    assert.deepEqual(Array.from(ownerSearch.drafts, (row) => row.id), ["author-draft"]);
    const outsiderSearch = await legacySearch.searchOwnedLegacy("outsider", "shared");
    assert.deepEqual(Array.from(outsiderSearch.trees), []);
    assert.deepEqual(Array.from(outsiderSearch.futureMakers, (row) => row.id), ["outsider-future"]);
    assert.deepEqual(Array.from(outsiderSearch.drafts, (row) => row.id), ["outsider-draft"]);
    assert.deepEqual(Array.from((await legacySearch.searchOwnedLegacy("relative", "shared")).trees, (row) => row.id), ["shared-tree"]);
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'shared-tree' AND user_id = 'relative'");
    assert.deepEqual(Array.from((await legacySearch.searchOwnedLegacy("relative", "shared")).trees), []);
    assert.deepEqual(Array.from(await access.searchAccessibleMoments("relative", "family story")), []);
    await db.exec("INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('shared-tree', 'relative', 'member', '2026-01-01')");
    await db.exec("DELETE FROM drafts WHERE id IN ('author-draft', 'outsider-draft'); DELETE FROM future_moment_makers WHERE id IN ('author-future', 'outsider-future');");
    for (const viewer of [null, "author", "relative", "outsider"]) {
      const profileMoments = await access.getPublicProfileSharedMoments(viewer, "author");
      assert.deepEqual(Array.from(profileMoments, (moment) => moment.id), ["public"]);
      assert.equal(profileMoments[0].hasVideo, true);
      assert.equal(profileMoments[0].isAuthor, viewer === "author");
      assert.equal(profileMoments[0].photoData, null);
    }
    assert.deepEqual(Array.from(await access.getPublicProfileSharedMoments(null, "outsider")), []);

    await db.exec(`UPDATE moments SET details_json = '{"photoData":"data:image/jpeg;base64,abc"}' WHERE id = 'family'`);
    const activityFor = async (viewer) => Array.from(await access.getRecentFamilyActivity(viewer), (moment) => moment.id);
    assert.deepEqual(await activityFor("accepted"), ["connections", "public"]);
    assert.deepEqual(await activityFor("reverse"), ["connections", "public"]);
    assert.deepEqual(await activityFor("relative"), ["family", "public"]);
    for (const viewer of ["author", "pending", "declined", "outsider"]) {
      assert.deepEqual(await activityFor(viewer), [], viewer);
    }
    const familyFeed = await access.getRecentFamilyActivity("relative");
    assert.equal(familyFeed[0].hasPhoto, true);
    assert.equal(familyFeed[0].photoData, null);
    assert.equal(familyFeed[1].hasVideo, true);
    assert.equal((await access.getRecentFamilyActivity("accepted"))[0].hasMessage, true);
    const scrapbook = loadModule("lib/moments-for-us.ts", {
      "server-only": {}, "@/lib/db": { getSql: () => sql },
    });
    const feedPage = loadModule("app/moments-for-us/page.tsx", {
      "react/jsx-runtime": jsxRuntime,
      "next/navigation": { notFound() { throw new Error("not found"); } },
      "@/lib/auth": { requireUser: async () => ({ id: feedViewer, preferredLanguage: "en" }) },
      "@/lib/moment-access": access,
      "@/lib/moments-for-us": scrapbook,
      "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => true },
      "@/lib/request-language": { getRequestLanguage: async () => "en" },
      "./scrapbook": { default: () => null },
    });
    let feedViewer;
    const discoveryFor = async (viewer) => {
      feedViewer = viewer;
      return Array.from((await feedPage.default()).props.moments, (moment) => moment.id).sort();
    };
    const sharedPage = loadModule("app/moments/page.tsx", {
      "react/jsx-runtime": jsxRuntime,
      "next/link": { default: ({ children }) => React.createElement("span", null, children) },
      "@/lib/auth": { requireUser: async () => ({ id: feedViewer, preferredLanguage: "en" }) },
      "@/lib/moment-access": access,
      "@/lib/moments-for-us": scrapbook,
      "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
      "./moment-card": { default: ({ moment }) => React.createElement("li", { "data-moment": moment.id }) },
      "./muted-people": { default: () => null },
    });
    const sharedFor = async (viewer) => {
      feedViewer = viewer;
      const html = renderToStaticMarkup(await sharedPage.default());
      return Array.from(html.matchAll(/data-moment="([^"]+)"/g), (match) => match[1]).sort();
    };
    assert.deepEqual(await discoveryFor("accepted"), ["connections", "public"]);
    assert.deepEqual(await sharedFor("accepted"), ["connections"]);
    assert.equal((await access.getMomentsForUs("accepted", "connections"))[0].audioRevision, "connection-audio");
    await db.exec(`
      UPDATE moment_audio SET state = 'deleting', moment_id = NULL WHERE id = 'connection-audio';
      INSERT INTO moment_audio (id, user_id, moment_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('replacement-audio', 'author', 'connections', 'moment-audio/replacement.mp3', 'replacement.mp3', 'audio/mpeg', 100, 'attached');
    `);
    assert.equal((await access.getMomentsForUs("accepted", "connections"))[0].audioRevision, "replacement-audio");
    assert.deepEqual(await discoveryFor("relative"), ["family", "public"]);
    assert.deepEqual(await discoveryFor("outsider"), []);
    assert.deepEqual(await discoveryFor("author"), ["connections", "family", "public"]);
    await db.exec("INSERT INTO moments_for_us_mutes (viewer_user_id, author_user_id, expires_at) VALUES ('accepted', 'author', NULL)");
    assert.deepEqual(await discoveryFor("accepted"), []);
    assert.deepEqual(await sharedFor("accepted"), []);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM moments_for_us_mutes WHERE viewer_user_id = 'accepted' AND author_user_id = 'author'")).rows[0].count, 1);
    assert.deepEqual(await discoveryFor("relative"), ["family", "public"]);
    assert.deepEqual(await sharedFor("relative"), ["family"]);
    assert.deepEqual(await activityFor("accepted"), ["connections", "public"]);
    await db.exec("UPDATE connected_lives SET status = 'declined' WHERE id = 'accepted'");
    assert.deepEqual(await discoveryFor("accepted"), []);
    await db.exec("UPDATE connected_lives SET status = 'accepted' WHERE id = 'accepted'");
    await db.exec("UPDATE moments_for_us_mutes SET expires_at = CURRENT_TIMESTAMP - INTERVAL '1 second' WHERE viewer_user_id = 'accepted'");
    assert.deepEqual(await discoveryFor("accepted"), ["connections", "public"]);
    assert.deepEqual(await sharedFor("accepted"), ["connections"]);
    await db.exec("DELETE FROM moments_for_us_mutes WHERE viewer_user_id = 'accepted'");
    let actingUser = { id: "accepted", preferredLanguage: "en" };
    const muteRevalidations = [];
    let momentsForUsEnabled = true;
    const muteActions = loadModule("app/actions/moments-for-us.ts", {
      "next/cache": { revalidatePath: (path) => muteRevalidations.push(path) },
      "@/lib/auth": { getCurrentUser: async () => actingUser },
      "@/lib/db": { getSql: () => sql },
      "@/lib/moment-access": access,
      "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => momentsForUsEnabled },
      "@/lib/moments-for-us": loadModule("lib/moments-for-us.ts", {
        "server-only": {}, "@/lib/db": { getSql: () => sql },
      }),
    });
    assert.ok((await muteActions.muteMomentAuthor("connections", "invalid")).error);
    assert.ok((await muteActions.muteMomentAuthor("private", "day")).error);
    assert.equal((await muteActions.muteMomentAuthor("connections", "week")).success, true);
    assert.equal((await muteActions.muteMomentAuthor("connections", "day")).success, true);
    assert.deepEqual(await discoveryFor("accepted"), []);
    assert.deepEqual(await sharedFor("accepted"), []);
    assert.deepEqual(muteRevalidations.slice(-2), ["/moments-for-us", "/moments"]);
    assert.deepEqual(await activityFor("accepted"), ["connections", "public"]);
    assert.equal((await db.query("SELECT status FROM connected_lives WHERE id = 'accepted'")).rows[0].status, "accepted");
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM legacy_tree_members WHERE tree_id = 'shared-tree'")).rows[0].count, 2);
    assert.equal((await db.query("SELECT user_id FROM moments WHERE id = 'private'")).rows[0].user_id, "author");
    actingUser = { id: "relative", preferredLanguage: "en" };
    assert.ok((await muteActions.unmuteMomentAuthor("author")).error);
    assert.deepEqual(await discoveryFor("accepted"), []);
    actingUser = { id: "accepted", preferredLanguage: "en" };
    assert.equal((await muteActions.unmuteMomentAuthor("author")).success, true);
    assert.deepEqual(await discoveryFor("accepted"), ["connections", "public"]);
    assert.deepEqual(await sharedFor("accepted"), ["connections"]);
    assert.deepEqual(muteRevalidations.slice(-2), ["/moments-for-us", "/moments"]);
    for (const [duration, seconds] of [["day", 86400], ["week", 604800], ["month", "month"], ["indefinite", null]]) {
      assert.equal((await muteActions.muteMomentAuthor("connections", duration)).success, true);
      const [mute] = (await db.query(`SELECT expires_at,
        EXTRACT(EPOCH FROM (expires_at - CURRENT_TIMESTAMP)) AS remaining
        FROM moments_for_us_mutes WHERE viewer_user_id = 'accepted' AND author_user_id = 'author'`)).rows;
      if (seconds === null) {
        assert.equal(mute.expires_at, null);
      } else if (seconds === "month") {
        const [difference] = (await db.query(`SELECT ABS(EXTRACT(EPOCH FROM
          (expires_at - (CURRENT_TIMESTAMP + INTERVAL '1 month')))) AS seconds
          FROM moments_for_us_mutes WHERE viewer_user_id = 'accepted' AND author_user_id = 'author'`)).rows;
        assert.ok(Number(difference.seconds) < 10, duration);
      } else {
        assert.ok(Number(mute.remaining) > seconds - 10 && Number(mute.remaining) <= seconds + 10, duration);
      }
      assert.deepEqual(await discoveryFor("accepted"), []);
      assert.deepEqual(await sharedFor("accepted"), []);
      assert.deepEqual(await discoveryFor("relative"), ["family", "public"]);
      assert.deepEqual(await activityFor("accepted"), ["connections", "public"]);
      assert.equal((await muteActions.unmuteMomentAuthor("author")).success, true);
      assert.deepEqual(await discoveryFor("accepted"), ["connections", "public"]);
      assert.deepEqual(await sharedFor("accepted"), ["connections"]);
    }
    momentsForUsEnabled = false;
    assert.ok((await muteActions.muteMomentAuthor("connections", "day", "honored-life")).error);
    assert.equal((await muteActions.muteMomentAuthor("connections", "day")).success, true);
    assert.deepEqual(await sharedFor("accepted"), []);
    assert.equal((await muteActions.unmuteMomentAuthor("author")).success, true);
    momentsForUsEnabled = true;
    actingUser = { id: "author", preferredLanguage: "en" };
    assert.ok((await muteActions.muteMomentAuthor("connections", "day")).error);
    actingUser = null;
    assert.ok((await muteActions.muteMomentAuthor("connections", "day")).error);
    await db.query("UPDATE moments SET created_at = $1 WHERE id = 'connections'",
      [new Date(Date.now() - 5 * 60000).toISOString()]);
    assert.equal((await access.getRecentFamilyActivity("accepted"))[0].relativeTime, "5 minutes ago");
    await db.exec("UPDATE moments SET created_at = '2026-01-01' WHERE id = 'connections'");
    await db.exec("UPDATE connected_lives SET status = 'declined' WHERE id = 'accepted'");
    assert.deepEqual(await activityFor("accepted"), []);
    assert.deepEqual(await discoveryFor("accepted"), []);
    await db.exec("UPDATE connected_lives SET status = 'accepted' WHERE id = 'accepted'");
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'shared-tree' AND user_id = 'relative'");
    assert.deepEqual(await activityFor("relative"), []);
    await db.exec("INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('shared-tree', 'relative', 'member', '2026-01-01')");
    for (let i = 1; i <= 12; i++) {
      await db.query(`INSERT INTO moments (id, user_id, kind, title, story, details_json, audience, created_at, updated_at)
        VALUES ($1, 'author', 'shared', 'Recent', 'Story', '{}', 'connections', $2, $2)`,
      [`recent-${i}`, `2026-03-${String(i).padStart(2, "0")}`]);
    }
    const recent = await activityFor("accepted");
    assert.equal(recent.length, 5);
    assert.equal((await discoveryFor("accepted")).length, 14);
    assert.equal((await access.getRecentOwnMoments("author")).length, 5);
    assert.equal((await access.getOwnMoments("author")).length, 16);
    assert.equal(recent[0], "recent-12");
    assert.equal(recent[4], "recent-8");
    await db.exec("DELETE FROM moments WHERE id LIKE 'recent-%'");

    await db.exec("UPDATE users SET public_shared_moments = FALSE WHERE id = 'author'");
    assert.equal(await access.getAccessibleMoment(null, "public"), null);
    assert.deepEqual(Array.from(await access.searchAccessibleMoments("outsider", "public story")), []);
    assert.equal((await access.getAccessibleMoment("author", "public"))?.story, "Public story");
    assert.equal((await access.getPublicProfileSharedMoments("author", "author")).length, 0);
    assert.equal((await access.getPublicProfileSharedMoments(null, "author")).length, 0);
    assert.deepEqual(await activityFor("accepted"), ["connections"]);
    await db.exec("UPDATE users SET public_shared_moments = TRUE, discoverability = 'private' WHERE id = 'author'");
    assert.equal(await access.getAccessibleMoment(null, "public"), null);
    assert.deepEqual(Array.from(await access.searchAccessibleMoments("outsider", "public story")), []);
    assert.equal((await access.getAccessibleMoment("author", "public"))?.story, "Public story");
    assert.equal((await access.getPublicProfileSharedMoments("author", "author")).length, 0);
    assert.equal((await access.getPublicProfileSharedMoments(null, "author")).length, 0);
    assert.deepEqual(await activityFor("relative"), ["family"]);

    const { initialMomentDraft } = loadModule("lib/moment-types.ts", {});
    const { validatePhoto } = loadModule("lib/profile-photo.ts", { "server-only": {} });
    const editor = loadModule("lib/moment-actions.ts", {
      "node:crypto": { randomUUID },
      "@/lib/auth": { getCurrentUser: async () => ({ id: "author" }) },
      "@/lib/db": { getSql: () => sql },
      "@/lib/password": { hashSecret: async () => "hash" },
      "@/lib/profile-photo": { validatePhoto },
      "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
      "@/lib/personal-moments-enabled": { personalMomentSendingEnabled: () => false },
      "@/lib/time-capsule-schedule": loadModule("lib/time-capsule-schedule.ts", {}),
    });
    const photoData = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
    const photoDraft = {
      ...initialMomentDraft, title: "Photo memory", content: ["photo"],
      attachmentNames: { photo: "family.png" }, photoData, audience: "family", dateTaken: "2020-02-29",
    };
    assert.match((await editor.publishMoment("shared", "", { ...photoDraft, photoData: "" })).error, /Choose a photo/);
    assert.ok((await editor.saveMomentDraft("shared", "", { ...photoDraft, photoData: "invalid" })).error);
    assert.ok((await editor.publishMoment("shared", "", { ...photoDraft, photoData: "invalid" })).error);
    assert.match((await editor.saveMomentDraft("shared", "", { ...photoDraft, dateTaken: "2021-02-29" })).error, /valid date/);
    assert.match((await editor.publishMoment("shared", "", { ...photoDraft, dateTaken: "2021-02-29" })).error, /valid date/);
    const saved = await editor.saveMomentDraft("shared", "", photoDraft);
    assert.ok(saved.draftId);
    assert.equal((await editor.loadMomentDraft("shared")).draft.photoData, photoData);
    const [savedRow] = (await db.query("SELECT payload_json FROM drafts WHERE id = $1", [saved.draftId])).rows;
    const photoUploadedAt = JSON.parse(savedRow.payload_json).photoUploadedAt;
    assert.ok(Number.isFinite(Date.parse(photoUploadedAt)));
    assert.equal((await editor.publishMoment("shared", saved.draftId, photoDraft)).success, true);
    const [published] = (await db.query("SELECT id, details_json FROM moments WHERE title = 'Photo memory'")).rows;
    assert.equal(JSON.parse(published.details_json).photoData, photoData);
    assert.equal(JSON.parse(published.details_json).photoUploadedAt, photoUploadedAt);
    assert.equal(JSON.parse(published.details_json).dateTaken, "2020-02-29");
    assert.equal((await editor.loadMomentDraft("shared")).draft, null);
    assert.equal((await access.getAccessibleMoment("author", published.id)).photoData, photoData);
    assert.equal((await access.getAccessibleMoment("relative", published.id)).photoData, photoData);
    assert.equal(await access.getAccessibleMoment("accepted", published.id), null);
    assert.equal(await access.getAccessibleMoment(null, published.id), null);
    assert.equal((await access.getAccessibleMoments("relative")).find((moment) => moment.id === published.id).photoData, null);
    let photoViewer = { id: "relative" };
    const photoRoute = loadModule("app/api/moments/[id]/photo/route.ts", {
      "@/lib/auth": { getCurrentUser: async () => photoViewer },
      "@/lib/moment-access": access,
      "@/lib/cannot-open-until": { getAccessibleTimeCapsule: async () => null },
      "@/lib/personal-moments": { getAccessiblePersonalMoment: async () => null },
      "@/lib/profile-photo": { validatePhoto },
    });
    const getPhoto = () => photoRoute.GET(new Request("https://example.test/photo"), { params: Promise.resolve({ id: published.id }) });
    assert.equal((await getPhoto()).status, 200);
    photoViewer = { id: "accepted" };
    assert.equal((await getPhoto()).status, 404);
    photoViewer = { id: "relative" };
    await db.exec("DELETE FROM legacy_tree_members WHERE tree_id = 'shared-tree' AND user_id = 'relative'");
    assert.equal((await getPhoto()).status, 404);
    await db.exec("INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at) VALUES ('shared-tree', 'relative', 'member', '2026-01-01')");
    assert.equal((await getPhoto()).status, 200);

    const withoutPhoto = { ...photoDraft, title: "No photo", story: "Story", content: ["written"] };
    const savedWithoutPhoto = await editor.saveMomentDraft("shared", "", withoutPhoto);
    assert.equal((await editor.loadMomentDraft("shared")).draft.photoData, "");
    assert.equal((await editor.publishMoment("shared", savedWithoutPhoto.draftId, withoutPhoto)).success, true);
    const [withoutPhotoRow] = (await db.query("SELECT details_json FROM moments WHERE title = 'No photo'")).rows;
    assert.equal(JSON.parse(withoutPhotoRow.details_json).photoData, null);
    assert.equal(JSON.parse(withoutPhotoRow.details_json).attachmentNames.photo, undefined);
    const { photoData: ignored, videoUploadId: ignoredVideo, audioUploadId: ignoredAudio, ...legacyDraft } = photoDraft;
    assert.ok(ignored);
    assert.equal(ignoredVideo, "");
    assert.equal(ignoredAudio, "");
    await db.query(`INSERT INTO drafts (id, user_id, kind, title, payload_json, created_at, updated_at)
      VALUES ('old-draft', 'author', 'shared', 'Old', $1, '2026-01-01', '2026-01-01')`, [JSON.stringify(legacyDraft)]);
    const restored = await editor.loadMomentDraft("shared");
    assert.equal(restored.draft.photoData, "");
    assert.equal(restored.draft.videoUploadId, "");
    assert.equal(restored.draft.audioUploadId, "");
    assert.equal(restored.draft.attachmentNames.photo, "family.png");
    assert.match((await editor.publishMoment("shared", restored.draftId, restored.draft)).error, /Choose a photo/);
    await db.query(`INSERT INTO drafts (id, user_id, kind, title, payload_json, created_at, updated_at)
      VALUES ('old-audio-draft', 'author', 'shared', 'Old audio', $1, '9999-01-01', '9999-01-01')`,
    [JSON.stringify({ ...legacyDraft, content: ["voice"], photoData: "", videoUploadId: "", attachmentNames: { voice: "old.mp3" } })]);
    const restoredAudio = await editor.loadMomentDraft("shared");
    assert.equal(restoredAudio.draft.attachmentNames.voice, "old.mp3");
    assert.equal(restoredAudio.draft.audioUploadId, "");
    assert.match((await editor.publishMoment("shared", restoredAudio.draftId, restoredAudio.draft)).error, /Upload audio/);
    await db.exec("DELETE FROM drafts WHERE id = 'old-audio-draft'");

    await db.exec(`
      INSERT INTO moment_videos (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('video-own', 'author', 'moment-videos/own.mp4', 'own.mp4', 'video/mp4', 100, 'ready'),
             ('video-other', 'outsider', 'moment-videos/other.mp4', 'other.mp4', 'video/mp4', 100, 'ready');
    `);
    const videoDraft = {
      ...initialMomentDraft, title: "Video memory", content: ["video"],
      attachmentNames: { video: "own.mp4" }, videoUploadId: "video-own", audience: "family",
    };
    assert.match((await editor.publishMoment("shared", "", { ...videoDraft, videoUploadId: "" })).error, /Upload a video/);
    assert.match((await editor.publishMoment("shared", "", { ...videoDraft, videoUploadId: "video-other" })).error, /no longer available/);
    assert.match((await editor.saveMomentDraft("shared", "", { ...videoDraft, videoUploadId: "video-other" })).error, /no longer available/);
    const savedVideo = await editor.saveMomentDraft("shared", "", videoDraft);
    assert.equal((await editor.loadMomentDraft("shared")).draft.videoUploadId, "video-own");
    assert.equal((await editor.publishMoment("shared", savedVideo.draftId, videoDraft)).success, true);
    const [videoMoment] = (await db.query("SELECT id FROM moments WHERE title = 'Video memory'")).rows;
    assert.equal((await access.getAccessibleMoment("relative", videoMoment.id)).hasVideo, true);
    assert.equal(await access.getAccessibleMoment("outsider", videoMoment.id), null);
    assert.match((await editor.publishMoment("shared", "", videoDraft)).error, /no longer available/);
    assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM moments WHERE title = 'Video memory'")).rows[0].n, 1);
    await db.exec(`INSERT INTO moment_videos (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('video-race', 'author', 'moment-videos/race.mp4', 'race.mp4', 'video/mp4', 100, 'ready')`);
    const raceDraft = { ...videoDraft, title: "Concurrent video", videoUploadId: "video-race" };
    const raceResults = await Promise.all([
      editor.publishMoment("shared", "", raceDraft),
      editor.publishMoment("shared", "", raceDraft),
    ]);
    assert.equal(raceResults.filter((result) => result.success).length, 1);
    assert.equal(raceResults.filter((result) => result.error).length, 1);

    await db.exec(`
      INSERT INTO moment_audio (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('audio-own', 'author', 'moment-audio/own.mp3', 'own.mp3', 'audio/mpeg', 100, 'ready'),
             ('audio-mixed', 'author', 'moment-audio/mixed.wav', 'mixed.wav', 'audio/wav', 100, 'ready'),
             ('audio-race', 'author', 'moment-audio/race.mp3', 'race.mp3', 'audio/mpeg', 100, 'ready'),
             ('audio-other', 'outsider', 'moment-audio/other.m4a', 'other.m4a', 'audio/mp4', 100, 'ready');
      INSERT INTO moment_videos (id, user_id, pathname, filename, content_type, size_bytes, state)
      VALUES ('video-mixed', 'author', 'moment-videos/mixed.mp4', 'mixed.mp4', 'video/mp4', 100, 'ready');
    `);
    const audioDraft = {
      ...initialMomentDraft, title: "Audio memory", content: ["voice"],
      attachmentNames: { voice: "own.mp3" }, audioUploadId: "audio-own", audience: "family",
    };
    assert.match((await editor.publishMoment("shared", "", { ...audioDraft, audioUploadId: "" })).error, /Upload audio/);
    assert.match((await editor.saveMomentDraft("shared", "", { ...audioDraft, audioUploadId: "audio-other" })).error, /no longer available/);
    const savedAudio = await editor.saveMomentDraft("shared", "", audioDraft);
    assert.equal((await editor.loadMomentDraft("shared")).draft.audioUploadId, "audio-own");
    assert.equal((await editor.publishMoment("shared", savedAudio.draftId, audioDraft)).success, true);
    const [audioMoment] = (await db.query("SELECT id FROM moments WHERE title = 'Audio memory'")).rows;
    assert.equal((await access.getAccessibleMoment("relative", audioMoment.id)).hasAudio, true);
    assert.equal(await access.getAccessibleMoment("outsider", audioMoment.id), null);
    assert.match((await editor.publishMoment("shared", "", audioDraft)).error, /no longer available/);
    const audioRaceDraft = { ...audioDraft, title: "Concurrent audio", audioUploadId: "audio-race" };
    const audioRaceResults = await Promise.all([
      editor.publishMoment("shared", "", audioRaceDraft),
      editor.publishMoment("shared", "", audioRaceDraft),
    ]);
    assert.equal(audioRaceResults.filter((result) => result.success).length, 1);
    assert.equal(audioRaceResults.filter((result) => result.error).length, 1);

    const mixedDraft = {
      ...audioDraft, title: "Mixed memory", story: "A story", content: ["voice", "video", "photo"],
      photoData, attachmentNames: { voice: "mixed.wav", video: "mixed.mp4", photo: "family.png" },
      audioUploadId: "audio-mixed", videoUploadId: "video-mixed",
    };
    assert.match((await editor.publishMoment("shared", "", { ...mixedDraft, audioUploadId: "audio-other" })).error, /no longer available/);
    assert.equal((await db.query("SELECT state FROM moment_videos WHERE id = 'video-mixed'")).rows[0].state, "ready");
    assert.match((await editor.publishMoment("shared", "", { ...mixedDraft, videoUploadId: "video-other" })).error, /no longer available/);
    assert.equal((await db.query("SELECT state FROM moment_audio WHERE id = 'audio-mixed'")).rows[0].state, "ready");
    assert.equal((await editor.publishMoment("shared", "", mixedDraft)).success, true);
    const [mixedMoment] = (await db.query("SELECT id FROM moments WHERE title = 'Mixed memory'")).rows;
    const accessibleMixed = await access.getAccessibleMoment("relative", mixedMoment.id);
    assert.equal(accessibleMixed.hasAudio, true);
    assert.equal(accessibleMixed.hasVideo, true);
    assert.equal(accessibleMixed.hasPhoto, true);

    let audioViewer = { id: "relative" };
    let audioStreams = 0;
    const audioStream = loadModule("lib/moment-media-stream.ts", {
      "@vercel/blob": { get: async (pathname, options) => {
        assert.equal(pathname, "moment-audio/own.mp3");
        assert.equal(options.access, "private");
        audioStreams++;
        const range = options.headers?.Range;
        const contentRange = range ? `bytes ${range.slice(6)}/100` : null;
        return {
          statusCode: 200,
          headers: new Headers(contentRange ? { "content-range": contentRange } : {}),
          stream: new ReadableStream({ start(controller) {
            controller.enqueue(new Uint8Array(range ? [1, 2, 3, 4] : new Array(100).fill(0)));
            controller.close();
          } }),
        };
      } },
    }, { Headers });
    const audioRoute = loadModule("app/api/moments/[id]/audio/route.ts", {
      "@/lib/auth": { getCurrentUser: async () => audioViewer },
      "@/lib/moment-access": access,
      "@/lib/cannot-open-until": { getAccessibleTimeCapsule: async () => null },
      "@/lib/personal-moments": { getAccessiblePersonalMoment: async () => null },
      "@/lib/db": { getSql: () => sql },
      "@/lib/moment-media-stream": audioStream,
    });
    const getAudio = (range) => audioRoute.GET(new Request("https://example.test/audio", {
      headers: range ? { Range: range } : {},
    }), { params: Promise.resolve({ id: audioMoment.id }) });
    assert.equal((await getAudio()).status, 200);
    const audioPart = await getAudio("bytes=2-5");
    assert.equal(audioPart.status, 206);
    assert.equal(audioPart.headers.get("content-range"), "bytes 2-5/100");
    assert.equal(audioPart.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(Array.from(new Uint8Array(await audioPart.arrayBuffer())), [1, 2, 3, 4]);
    audioViewer = { id: "outsider" };
    assert.equal((await getAudio()).status, 404);
    assert.equal(audioStreams, 2);
    audioViewer = { id: "relative" };

    await db.exec(`
      UPDATE connected_lives SET status = 'declined' WHERE id = 'accepted';
      DELETE FROM legacy_tree_members WHERE tree_id = 'shared-tree' AND user_id = 'relative';
    `);
    assert.equal(await access.getAccessibleMoment("accepted", "connections"), null);
    assert.equal(await access.getAccessibleMoment("relative", "family"), null);
    assert.equal(await access.getAccessibleMoment("relative", published.id), null);
    assert.equal(await access.getAccessibleMoment("relative", videoMoment.id), null);
    assert.equal(await access.getAccessibleMoment("relative", audioMoment.id), null);
    assert.equal((await getAudio()).status, 404);
    assert.equal((await access.getAccessibleMoments("relative")).length, 0);

    let currentUser = null;
    const revalidated = [];
    const actions = loadModule("app/actions/moments.ts", {
      "next/cache": { revalidatePath: (...args) => revalidated.push(args) },
      "@/lib/auth": { getCurrentUser: async () => currentUser },
      "@/lib/db": { getSql: () => sql },
      "@/lib/moment-access": access,
      "@/lib/future-moment-edit": { getEditableFutureMoment: async () => null },
      "@/lib/membership-quota": { membershipQuotaError: () => null, membershipQuotaPolicies: () => "{}" },
    });
    assert.match((await actions.deleteSharedMoment("family")).error, /Sign in/);
    currentUser = { id: "reverse", preferredLanguage: "en" };
    assert.match((await actions.deleteSharedMoment("connections")).error, /no longer available/);
    currentUser = { id: "outsider", preferredLanguage: "en" };
    assert.match((await actions.deleteSharedMoment("family")).error, /no longer available/);
    assert.ok(await access.getAccessibleMoment("author", "family"));
    currentUser = { id: "author", preferredLanguage: "en" };
    assert.match((await actions.deleteSharedMoment("")).error, /could not be found/);
    assert.match((await actions.deleteSharedMoment("protected")).error, /no longer available/);
    assert.match((await actions.deleteSharedMoment("missing")).error, /no longer available/);
    assert.equal(revalidated.length, 0);
    assert.equal((await actions.deleteSharedMoment("family")).success, true);
    assert.equal((await actions.deleteSharedMoment(videoMoment.id)).success, true);
    assert.equal((await actions.deleteSharedMoment(audioMoment.id)).success, true);
    assert.equal((await getAudio()).status, 404);
    const [detachedAudio] = (await db.query("SELECT moment_id, state FROM moment_audio WHERE id = 'audio-own'")).rows;
    assert.equal(detachedAudio.moment_id, null);
    assert.equal(detachedAudio.state, "attached");
    const [detachedVideo] = (await db.query("SELECT moment_id, state FROM moment_videos WHERE id = 'video-own'")).rows;
    assert.equal(detachedVideo.moment_id, null);
    assert.equal(detachedVideo.state, "attached");
    assert.equal(await access.getAccessibleMoment("author", "family"), null);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM moments WHERE id = 'family'")).rows[0].count, 0);
    assert.equal((await actions.deleteSharedMoment("private")).success, true);
    assert.equal((await actions.deleteSharedMoment("public")).success, true);
    assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM moments WHERE id = 'protected'")).rows[0].count, 1);
    assert.ok(revalidated.some(([path]) => path === "/moments"));
    assert.ok(revalidated.some(([path]) => path === "/my-profile/preview"));

    await db.exec(`
      INSERT INTO moment_videos (id, user_id, pathname, filename, content_type, size_bytes, state, last_used_at)
      VALUES ('abandoned', 'author', 'moment-videos/abandoned.mp4', 'old.mp4', 'video/mp4', 100, 'ready', CURRENT_TIMESTAMP - INTERVAL '8 days'),
             ('kept', 'author', 'moment-videos/kept.mp4', 'kept.mp4', 'video/mp4', 100, 'ready', CURRENT_TIMESTAMP - INTERVAL '8 days');
      INSERT INTO drafts (id, user_id, kind, title, payload_json, created_at, updated_at)
      VALUES ('kept-draft', 'author', 'shared', 'Kept', '{"videoUploadId":"kept"}', '2026-01-01', '2026-01-01');
    `);
    let cleanupFails = true;
    const deletedBlobs = [];
    const retention = loadModule("app/api/cron/moment-videos/route.ts", {
      "@vercel/blob": { del: async (pathname) => {
        if (cleanupFails) throw new Error("storage unavailable");
        deletedBlobs.push(pathname);
      } },
      "next/server": { connection: async () => {} },
      "@/lib/db": { getSql: () => sql },
    });
    const originalSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "test-secret";
    try {
      assert.equal((await retention.GET(new Request("https://example.test/cron"))).status, 401);
      const cronRequest = () => new Request("https://example.test/cron", { headers: { Authorization: "Bearer test-secret" } });
      assert.equal((await retention.GET(cronRequest())).status, 500);
      cleanupFails = false;
      assert.equal((await retention.GET(cronRequest())).status, 204);
      assert.ok(deletedBlobs.includes("moment-videos/own.mp4"));
      assert.ok(deletedBlobs.includes("moment-videos/abandoned.mp4"));
      assert.equal(deletedBlobs.includes("moment-videos/kept.mp4"), false);
      assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM moment_videos WHERE id = 'kept'")).rows[0].n, 1);
    } finally {
      if (originalSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = originalSecret;
    }

    await db.exec(`
      INSERT INTO moment_audio (id, user_id, pathname, filename, content_type, size_bytes, state, last_used_at)
      VALUES ('audio-abandoned', 'author', 'moment-audio/abandoned.mp3', 'old.mp3', 'audio/mpeg', 100, 'ready', CURRENT_TIMESTAMP - INTERVAL '8 days'),
             ('audio-kept', 'author', 'moment-audio/kept.mp3', 'kept.mp3', 'audio/mpeg', 100, 'ready', CURRENT_TIMESTAMP - INTERVAL '8 days');
      INSERT INTO drafts (id, user_id, kind, title, payload_json, created_at, updated_at)
      VALUES ('audio-kept-draft', 'author', 'shared', 'Kept', '{"audioUploadId":"audio-kept"}', '2026-01-01', '2026-01-01');
    `);
    let audioCleanupFails = true;
    const deletedAudio = [];
    const audioRetention = loadModule("app/api/cron/moment-audio/route.ts", {
      "@vercel/blob": { del: async (pathname) => {
        if (audioCleanupFails) throw new Error("storage unavailable");
        deletedAudio.push(pathname);
      } },
      "next/server": { connection: async () => {} },
      "@/lib/db": { getSql: () => sql },
    });
    process.env.CRON_SECRET = "test-secret";
    try {
      assert.equal((await audioRetention.GET(new Request("https://example.test/cron"))).status, 401);
      const request = () => new Request("https://example.test/cron", { headers: { Authorization: "Bearer test-secret" } });
      assert.equal((await audioRetention.GET(request())).status, 500);
      audioCleanupFails = false;
      assert.equal((await audioRetention.GET(request())).status, 204);
      assert.ok(deletedAudio.includes("moment-audio/own.mp3"));
      assert.ok(deletedAudio.includes("moment-audio/abandoned.mp3"));
      assert.equal(deletedAudio.includes("moment-audio/kept.mp3"), false);
    } finally {
      if (originalSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = originalSecret;
    }
  } finally {
    await db.close();
  }
});
