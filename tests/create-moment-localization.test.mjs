import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import * as jsxRuntime from "react/jsx-runtime";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function load(file, dependencies = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports,
    process: { env: { INACTIVITY_RELEASE_ENABLED: "true" } },
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

test("Create Moment route metadata and account-language props are localized", async () => {
  const locale = load("lib\\locales\\moment-editor.ts");
  const routes = [
    {
      path: "app\\create-moment\\cannot-open-until\\page.tsx",
      kind: "cannot-open-until",
      expectedTitle: "Crear un momento Cannot Open Until™ | Never Say Goodbye",
      expectedDescription: "Guarda un momento para una fecha futura o un hito significativo.",
      extras: { "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => true } },
    },
    {
      path: "app\\create-moment\\future-moment-maker\\page.tsx",
      kind: "future-moment-maker",
      expectedTitle: "Crear un Future Moment Maker™ | Never Say Goodbye",
      expectedDescription: "Inicia una colección para alguien cuya historia aún está comenzando.",
      extras: {},
    },
    {
      path: "app\\create-moment\\personal\\page.tsx",
      kind: "personal",
      expectedTitle: "Crear un momento personal | Never Say Goodbye",
      expectedDescription: "Crea una historia privada protegida por tus decisiones.",
      extras: {
        "@/lib/personal-moments-enabled": {
          personalMomentSendingEnabled: () => true,
          personalMomentMediaEnabled: () => true,
        },
      },
    },
    {
      path: "app\\create-moment\\shared\\page.tsx",
      kind: "shared",
      expectedTitle: "Crear un momento compartido | Never Say Goodbye",
      expectedDescription: "Crea una historia para compartir con las personas que elijas.",
      extras: { "@/lib/moments-for-us-enabled": { momentsForUsEnabled: () => true } },
    },
  ];

  for (const route of routes) {
    const page = load(route.path, {
      "react/jsx-runtime": jsxRuntime,
      "@/lib/auth": {
        requireUser: async () => ({
          id: "local-user",
          preferredLanguage: "es",
          timeZone: "America/Mexico_City",
        }),
      },
      "@/lib/request-language": { getRequestLanguage: async () => "es" },
      "@/lib/locales/moment-editor": locale,
      "../moment-editor": { default: () => null },
      ...route.extras,
    });

    const metadata = await page.generateMetadata();
    assert.equal(metadata.title, route.expectedTitle, route.kind);
    assert.equal(metadata.description, route.expectedDescription, route.kind);
    assert.equal(metadata.openGraph.title, route.expectedTitle, route.kind);
    assert.equal(metadata.twitter.title, route.expectedTitle, route.kind);

    const element = await page.default();
    assert.equal(element.props.kind, route.kind);
    assert.equal(element.props.language, "es");
  }

  assert.equal(
    locale.translateMomentEditorText("es", "This draft could not be saved."),
    "No se pudo guardar este borrador.",
  );
  assert.equal(
    locale.translateMomentEditorText("es", "Moment sent successfully."),
    "El momento se envió correctamente.",
  );
  assert.equal(
    locale.translateMomentEditorTemplate("es", "Uploading video: {progress}%", { progress: "50" }),
    "Subiendo video: 50%",
  );
});

test("Spanish editor validation, draft failure, and preview dialog are localized", async () => {
  const states = [];
  let stateIndex = 0;
  const jsx = (type, props) => ({ type, props });
  const locale = load("lib\\locales\\moment-editor.ts");
  const types = load("lib\\moment-types.ts");
  const noop = async () => [];
  const editor = load("app\\create-moment\\moment-editor.tsx", {
    "./inactivity-selection": { default: () => null },
    "@/lib/locales/inactivity-release": load("lib\\locales\\inactivity-release.ts"),
    "@/app/more-moments-options": { default: () => null },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
    react: {
      useEffect() {},
      useLayoutEffect() {},
      useRef: (initial) => ({ current: initial }),
      useCallback: (callback) => callback,
      useState: (initial) => {
        const index = stateIndex++;
        if (!(index in states)) states[index] = initial;
        return [states[index], (value) => {
          states[index] = typeof value === "function" ? value(states[index]) : value;
        }];
      },
    },
    "@vercel/blob/client": { upload: noop },
    "next/image": { default: () => null },
    "next/link": { default: () => null },
    "next/navigation": { useRouter: () => ({ push() {} }) },
    "@/lib/moment-actions": {
      loadMomentDraft: async () => ({}),
      getFamilyPlaceholders: async () => [],
      getTimeCapsuleRecipients: async () => ({ current: [], future: [], placeholders: [] }),
      getPersonalMomentRecipients: async () => ({ connections: [], family: [] }),
      publishMoment: async () => ({}),
      saveMomentDraft: async () => ({ error: "This draft could not be saved." }),
    },
    "@/app/actions/family-tree": { searchFamilyMomentMakers: async () => ({ results: [] }) },
    "@/lib/moment-types": types,
    "@/lib/prepare-moment-photo": { prepareMomentPhoto: async () => ({}) },
    "@/lib/personal-recipient-options": load("lib\\personal-recipient-options.ts"),
    "@/lib/time-capsule-schedule": load("lib\\time-capsule-schedule.ts"),
    "@/lib/locales/moment-editor": locale,
    "@/lib/moment-video-actions": {},
    "@/lib/moment-video": {},
    "@/lib/moment-audio-actions": {},
    "@/lib/moment-audio": {},
  });
  const render = () => {
    stateIndex = 0;
    return editor.default({ kind: "shared", language: "es" });
  };
  const find = (node, predicate) => {
    if (!node || typeof node !== "object") return undefined;
    if (predicate(node)) return node;
    for (const child of [node.props?.children].flat(Infinity)) {
      const found = find(child, predicate);
      if (found) return found;
    }
  };

  states[2] = true;
  let tree = render();
  let validityMessage = "";
  find(tree, (node) => node.type === "input" && node.props.id === "moment-title").props.onInvalid({
    currentTarget: { setCustomValidity: (message) => { validityMessage = message; } },
  });
  assert.equal(validityMessage, "Añade un título de 200 caracteres o menos.");

  await find(tree, (node) => node.type === "button" && node.props.children === "Guardar borrador").props.onClick();
  tree = render();
  assert.ok(find(tree, (node) => node.type === "p" && node.props.role === "status" &&
    node.props.children === "No se pudo guardar este borrador."));

  find(tree, (node) => node.type === "button" && node.props.children === "Vista previa").props.onClick();
  tree = render();
  assert.ok(find(tree, (node) => node.type === "section" && node.props.role === "dialog"));
  assert.ok(find(tree, (node) => node.type === "button" && node.props["aria-label"] === "Cerrar vista previa"));
  assert.ok(find(tree, (node) => node.type === "button" && node.props.children === "Volver a la edición"));
});
