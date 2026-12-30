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

function loadModule(relativePath, dependencies, env = {}) {
  const compiled = ts.transpileModule(fs.readFileSync(path.join(root, relativePath), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports, process: { env },
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

const membershipMessages = loadModule("lib/locales/membership.ts", {});
const UsageComponent = loadModule("app/my-profile/membership/usage-summary.tsx", {
  "react/jsx-runtime": jsxRuntime,
  "next/link": { default: ({ children, href, ...props }) => React.createElement("a", { href, ...props }, children) },
  "@/lib/locales/membership": membershipMessages,
  "@/app/billing/billing-buttons": {
    CancelMembershipButton: ({ cancelAtPeriodEnd, language }) =>
      React.createElement("button", null, language === "es"
        ? (cancelAtPeriodEnd ? "Cancelación programada" : "Cancelar membresía")
        : (cancelAtPeriodEnd ? "Cancellation scheduled" : "Cancel membership")),
  },
}).default;
const Usage = (props) => React.createElement(UsageComponent, { language: "en", ...props });

function quota(current, planLimit) {
  return { current, planLimit, planRemaining: null, effectiveLimit: planLimit, effectiveRemaining: null, wouldExceedOnAdd: false };
}

function report(betaAccess = "not-grandfathered") {
  return {
    plan: "legacy-plus", legacyMembership: null, betaAccess, enforcementEnabled: false,
    photos: quota(79, 500), stories: quota(80, 500), audioMoments: quota(94, 50),
    futureMomentMakers: quota(95, 10), cannotOpenUntil: quota(100, 100),
    videos: { kind: "total", total: quota(12, 50) },
  };
}

function card(html, label) {
  const start = html.indexOf(`>${label}</h3>`);
  assert.notEqual(start, -1, `Missing ${label}`);
  const next = html.indexOf("<h3", start + 1);
  return html.slice(start, next === -1 ? html.length : next);
}

test("eligible members can reach pricing from their membership section", () => {
  for (const plan of ["free", "legacy-plus", "family-legacy"]) {
    const data = report();
    data.plan = plan;
    const html = renderToStaticMarkup(React.createElement(Usage, { report: data, planName: plan, themes: [] }));
    const membership = html.slice(html.indexOf('aria-labelledby="membership-heading"'), html.indexOf('aria-labelledby="usage-heading"'));
    assert.match(membership, /href="\/pricing"[^>]*>Upgrade Membership<\/a>/);
  }
  const data = report();
  data.plan = "free";
  const html = renderToStaticMarkup(React.createElement(Usage, { report: data, planName: "Free Legacy", themes: [], language: "es" }));
  assert.match(html, /href="\/pricing"[^>]*>Mejorar membresía<\/a>/);
});

test("standard Free members see included theme and neutral upgrade copy", () => {
  const data = report();
  data.plan = "free";
  const html = renderToStaticMarkup(React.createElement(Usage, { report: data, planName: "Free Legacy", themes: ["Classic NSG"] }));
  assert.match(html, /Classic NSG Theme is included/);
  assert.match(html, /More memories\. More features\./);
  assert.doesNotMatch(html, /Ocean Breeze|Purchase \+/);
});

test("protected and unreviewed accounts can view pricing without an upgrade prompt", () => {
  for (const [plan, betaAccess] of [
    ["legacy-forever", "not-grandfathered"],
    ["free", "grandfathered"],
    ["free", "unreviewed"],
    [null, "not-grandfathered"],
  ]) {
    const data = report(betaAccess);
    data.plan = plan;
    for (const [language, label] of [["en", "View Memberships &amp; Pricing"], ["es", "Ver planes y precios de membresía"]]) {
      const html = renderToStaticMarkup(React.createElement(Usage, { report: data, planName: "Legacy membership", themes: [], language }));
      assert.match(html, new RegExp(`href="/pricing"[^>]*>${label}</a>`));
      assert.doesNotMatch(html, /Upgrade Membership|Mejorar membresía|Upgrade to|data-product=/);
    }
  }
});

test("usage indicators apply the exact 80% and 95% thresholds without implying enforcement", () => {
  const data = report();
  data.photos.current = 399;
  data.stories.current = 475;
  data.audioMoments.current = 40;
  data.futureMomentMakers.current = 8;
  data.cannotOpenUntil.current = 100;
  const html = renderToStaticMarkup(React.createElement(Usage, { report: data, planName: "Legacy Plus", themes: ["Classic NSG", "Ocean Breeze"] }));
  assert.match(html, /Legacy Plus/);
  assert.match(html, /Classic NSG · Ocean Breeze/);
  assert.match(html, /Plan allowances are shown for reference/);
  assert.doesNotMatch(card(html, "Photos"), /Approaching|Near plan|At or above/);
  assert.match(card(html, "Stories"), /Near plan allowance/);
  assert.match(card(html, "Audio Moments"), /Approaching plan allowance/);
  assert.match(card(html, "Future Moment Makers™"), /Approaching plan allowance/);
  const cannotOpenUntil = card(html, "Cannot Open Until™ Moments");
  assert.match(cannotOpenUntil, /100.*\/.*100/);
  assert.match(cannotOpenUntil, /At or above plan allowance/);
  assert.doesNotMatch(cannotOpenUntil, /Scheduled opening is coming soon/);
  assert.match(card(html, "Videos"), /12.*\/.*50/);
  assert.doesNotMatch(html, /Grandfathered Beta Access/);
});

test("grandfathered accounts retain unlimited beta access and do not receive quota warnings", () => {
  const html = renderToStaticMarkup(React.createElement(Usage, { report: report("grandfathered"), planName: "Free Legacy", themes: ["Classic NSG"] }));
  assert.match(html, /Legacy Forever/);
  assert.match(html, /full access with no membership limits/);
  assert.match(card(html, "Stories"), /No plan-based limit.*Plan reference: 500/);
  assert.doesNotMatch(html, /Approaching plan allowance|Near plan allowance|At or above plan allowance|role="progressbar"/);
});

test("free video buckets and unresolved or unlimited allowances are shown accurately", () => {
  const data = report("unreviewed");
  data.plan = null;
  data.photos = quota(7, "unreviewed");
  data.futureMomentMakers = quota(4, null);
  data.videos = { kind: "audience", public: quota(1, 3), nonPublic: quota(2, 2) };
  data.videos.nonPublic.effectiveLimit = "unreviewed";
  const html = renderToStaticMarkup(React.createElement(Usage, { report: data, planName: "Legacy membership", themes: ["Classic NSG"] }));
  assert.match(card(html, "Photos"), /Plan allowance unavailable/);
  assert.match(card(html, "Public Videos"), /1.*\/.*3/);
  assert.match(card(html, "Non-public Videos"), /2.*\/.*2/);
  assert.match(card(html, "Future Moment Makers™"), /No plan-based limit/);
  assert.doesNotMatch(card(html, "Non-public Videos"), /At or above plan allowance/);
  assert.doesNotMatch(html, /Grandfathered Beta Access|unreviewed/);
  const spanish = renderToStaticMarkup(React.createElement(Usage, { report: data, planName: "Legacy membership", themes: ["Classic NSG"], language: "es" }));
  assert.match(spanish, /Límite del plan no disponible/);
  assert.doesNotMatch(spanish, /Plan allowance unavailable/);
});

test("usage displays the resolved plan limits", () => {
  for (const [plan, photos, stories, audio, makers] of [
    ["free", 25, 10, 5, 3],
    ["legacy-plus", 500, 500, 50, 10],
    ["family-legacy", 2500, 2500, 250, 25],
    ["legacy-forever", 10000, 10000, 1000, null],
  ]) {
    const data = report();
    data.plan = plan;
    for (const [key, limit] of [["photos", photos], ["stories", stories], ["audioMoments", audio], ["futureMomentMakers", makers]]) data[key] = quota(0, limit);
    const html = renderToStaticMarkup(React.createElement(Usage, { report: data, planName: plan, themes: [] }));
    for (const [label, limit] of [["Photos", photos], ["Stories", stories], ["Audio Moments", audio], ["Future Moment Makers™", makers]]) {
      if (limit === null) assert.match(card(html, label), /No plan-based limit/);
      else assert.ok(card(html, label).includes(limit.toLocaleString()), `${plan}: ${label}`);
    }
    assert.equal(data.photos.planLimit, photos);
  }
});

test("membership usage has no product offers even at the video limit and preserves cancellation", () => {
  for (const plan of ["free", "legacy-plus", "family-legacy"]) {
    const data = report();
    data.plan = plan;
    data.videos.total.wouldExceedOnAdd = true;
    for (const language of ["en", "es"]) {
      const html = renderToStaticMarkup(React.createElement(Usage, {
        report: data, planName: plan, themes: [], language,
        subscription: { status: "active", cancelAtPeriodEnd: false },
      }));
      assert.doesNotMatch(html, /data-product=|Upgrade to|Additional Videos|Purchase \+|More Moments™|Video Options|Mejorar a|videos adicionales|Comprar \+|Opciones de video/);
      assert.equal((html.match(/href="\/pricing"/g) ?? []).length, 1);
      assert.match(html, language === "en" ? /Cancel membership/ : /Cancelar membresía/);
    }
  }
});

test("membership page requires authentication and loads only the signed-in account", async () => {
  let user = { id: "owner", preferredLanguage: "en" };
  const env = {};
  const calls = [];
  const data = report();
  const pageModule = loadModule("app/my-profile/membership/page.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, href }) => React.createElement("a", { href }, children) },
    "@/lib/auth": { requireUser: async () => {
      if (!user) throw new Error("Sign in required");
      return user;
    } },
    "@/lib/entitlements": {
      getEntitlements: async (id) => { calls.push(["entitlements", id]); return { plan: "legacy-plus", currentThemes: ["classic"] }; },
      getUsageCounts: async (id) => { calls.push(["usage", id]); return {}; },
      createUsageReport: () => data,
    },
    "@/lib/billing": { currentSubscription: async (id) => { calls.push(["billing", id]); return null; } },
    "@/lib/membership-plans": { membershipPlans: [{ id: "legacy-plus", name: "Legacy Plus" }] },
    "@/lib/site-themes": { siteThemes: [{ id: "classic", name: "Classic NSG" }] },
    "@/lib/locales/membership": membershipMessages,
    "@/lib/locales/metadata": loadModule("lib/locales/metadata.ts", {}),
    "@/lib/request-language": { getRequestLanguage: async () => user.preferredLanguage },
    "./usage-summary": { default: Usage },
    "./account-deletion-controls": { default: ({ language }) => React.createElement("section", { "data-deletion-language": language }, "Delete Account") },
  }, env);
  const page = pageModule.default;
  const html = renderToStaticMarkup(await page());
  assert.match(html, /Legacy Plus/);
  assert.doesNotMatch(html, /Paid purchases are temporarily unavailable|data-product=/);
  assert.match(html, /href="\/my-profile\/membership\/content"[^>]*>Manage Content/);
  assert.doesNotMatch(html, /data-deletion-language/);
  assert.deepEqual(calls, [["entitlements", "owner"], ["usage", "owner"], ["billing", "owner"]]);
  assert.match((await pageModule.generateMetadata()).title, /Membership & Usage/);
  user.preferredLanguage = "es";
  const metadata = await pageModule.generateMetadata();
  assert.match(metadata.title, /Membresía y uso/);
  assert.equal(metadata.openGraph.description, metadata.description);
  assert.equal(metadata.twitter.title, metadata.title);
  env.ACCOUNT_DELETION_ENABLED = "true";
  assert.doesNotMatch(renderToStaticMarkup(await page()), /data-deletion-language/);
  env.ACCOUNT_REMOVAL_RETENTION_ENABLED = "true";
  const enabled = renderToStaticMarkup(await page());
  assert.equal((enabled.match(/data-deletion-language="es"/g) ?? []).length, 1);
  assert.ok(enabled.indexOf("data-deletion-language") > enabled.indexOf("/my-profile/membership/content"));
  user = null;
  await assert.rejects(page(), /Sign in required/);
  assert.equal(calls.length, 9);
});

test("account deletion is presented as a localized danger zone", () => {
  const Controls = loadModule("app/my-profile/membership/account-deletion-controls.tsx", {
    "react/jsx-runtime": jsxRuntime,
    react: React,
    "@/app/actions/account-deletion": { requestAccountDeletion: async () => ({}) },
  }).default;
  const english = renderToStaticMarkup(React.createElement(Controls, { language: "en" }));
  assert.match(english, /<section[^>]*aria-labelledby="account-deletion-heading"/);
  assert.match(english, /Danger Zone/);
  assert.match(english, />Delete Account<\/button>/);
  const spanish = renderToStaticMarkup(React.createElement(Controls, { language: "es" }));
  assert.match(spanish, /Zona de peligro/);
  assert.match(spanish, />Eliminar cuenta<\/button>/);
});

test("Spanish usage preserves grandfathering and checkout restrictions", () => {
  const data = report("grandfathered");
  data.plan = "free";
  const html = renderToStaticMarkup(React.createElement(Usage, {
    report: data, planName: "Free Legacy", themes: [], language: "es", checkoutEnabled: false,
  }));
  assert.match(html, /Legacy Forever/);
  assert.match(html, /sin límites de membresía/);
  assert.match(html, /Sin límite basado en el plan/);
  assert.doesNotMatch(html, /Las compras de pago no están disponibles temporalmente/);
  assert.match(html, /Momentos de audio/);
  assert.doesNotMatch(html, /Audio Moments/);
  assert.doesNotMatch(html, /role="progressbar"|data-product=/);
});

test("usage amounts follow Spanish number formatting without changing English output", () => {
  const data = report();
  data.photos = quota(12000, 20000);
  data.videos = { kind: "unreviewed", total: 12000 };
  const spanish = renderToStaticMarkup(React.createElement(Usage, { report: data, planName: "Legacy Plus", themes: [], language: "es", checkoutEnabled: false }));
  assert.match(card(spanish, "Fotos"), /12\.000.*20\.000/);
  assert.match(card(spanish, "Fotos"), /aria-valuetext="12\.000 de 20\.000"/);
  assert.match(card(spanish, "Videos"), /12\.000/);
  const english = renderToStaticMarkup(React.createElement(Usage, { report: data, planName: "Legacy Plus", themes: [], language: "en", checkoutEnabled: false }));
  assert.match(card(english, "Photos"), /12,000.*20,000/);
  assert.match(card(english, "Photos"), /aria-valuetext="12000 of 20000"/);
});

test("Spanish subscription states include the localized period date", () => {
  for (const [status, cancelAtPeriodEnd, expected] of [
    ["active", false, /Suscripción mensual[\s\S]*Cancelar membresía/],
    ["past_due", true, /El pago requiere atención[\s\S]*Cancelación programada/],
  ]) {
    const html = renderToStaticMarkup(React.createElement(Usage, {
      report: report(), planName: "Legacy Plus", themes: [], language: "es", checkoutEnabled: false,
      subscription: { status, cancelAtPeriodEnd, currentPeriodEnd: "2027-01-15T12:00:00Z" },
    }));
    assert.match(html, expected);
    assert.match(html, /15 de enero de 2027/);
  }
});
