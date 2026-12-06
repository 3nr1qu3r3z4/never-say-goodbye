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

const planSource = fs.readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "lib", "membership-plans.ts"), "utf8");
const planExports = {};
vm.runInNewContext(ts.transpileModule(planSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: planExports, Intl });

function loadLocale(name) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const source = fs.readFileSync(path.join(root, "lib", "locales", `${name}.ts`), "utf8");
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, Intl,
    require: (id) => {
      if (id.startsWith("@/lib/locales/")) return loadLocale(id.slice("@/lib/locales/".length));
      throw new Error(`Unexpected locale import: ${id}`);
    },
  });
  return exports;
}

function loadPage(relativePath, user = null, overrides = {}, globals = {}) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const source = fs.readFileSync(path.join(root, ...relativePath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  const dependencies = {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children) },
    "next/image": { default: () => null },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/request-language": { getRequestLanguage: async () => "en", getGuestLanguage: async () => "en" },
    "@/lib/translations": { getTranslations: () => loadLocale("en").en },
    "@/lib/locales/about": loadLocale("about"),
    "@/lib/locales/auth": loadLocale("auth"),
    "@/lib/locales/signup": loadLocale("signup"),
    "@/lib/locales/searchability": loadLocale("searchability"),
    "@/lib/locales/offers": loadLocale("offers"),
    "@/lib/locales/pricing": loadLocale("pricing"),
    "@/lib/locales/help": loadLocale("help"),
    "@/lib/locales/recovery": loadLocale("recovery"),
    "@/lib/locales/legacy-frame": loadLocale("legacy-frame"),
    "@/lib/locales/future-example": loadLocale("future-example"),
    "./language-navigation": { default: ({ className }) => React.createElement("a", { href: "/", className }, "Never Say Goodbye") },
    "@/lib/checkout-enabled": { isCheckoutEnabled: () => true },
    "@/app/actions/auth": { logoutAction: () => {} },
    "@/app/billing/billing-buttons": {
      CheckoutButton: ({ product, label }) => React.createElement("button", { "data-product": product }, label),
    },
    "@/lib/billing-catalog": { isBillingProductKey: (value) => [
      "legacy-plus", "family-legacy", "legacy-forever",
      "more-moments-free", "more-moments-legacy-plus",
    ].includes(value) },
    "@/lib/membership-plans": planExports,
    "./weekly-moment-makers": { default: () => null },
    "./homepage-video": { default: () => React.createElement("div", { "data-video-player": true }) },
    "../weekly-moment-makers": { default: () => null },
    "../homepage-video": { default: () => React.createElement("div", { "data-video-player": true }) },
    "./mobile-navigation-menu": { default: ({ children, summaryClassName }) =>
      React.createElement("details", null, React.createElement("summary", { className: summaryClassName }, "Menu"), children) },
    "./first-message": { default: () => null },
    "./protected-moment": { default: () => null },
    "@/app/password-input": { default: () => null },
    ...overrides,
  };
  vm.runInNewContext(compiled, {
    exports,
    ...globals,
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
  });
  return exports.default;
}

function renderPage(relativePath) {
  return renderToStaticMarkup(React.createElement(loadPage(relativePath)));
}

async function renderSuspendedActions(container) {
  const suspense = React.Children.toArray(container.props.children)
    .find((child) => React.isValidElement(child) && child.type === React.Suspense && child.props.fallback === null);
  assert.ok(suspense);
  return renderToStaticMarkup(await suspense.props.children.type());
}

test("homepage hero preserves guest actions and removes the signed-in duplicate", async () => {
  const renderHero = async (user) => {
    const page = loadPage(["app", "page.tsx"], user);
    const main = await page().props.children.type();
    return renderSuspendedActions(main.props.children[0]);
  };
  const guest = await renderHero(null);
  assert.match(guest, /href="\/signup"[^>]*>Create Your Legacy<\/a>/);
  assert.match(guest, /href="\/search"[^>]*>Find A Moment Maker<\/a>/);
  const signedIn = await renderHero({ id: "viewer" });
  assert.doesNotMatch(signedIn, /My Legacy|href="\/dashboard"|Create Your Legacy/);
  assert.match(signedIn, /href="\/search"[^>]*bg-\[color:var\(--nsg-accent\)\][^>]*>Find A Moment Maker<\/a>/);
});

test("homepage keeps its hero and footer, with matching links to mission and discovery", async () => {
  const page = loadPage(["app", "page.tsx"]);
  const html = renderToStaticMarkup(await page().props.children.type());
  const mission = html.match(/<p class="([^"]+)">Not quite ready\?<br\/><a href="\/about" class="([^"]+)">Learn why Never Say Goodbye exists\.<\/a><\/p>/);
  const discovery = html.match(/<p class="([^"]+)">Learn How,<br\/><a href="\/what-nsg-offers" class="([^"]+)">We Keep Families Connected<\/a><\/p>/);
  assert.ok(mission);
  assert.ok(discovery);
  assert.equal(mission[2], discovery[2]);
  assert.ok(mission[1].includes("text-sm text-slate-400"));
  assert.ok(discovery[1].includes("text-sm text-slate-400"));
  assert.ok(html.indexOf("Not quite ready?") < html.indexOf("Learn How,"));
  assert.doesNotMatch(html, /Explore Legacy Tree™|A Message For The Future|How It Works|Meet Our Moment Makers™|id="features"/);
  assert.match(html, /<footer\b/);
});

test("signed-in primary navigation retains My Legacy and Sign Out", async () => {
  const navigation = loadPage(["app", "site-navigation.tsx"], { id: "viewer" });
  const html = await renderSuspendedActions(navigation().props.children);
  assert.equal((html.match(/href="\/dashboard"[^>]*>My Legacy<\/a>/g) ?? []).length, 2);
  assert.doesNotMatch(html, /href="\/help"/);
  assert.equal((html.match(/type="submit"[^>]*>Sign Out<\/button>/g) ?? []).length, 2);
  assert.match(html, /<summary[^>]*>Menu<\/summary>/);
});

test("signed-in navigation matches the brand typography on desktop and mobile", async () => {
  const navigation = loadPage(["app", "site-navigation.tsx"], { id: "viewer" });
  const container = navigation().props.children;
  const brandClasses = container.props.children[0].props.fallback.props.className.split(" ");
  const html = await renderSuspendedActions(container);
  const controls = [...html.matchAll(/<(?:a|button)\b[^>]*class="([^"]+)"[^>]*>(?:My Legacy|Sign Out)<\/(?:a|button)>/g)];
  assert.equal(controls.length, 4);
  for (const [, classes] of controls) {
    for (const typographyClass of ["font-serif", "font-normal", "text-base", "sm:text-lg", "items-center"]) {
      assert.ok(brandClasses.includes(typographyClass));
      assert.ok(classes.split(" ").includes(typographyClass));
    }
    assert.ok(!classes.split(" ").includes("text-sm"));
    assert.ok(!classes.split(" ").includes("font-medium"));
  }
});

test("guest primary navigation retains desktop and mobile account links", async () => {
  const navigation = loadPage(["app", "site-navigation.tsx"]);
  const container = navigation().props.children;
  const brandClasses = container.props.children[0].props.fallback.props.className.split(" ");
  const html = await renderSuspendedActions(container);
  assert.equal((html.match(/href="\/signup"[^>]*>Create Your Legacy<\/a>/g) ?? []).length, 2);
  assert.equal((html.match(/href="\/login"[^>]*>Sign In<\/a>/g) ?? []).length, 2);
  assert.doesNotMatch(html, /href="\/help"/);
  assert.match(html, /<summary[^>]*>Menu<\/summary>/);
  const controls = [...html.matchAll(/<a\b[^>]*class="([^"]+)"[^>]*>(?:Create Your Legacy|Sign In)<\/a>/g)];
  assert.equal(controls.length, 4);
  for (const [, classes] of controls) {
    for (const typographyClass of ["font-serif", "font-normal", "text-base", "sm:text-lg", "items-center"]) {
      assert.ok(brandClasses.includes(typographyClass));
      assert.ok(classes.split(" ").includes(typographyClass));
    }
    assert.ok(!classes.split(" ").includes("font-medium"));
    assert.ok(!classes.split(" ").includes("text-sm"));
  }
  assert.match(html, /<summary[^>]*class="[^"]*font-medium[^"]*text-sm[^"]*"[^>]*>Menu<\/summary>/);
});

test("mobile menu closes after selection, outside taps, route changes and browser history", () => {
  const handlers = {}, effects = [];
  let pathname = "/dashboard", query = "";
  class Node {}
  class Element extends Node {
    constructor(link = false) { super(); this.link = link; }
    closest(selector) { return selector === "a" && this.link ? this : null; }
  }
  const inside = new Element();
  const outside = new Element();
  const menu = { open: false, contains: (target) => target === inside };
  const eventTarget = (prefix) => ({
    addEventListener: (name, handler) => { handlers[`${prefix}:${name}`] = handler; },
    removeEventListener: (name) => { delete handlers[`${prefix}:${name}`]; },
  });
  const component = loadPage(["app", "mobile-navigation-menu.tsx"], null, {
    react: {
      useRef: () => ({ current: menu }),
      useEffect: (effect) => { effects.push(effect); },
    },
    "next/navigation": { usePathname: () => pathname, useSearchParams: () => ({ toString: () => query }) },
  }, { document: eventTarget("document"), window: eventTarget("window"), Node, Element });
  let element = component({ summaryClassName: "summary", children: "Items" });
  effects[0]();
  const cleanup = effects[1]();
  menu.open = true;
  handlers["document:pointerdown"]({ target: inside });
  assert.equal(menu.open, true);
  handlers["document:pointerdown"]({ target: outside });
  assert.equal(menu.open, false);
  menu.open = true;
  element.props.onClick({ target: new Element(true), currentTarget: menu });
  assert.equal(menu.open, false);
  menu.open = true;
  element.props.onSubmit({ currentTarget: menu });
  assert.equal(menu.open, false);
  for (const event of ["popstate", "hashchange", "pageshow"]) {
    menu.open = true;
    handlers[`window:${event}`]();
    assert.equal(menu.open, false, event);
  }
  for (const route of [["/my-profile", ""], ["/my-profile", "tab=photos"]]) {
    [pathname, query] = route;
    menu.open = true;
    effects.length = 0;
    element = component({ summaryClassName: "summary", children: "Items" });
    effects[0]();
    assert.equal(menu.open, false);
  }
  cleanup();
  assert.equal(Object.keys(handlers).length, 0);
});

test("the shared layout provides localized footer navigation", async () => {
  const layout = loadPage(["app", "layout.tsx"], null, {
    "next/font/google": { Geist: () => ({ variable: "sans" }), Geist_Mono: () => ({ variable: "mono" }) },
    "./site-navigation": { default: () => null },
    "./site-visit-tracker": { default: () => null },
    "./account-activity-tracker": { default: () => null },
    "./account-time-zone": { default: () => null },
    "./current-theme": { default: () => null },
    "./global-family-feed": { default: () => null },
    "./globals.css": {},
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
    "@/lib/translations": { getTranslations: (language) => language === "es" ? loadLocale("es").es : loadLocale("en").en },
  });
  const tree = layout({ children: React.createElement("main", null, "Page content") });
  const footer = tree.props.children.props.children.at(-1);
  const suspense = footer.props.children;
  const english = renderToStaticMarkup(suspense.props.fallback);
  const spanish = renderToStaticMarkup(await suspense.props.children.type());
  assert.match(english, /aria-label="Footer navigation".*href="\/pricing".*Membership plans &amp; pricing.*href="\/help".*Help Center/);
  assert.match(spanish, /aria-label="Navegación del pie de página".*href="\/pricing".*Planes y precios de membresía.*href="\/help".*Centro de ayuda/);
});

test("Help Center presents current guides, limitations and support contact", async () => {
  const page = loadPage(["app", "help", "page.tsx"]);
  const html = renderToStaticMarkup(await page().props.children.type());
  for (const id of ["getting-started", "connected-lives", "legacy-tree", "honored-lives", "creating-moments", "photos-videos", "moments-in-the-making", "membership", "support", "ideas"]) {
    assert.match(html, new RegExp(`<section id="${id}"`));
    assert.match(html, new RegExp(`href="#${id}"`));
  }
  assert.equal((html.match(/Screenshot Coming Soon:/g) ?? []).length, 7);
  assert.match(html, /Screenshot Coming Soon: Adding a story, photo, video, or audio/);
  assert.match(html, /<details/);
  assert.match(html, /Searchable Only or Public/);
  assert.match(html, /choose Upload Profile Photo on My Profile[\s\S]*choose Save Photo/);
  assert.match(html, /select the family member this person is related to[\s\S]*Choose their relationship[\s\S]*first and last name/);
  assert.match(html, /Recognized relationships[\s\S]*position people in generations[\s\S]*Relationships to review/);
  assert.match(html, /Placeholders are not accounts/);
  assert.match(html, /not video uploads or contributor permissions/);
  assert.match(html, /a story, written message, photo, video, or audio; you can combine them/);
  assert.match(html, /one MP4, MOV, or M4V video and one MP3, M4A, or WAV audio file, each up to 100 MiB/);
  assert.match(html, /Photos, videos, and audio inherit these same checks/);
  assert.match(html, /New accounts start with Free Legacy\. Existing members can purchase paid plans through secure checkout/);
  assert.match(html, /href="\/pricing"/);
  assert.match(html, /href="mailto:NeverSayGoodbye.life@yahoo.com"/);
  assert.match(html, /After the transfer, the recipient cannot transfer that membership again/);
  assert.match(html, /href="\/forgot-password"/);
});

test("Spanish help preserves privacy, media and subscription guidance", async () => {
  const page = loadPage(["app", "help", "page.tsx"], null, {
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
    "@/lib/checkout-enabled": { isCheckoutEnabled: () => false },
  });
  const html = renderToStaticMarkup(await page().props.children.type());
  assert.match(html, /Centro de ayuda/);
  assert.match(html, /Los marcadores no son cuentas/);
  assert.match(html, /100 MiB/);
  assert.match(html, /Las compras de pago no están disponibles temporalmente/);
  assert.match(html, /no puede volver a transferir esa membresía/);
  assert.match(html, /No envíes tu contraseña/);
});

test("Legacy Forever members see plan information without purchase or upgrade prompts", async () => {
  const forever = renderToStaticMarkup(await loadPage(["app", "pricing", "page.tsx"], { membership: "legacy-forever" })());
  assert.match(forever, /Your account has Legacy Forever membership/);
  assert.match(forever, /Legacy Plus/);
  assert.match(forever, /Family Legacy/);
  assert.doesNotMatch(forever, /data-product=|Sign in to purchase|Choose the plan|upgrade|Need room/i);
  const free = renderToStaticMarkup(await loadPage(["app", "pricing", "page.tsx"], { membership: "free" })());
  for (const product of ["legacy-plus", "family-legacy", "legacy-forever", "more-moments-free"]) {
    assert.match(free, new RegExp(`data-product="${product}"`));
  }
  const guest = renderToStaticMarkup(await loadPage(["app", "pricing", "page.tsx"])());
  assert.match(guest, /Sign in to purchase/);
  assert.match(guest, /Create a Free Account/);
});

test("Spanish pricing preserves limits and suppresses purchase prompts for Forever accounts", async () => {
  const overrides = { "@/lib/request-language": { getRequestLanguage: async () => "es" } };
  const free = renderToStaticMarkup(await loadPage(["app", "pricing", "page.tsx"], { membership: "free" }, overrides)());
  assert.match(free, /Planes y precios de membresía/);
  assert.match(free, /25 fotos/);
  assert.match(free, /2,500 fotos/);
  assert.match(free, /Ilimitados Future Moment Makers™/);
  assert.match(free, /data-product="legacy-plus"/);
  const forever = renderToStaticMarkup(await loadPage(["app", "pricing", "page.tsx"], { membership: "legacy-forever" }, overrides)());
  assert.match(forever, /Tu cuenta tiene la membresía Legacy Forever/);
  assert.doesNotMatch(forever, /data-product=|Inicia sesión para comprar|Mejorar membresía/);
  const disabled = renderToStaticMarkup(await loadPage(["app", "pricing", "page.tsx"], null, {
    ...overrides, "@/lib/checkout-enabled": { isCheckoutEnabled: () => false },
  })());
  assert.match(disabled, /compras de pago no están disponibles temporalmente/i);
  assert.doesNotMatch(disabled, /data-product=|Inicia sesión para comprar/);
});

test("stopped checkout removes purchase actions and availability promises from pricing and help", async () => {
  const overrides = { "@/lib/checkout-enabled": { isCheckoutEnabled: () => false } };
  for (const user of [null, { membership: "free" }, { membership: "legacy-plus" }, { membership: "legacy-forever" }]) {
    const html = renderToStaticMarkup(await loadPage(["app", "pricing", "page.tsx"], user, overrides)());
    assert.match(html, /temporarily unavailable/);
    assert.doesNotMatch(html, /data-product=|Sign in to purchase|Create a free account to purchase|renew your membership at any time/i);
    assert.match(html, /Legacy Plus/);
  }
  const helpPage = loadPage(["app", "help", "page.tsx"], null, overrides);
  const help = renderToStaticMarkup(await helpPage().props.children.type());
  assert.match(help, /Paid purchases are temporarily unavailable/);
  assert.doesNotMatch(help, /Purchase after sign-in|purchase paid plans through secure checkout/i);
});

test("pricing preserves approved plans and exposes available purchase paths", async () => {
  const PricingPage = loadPage(["app", "pricing", "page.tsx"]);
  const html = renderToStaticMarkup(await PricingPage());
  for (const text of [
    "Free Legacy", "Free Forever", "Legacy Plus", "$4.99/month", "Family Legacy", "$7.99/month",
    "Most Popular", "Legacy Forever", "$299 One-Time", "5 Family-Shared Videos",
    "25 Photos", "10 Stories", "5 Audio Moments", "2 Cannot Open Until™ Messages",
    "50 Total Videos", "50 Audio Moments", "25 Cannot Open Until™ Messages",
    "250 Videos", "1,000 Videos",
    "Printable Legacy Tree™ PDF Export", "Successor Assignment",
  ]) assert.ok(html.includes(text), text);
  assert.match(html, /Existing grandfathered beta access is unchanged/);
  assert.match(html, /secure checkout/);
  assert.doesNotMatch(html, /Up to (5|10) Family Profiles/);
  assert.doesNotMatch(html, /Automatic Family Reminders/i);
  for (const text of ["2 Cannot Open Until™ Messages", "25 Cannot Open Until™ Messages"]) {
    assert.ok(!html.includes(`${text}<span class="text-slate-400"> (Coming Soon)</span>`), text);
  }
  assert.match(html, /Cannot Open Until™ access is currently limited to approved accounts/);
  assert.match(html, /Sunset Memories, Lavender Fields and Country Cottage Themes/);
  assert.match(html, /one-time transfer; the recipient cannot transfer again/);
  assert.match(html, /Cancel Anytime/);
  assert.match(html, /What Happens When I Cancel\?/);
  assert.match(html, /If Your Content Exceeds Free Legacy™ Limits/);
  assert.match(html, /Free Legacy™: \+10 Videos · \$2\.99 One-Time/);
  assert.match(html, /Legacy Plus™: \+25 Videos · \$4\.99 One-Time/);
  assert.match(html, /permanent video capacity to the purchasing account/);
  assert.match(html, /Memberships are billed securely through Stripe/);
  assert.equal((html.match(/id="membership-information-heading"/g) ?? []).length, 1);
  assert.equal((html.match(/id="more-moments"/g) ?? []).length, 1);
  assert.match(html, /will never delete preserved memories solely because a paid membership has ended/);
  assert.ok(!html.includes('Successor Assignment<span class="text-slate-400"> (Coming Soon)</span>'));
  assert.doesNotMatch(html, /Scheduled Message Delivery|Delayed Message Delivery|Future Message Delivery/i);
  for (const text of ["Track family dates and events with Family Calendar™", "Printable Legacy Tree™ PDF Export", "5 Audio Moments", "50 Audio Moments", "250 Audio Moments", "1,000 Audio Moments"]) {
    assert.ok(html.includes(text));
    assert.ok(!html.includes(`${text}<span class="text-slate-400"> (Coming Soon)</span>`));
  }
  assert.doesNotMatch(html, /Priority (Support|Preservation Services)|preferences can be saved|notifications not sent|audio uploads not available|delivery not available|unlocking not available/i);
  assert.doesNotMatch(html, /Personal Never Forget™ Calendar|Full Never Forget™ Family Calendar|Basic Legacy Tree™|Full Legacy Tree™|Legacy Tree™ Preview|Family Sharing &amp; Management|Legacy Vault Export|Expanded Preservation Storage|Future Theme Packs|Digital Executor Designation|Permanent Family Stewardship|Early Access to Premium|Custom milestone scheduling|Unlimited Future Deliveries|Birthday video delivery|Anniversary message delivery/i);
  assert.doesNotMatch(html, /Never Forget™ Family Calendar|Explore Family Calendar™/);
  assert.match(html, /href="\/signup"[^>]*>Create a Free Account/);
  assert.equal((html.match(/Create a Free Account/g) ?? []).length, 1);
  const [free, plus, family, forever] = planExports.membershipPlans;
  assert.deepEqual(JSON.parse(JSON.stringify([free, plus, family, forever].map((plan) => plan.features))), [
    [
      { text: "1 Moment Maker™ Profile" },
      { text: "Classic NSG Site Theme" },
      { text: "5 Family-Shared Videos" },
      { text: "25 Photos" },
      { text: "10 Stories" },
      { text: "5 Audio Moments" },
      { text: "2 Cannot Open Until™ Messages" },
      { text: "Build and grow your Legacy Tree™" },
      { text: "3 Future Moment Makers™" },
      { text: "Printable Legacy Tree™ PDF Export" },
      { text: "Stay connected through Connected Lives™" },
      { text: "Share Moments with family only" },
      { text: "Track family dates and events with Family Calendar™" },
    ],
    [
      { text: "Everything in Free Legacy plus:" },
      { text: "Evergreen Legacy and Ocean Breeze Themes" },
      { text: "50 Total Videos" },
      { text: "500 Photos" },
      { text: "500 Stories" },
      { text: "50 Audio Moments" },
      { text: "10 Future Moment Makers™" },
      { text: "25 Cannot Open Until™ Messages" },
    ],
    [
      { text: "Everything in Legacy Plus plus:" },
      { text: "Sunset Memories, Lavender Fields and Country Cottage Themes" },
      { text: "250 Videos" },
      { text: "2,500 Photos" },
      { text: "2,500 Stories" },
      { text: "250 Audio Moments" },
      { text: "25 Future Moment Makers™" },
    ],
    [
      { text: "Everything in Family Legacy plus:" },
      { text: "1,000 Videos" },
      { text: "10,000 Photos" },
      { text: "10,000 Stories" },
      { text: "1,000 Audio Moments" },
      { text: "Unlimited Future Moment Makers™" },
      { text: "Successor Assignment (one-time transfer; the recipient cannot transfer again)" },
    ],
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify([free.limits, plus.limits, family.limits, forever.limits])), [
    { themes: ["classic"], videos: { kind: "total", total: 5 }, photos: 25, stories: 10, audioMoments: 5, futureMomentMakers: 3, cannotOpenUntil: 2, successorAssignment: false },
    { themes: ["classic", "evergreen", "ocean"], videos: { kind: "total", total: 50 }, photos: 500, stories: 500, audioMoments: 50, futureMomentMakers: 10, cannotOpenUntil: 25, successorAssignment: false },
    { themes: ["classic", "evergreen", "ocean", "sunset", "lavender", "cottage"], videos: { kind: "total", total: 250 }, photos: 2500, stories: 2500, audioMoments: 250, futureMomentMakers: 25, cannotOpenUntil: 25, successorAssignment: false },
    { themes: ["classic", "evergreen", "ocean", "sunset", "lavender", "cottage"], videos: { kind: "total", total: 1000 }, photos: 10000, stories: 10000, audioMoments: 1000, futureMomentMakers: null, cannotOpenUntil: 25, successorAssignment: true },
  ]);
});

test("Legacy Frame describes delayed opening under the Cannot Open Until brand", async () => {
  const page = loadPage(["app", "legacy-frame", "page.tsx"], null, {
    "./waitlist": { default: () => null },
  });
  const html = renderToStaticMarkup(await page().props.children.type());
  assert.match(html, /Cannot Open Until™ Moments/);
  assert.doesNotMatch(html, /Cannot Open Until™ Deliveries/);
});

test("Spanish Legacy Frame preserves availability wording", async () => {
  const page = loadPage(["app", "legacy-frame", "page.tsx"], null, {
    "./waitlist": { default: () => null },
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
  });
  const html = renderToStaticMarkup(await page().props.children.type());
  assert.match(html, /¿Qué aparece en el marco\?/);
  assert.match(html, /Momentos Cannot Open Until™/);
  assert.match(html, /Disponible en varios tamaños y acabados/);
});

test("signup starts with Free Legacy and explains paid plans are available after signup", () => {
  const Signup = loadPage(["app", "signup", "signup-form.tsx"], null, {
    react: {
      ...React,
      useActionState: () => [{}, () => {}, false],
      useState: (initial) => [initial, () => {}],
    },
    "@/app/actions/auth": { signupAction: () => {} },
    "@/app/searchability-warning": { default: () => null },
  });
  const html = renderToStaticMarkup(React.createElement(Signup, { checkoutEnabled: true, language: "en" }));
  assert.match(html, /href="\/pricing"/);
  const inputs = [...html.matchAll(/<input\b[^>]*>/g)].map((match) => match[0]);
  const free = inputs.find((input) => input.includes('name="membership"') && input.includes('value="free"'));
  assert.ok(free);
  assert.match(free, /checked=""/);
  assert.doesNotMatch(free, /disabled=""/);
  for (const id of ["legacy-plus", "family-legacy", "legacy-forever"]) {
    const input = inputs.find((item) => item.includes('name="membership"') && item.includes(`value="${id}"`));
    assert.ok(input, id);
    assert.match(input, /disabled=""/);
  }
  assert.match(html, /purchase a paid plan after signing in/);
  assert.match(html, /Available after signup/);
  assert.doesNotMatch(html, /Paid plans are coming soon/);
  const stopped = renderToStaticMarkup(React.createElement(Signup, { checkoutEnabled: false, language: "en" }));
  assert.match(stopped, /Paid purchases are temporarily unavailable/);
  assert.doesNotMatch(stopped, /purchase a paid plan after signing in|Available after signup/);
  const spanish = renderToStaticMarkup(React.createElement(Signup, { checkoutEnabled: false, language: "es" }));
  assert.match(spanish, /Información de la cuenta/);
  assert.match(spanish, /Las compras de pago no están disponibles temporalmente/);
  assert.match(spanish, /Tu año de nacimiento permanece privado/);
  assert.match(spanish, /Gratis para siempre/);
});

test("signup page passes the server checkout setting to the form", async () => {
  for (const enabled of [false, true]) {
    const form = () => null;
    const page = loadPage(["app", "signup", "page.tsx"], null, {
      "next/navigation": { redirect: () => { throw new Error("Unexpected redirect"); } },
      "@/lib/checkout-enabled": { isCheckoutEnabled: () => enabled },
      "./signup-form": { default: form },
    });
    const element = await page();
    assert.equal(element.type, form);
    assert.equal(element.props.checkoutEnabled, enabled);
    assert.equal(element.props.language, "en");
  }
});

test("password visibility controls toggle without submitting or changing the entered value", () => {
  let visible = false;
  const PasswordInput = loadPage(["app", "password-input.tsx"], null, {
    react: { useState: () => [visible, (update) => { visible = update(visible); }] },
  });
  const props = { id: "confirm-password", name: "confirmPassword", visibilityLabel: "confirm password", value: "example" };
  let element = PasswordInput(props);
  let [input, button] = element.props.children;
  assert.equal(input.props.type, "password");
  assert.equal(input.props.value, "example");
  assert.equal(button.props.type, "button");
  assert.equal(button.props["aria-label"], "Show confirm password");
  assert.equal(button.props["aria-controls"], "confirm-password");
  button.props.onClick();
  element = PasswordInput(props);
  [input, button] = element.props.children;
  assert.equal(input.props.type, "text");
  assert.equal(input.props.value, "example");
  assert.equal(button.props["aria-label"], "Hide confirm password");
  button.props.onClick();
  assert.equal(PasswordInput(props).props.children[0].props.type, "password");
});

test("authentication forms expose a separate visibility control for each password", () => {
  const PasswordInput = loadPage(["app", "password-input.tsx"]);
  const react = {
    ...React,
    useActionState: () => [{}, () => {}, false],
    useState: (initial) => [initial === null ? "test-token" : initial, () => {}],
    useEffect: () => {},
    useRef: () => ({ current: false }),
  };
  const shared = { react, "@/app/password-input": { default: PasswordInput } };
  const forms = [
    {
      file: ["app", "login", "login-form.tsx"],
      dependencies: { "@/app/actions/auth": { loginAction: () => {} } },
      fields: [["login-password", "current-password", "password"]],
    },
    {
      file: ["app", "signup", "signup-form.tsx"],
      dependencies: { "@/app/actions/auth": { signupAction: () => {} }, "@/app/searchability-warning": { default: () => null } },
      fields: [["password", "new-password", "password"], ["confirm-password", "new-password", "confirm password"]],
    },
    {
      file: ["app", "reset-password", "reset-form.tsx"],
      dependencies: { "@/app/actions/account-recovery": { resetPassword: () => {} }, "@/app/account-recovery/recovery-shell": { default: ({ children }) => children } },
      fields: [["new-password", "new-password", "new password"], ["confirm-password", "new-password", "confirm password"]],
    },
  ];
  for (const { file, dependencies, fields } of forms) {
    const form = loadPage(file, null, { ...shared, ...dependencies });
    const html = renderToStaticMarkup(React.createElement(form, { language: "en" }));
    for (const [id, autocomplete, label] of fields) {
      assert.match(html, new RegExp(`<input[^>]*autoComplete="${autocomplete}"[^>]*id="${id}"[^>]*type="password"`));
      assert.match(html, new RegExp(`<button[^>]*type="button"[^>]*aria-label="Show ${label}"[^>]*aria-controls="${id}"`));
    }
  }
});

async function renderOffers(overrides = {}) {
  const page = loadPage(["app", "what-nsg-offers", "page.tsx"], null, overrides);
  return renderToStaticMarkup(await page().props.children.type());
}

test("the discovery showcase link opens John's profile without the message fragment", async () => {
  const html = await renderOffers();
  assert.match(html, /<a href="\/profile-preview"[^>]*>View Profile<\/a>/);
  assert.doesNotMatch(html, /profile-preview#first-message/);
});

test("the Family Calendar spotlight appears on discovery instead of pricing", async () => {
  const html = await renderOffers();
  const section = html.match(/<section\b[^>]*>[\s\S]*?<\/section>/g)
    ?.find((item) => item.includes("Never Forget™ Family Calendar"));
  assert.ok(section);
  assert.match(section, /Keep track of shared birthdays, anniversaries, graduations, and family milestones\./);
  assert.match(section, /<a href="\/family-calendar"[^>]*>Explore Family Calendar™<\/a>/);
});

test("the discovery page preserves the promotional video and Moment Makers section", async () => {
  const html = await renderOffers({
    "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) },
  });
  assert.match(html, /<h1[^>]*>What NSG Offers<\/h1>/);
  assert.match(html, /❤️ A Message For The Future/);
  assert.match(html, /Imagine recording a message today that your child won&#x27;t open until they turn 18/);
  assert.match(html, /data-video-player="true"/);
  assert.match(html, /Cannot Open Until™<\/h3><p[^>]*>\(NSG Time Capsule\)/);
  assert.match(html, /❤️ Meet Our Moment Makers™/);
  assert.match(html, /Discover the stories, memories, and legacies being preserved by families in the Never Say Goodbye™ community/);
  assert.match(html, /Featured Moment Maker[\s\S]*mature-man-portrait\.jpg[\s\S]*John Michael Doe[\s\S]*href="\/profile-preview"[\s\S]*Featured This Week/);
  assert.ok(html.indexOf("A Message For The Future") < html.indexOf("Meet Our Moment Makers™"));
  assert.doesNotMatch(html, />Moment Maker Profile<|>This Week&#x27;s Moment Makers™</);
});

test("promotional video offers a user-initiated player with native controls and no preload", () => {
  const video = loadPage(["app", "homepage-video.tsx"]);
  const html = renderToStaticMarkup(React.createElement(video, { language: "en" }));
  const videoTag = html.match(/<video\b[^>]*>/)?.[0];
  assert.ok(videoTag);
  assert.match(videoTag, /controls=""/);
  assert.match(videoTag, /preload="none"/);
  assert.doesNotMatch(videoTag, /autoplay/i);
  assert.match(html, /src="\/videos\/never-say-goodbye-ad\.mp4"/);
  assert.match(html, /aria-label="Play A Message For The Future"/);
});

test("promotional video reports playback failures", async () => {
  const updates = [];
  const errors = [];
  const player = loadPage(["app", "homepage-video.tsx"], null, {
    react: {
      useRef: () => ({ current: { play: async () => { throw new Error("Playback failed"); } } }),
      useState: (initial) => [initial, (value) => updates.push(value)],
    },
  }, { console: { error: (...args) => errors.push(args) } });
  const container = player({ language: "en" }).props.children[0];
  const playButton = React.Children.toArray(container.props.children).find((child) =>
    React.isValidElement(child) && child.type === "button");
  assert.ok(playButton);
  await playButton.props.onClick();
  assert.ok(updates.includes("The video could not be played. Please try again."));
  assert.equal(errors.length, 1);
});

test("How It Works keeps its existing cards and adds Stop Making Notes", async () => {
  const html = await renderOffers();
  const section = html.match(/<section\b[^>]*>[\s\S]*?<\/section>/g)
    ?.find((item) => item.includes("How It Works"));
  assert.ok(section);
  const cards = [...section.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)].map(([card]) => card);
  assert.equal(cards.length, 6);
  for (const [index, title] of [
    "Record Your Story", "Leave Messages", "Protect Private Memories", "Deliver Comfort",
  ].entries()) {
    assert.ok(cards[index].includes(title));
  }
  assert.match(cards[4], /❤️ Connected, Even When You&#x27;re Not/);
  assert.match(cards[4], /<p[^>]*>Schedules, school, time zones, and responsibilities make conversations difficult\.<\/p><p[^>]*>Life gets busy\.<\/p><p[^>]*>Family shouldn&#x27;t have to wait\.<\/p>/);
  assert.match(cards[5], />06<\/span>/);
  assert.match(cards[5], /🎂 Stop Making Notes/);
  assert.match(cards[5], /Birthdays, anniversaries, and milestones are important, but shouldn&#x27;t be another thing to remember\./);
  assert.match(cards[5], /Never Say Goodbye helps you remember the moments that matter\./);
});

test("discovery feature cards explain each feature and retain their links", async () => {
  const html = await renderOffers();
  const section = html.match(/<section id="features"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  const cards = [...section.matchAll(/<a href="([^"]+)"[^>]*><h3[^>]*>([^<]+)<\/h3><p[^>]*>([^<]+)<\/p><\/a>/g)];
  assert.deepEqual(cards.map(([, href, title, description]) => [href, title, description]), [
    ["/connected-lives", "Connected Lives™", "Build meaningful connections with family, friends, mentors, and the people who matter most."],
    ["/legacy-tree", "Legacy Tree™", "Preserve family relationships across generations and keep your story connected."],
    ["/future-moment-maker", "Future Moment Makers™", "Create moments today for children, grandchildren, and family members whose stories are still unfolding."],
    ["/create-moment/cannot-open-until", "Cannot Open Until™", "Create a Moment for a recipient to open at a chosen future time."],
  ]);
});

test("discovery content and video controls render in Spanish", async () => {
  const html = await renderOffers({ "@/lib/request-language": { getRequestLanguage: async () => "es" } });
  assert.match(html, /Lo que ofrece NSG/);
  assert.match(html, /acceso está limitado a cuentas aprobadas/);
  assert.match(html, /href="\/connected-lives"/);
  const video = loadPage(["app", "homepage-video.tsx"]);
  const player = renderToStaticMarkup(React.createElement(video, { language: "es" }));
  assert.match(player, /aria-label="Reproducir Un mensaje para el futuro"/);
});

test("Cannot Open Until copy describes the feature and explains restricted access where needed", async () => {
  for (const page of [["app", "about", "page.tsx"], ["app", "what-nsg-offers", "page.tsx"], ["app", "help", "page.tsx"]]) {
    const component = loadPage(page);
    const result = component();
    const html = renderToStaticMarkup(result.type === React.Suspense ? await result.props.children.type() : result);
    assert.doesNotMatch(html, /Timed unlocking and delivery are not yet available|Cannot Open Until™ unlocks.*not yet available/);
    assert.match(html, /access is currently limited to approved accounts/i);
  }
  const page = loadPage(["app", "create-moment", "page.tsx"], null, {
    "@/lib/auth": { requireUser: async () => ({ id: "viewer" }) },
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: (id) => id === "viewer" },
  });
  const enabled = renderToStaticMarkup(await page());
  assert.match(enabled, /Create a Moment for a recipient to open at a chosen future time/);
  assert.doesNotMatch(enabled, /currently limited to approved accounts/);
  const restrictedPage = loadPage(["app", "create-moment", "page.tsx"], null, {
    "@/lib/auth": { requireUser: async () => ({ id: "viewer" }) },
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
  });
  const restricted = renderToStaticMarkup(await restrictedPage());
  assert.match(restricted, /Timed opening and recipient access are currently limited to approved accounts/);
});

test("About and sign-in content render in the requested language", async () => {
  const about = loadPage(["app", "about", "page.tsx"], null, {
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
  });
  const html = renderToStaticMarkup(await about().props.children.type());
  assert.match(html, /lang="es"/);
  assert.match(html, /Por qué existimos/);
  assert.match(html, /La mayoría son maravillosamente ordinaries\./);
  assert.match(html, /Crea un momento para que un destinatario lo abra en una fecha futura elegida\./);
  assert.doesNotMatch(html, /acceso está limitado a cuentas aprobadas/);
  const Login = loadPage(["app", "login", "login-form.tsx"], null, {
    react: { ...React, useActionState: () => [{}, () => {}, false] },
    "@/app/actions/auth": { loginAction: () => {} },
  });
  const login = renderToStaticMarkup(React.createElement(Login, { language: "es" }));
  assert.match(login, /Inicia sesión en tu historia/);
  assert.match(login, /Nombre de usuario/);
});

test("Cannot Open Until creation route requires authentication and opens the correct editor", async () => {
  const editor = () => null;
  const route = ["app", "create-moment", "cannot-open-until", "page.tsx"];
  const authenticatedPage = loadPage(route, null, {
    "@/lib/auth": { requireUser: async () => ({ id: "viewer" }) },
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: (id) => id === "viewer" },
    "../moment-editor": { default: editor },
  });
  const element = await authenticatedPage();
  assert.equal(element.type, editor);
  assert.equal(element.props.kind, "cannot-open-until");
  assert.equal(element.props.timeCapsuleEnabled, true);

  const guestPage = loadPage(route, null, {
    "@/lib/auth": { requireUser: async () => { throw new Error("redirect to login"); } },
    "@/lib/cannot-open-until": { cannotOpenUntilEnabled: () => false },
    "../moment-editor": { default: editor },
  });
  await assert.rejects(guestPage(), /redirect to login/);
});

test("homepage and showcase footers link the site name to the homepage", async () => {
  for (const relativePath of [["app", "page.tsx"], ["app", "profile-preview", "page.tsx"]]) {
    const component = loadPage(relativePath);
    const result = component();
    const html = renderToStaticMarkup(result.type === React.Suspense ? await result.props.children.type() : result);
    assert.match(html, /<footer\b[^>]*>[\s\S]*?<a href="\/"[^>]*>Never Say Goodbye<\/a>[\s\S]*?<\/footer>/);
  }
});

test("the showcase tree link targets John's tree, not the viewer's tree", () => {
  const html = renderPage(["app", "profile-preview", "page.tsx"]);
  assert.match(html, /<a href="\/profile-preview#family-tree-heading"[^>]*>🌳 View Legacy Tree™<\/a>/);
  assert.match(html, /<h2 id="family-tree-heading"[^>]*>John&#x27;s Legacy Tree™<\/h2>/);
  assert.doesNotMatch(html, /href="\/legacy-tree(?:[?#][^"]*)?"/);
});

test("showcase labels fictional tree and visited profiles", () => {
  const html = renderPage(["app", "profile-preview", "page.tsx"]);
  assert.match(html, /Illustrative example: actual Legacy Trees show membership, not inferred generations/);
  assert.match(html, />Frequently Visited<\/h2>/);
  assert.match(html, /A fictional example of a shortcut/);
  assert.doesNotMatch(html, /Most Visited/);
});

test("showcase distinguishes future profiles and links only Debbie's example", () => {
  const html = renderPage(["app", "profile-preview", "page.tsx"]);
  const section = html.match(/<section aria-labelledby="future-makers-heading"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(section, /These fictional profiles illustrate reserved places/);
  assert.match(section, /Only Debbie&#x27;s example has a detail page/);
  for (const name of ["A Future Grandchild", "Another Future Grandchild", "Future Godchild"]) {
    assert.match(section, new RegExp(`>${name}</p>`));
  }
  assert.doesNotMatch(section, /Future Grandchild [12]/);
  assert.match(section, /href="\/future-moment-maker"[^>]*>Explore Debbie&#x27;s example<\/a>/);
  assert.equal((section.match(/<a\b/g) ?? []).length, 1);
});

test("Debbie's example is labeled fictional and links back to John's showcase", async () => {
  const page = loadPage(["app", "future-moment-maker", "page.tsx"]);
  const html = renderToStaticMarkup(await page().props.children.type());
  assert.match(html, /Fictional example profile/);
  assert.match(html, /href="\/profile-preview#future-makers-heading"[^>]*>Return to John&#x27;s showcase<\/a>/);
  assert.match(html, /add one to a Legacy Tree™ or create one while publishing a Future Moment Maker™ moment/);
  assert.doesNotMatch(html, /When a Moment Maker creates a Cannot Open Until/);
  assert.match(html, /href="\/james-doe"[^>]*>James Michael Doe<\/a>/);
});

test("Debbie's fictional example supports Spanish without changing its links", async () => {
  const page = loadPage(["app", "future-moment-maker", "page.tsx"], null, {
    "@/lib/request-language": { getRequestLanguage: async () => "es" },
  });
  const html = renderToStaticMarkup(await page().props.children.type());
  assert.match(html, /Perfil de ejemplo ficticio/);
  assert.match(html, /Esperando ser reclamado/);
  assert.match(html, /12 de junio de 2041/);
  assert.match(html, /href="\/james-doe"[^>]*>James Michael Doe<\/a>/);
  assert.match(html, /href="\/profile-preview#future-makers-heading"/);
});

test("family traditions displays a local, described image instead of a placeholder", () => {
  const page = loadPage(
    ["app", "profile-preview", "page.tsx"],
    null,
    { "next/image": { default: ({ src, alt }) => React.createElement("img", { src, alt }) } },
  );
  const html = renderToStaticMarkup(React.createElement(page));
  const card = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g)
    ?.find((article) => article.includes("Family Traditions I Carry On"));
  assert.ok(card);
  assert.match(card, /src="\/images\/family-traditions\.jpg"/);
  assert.match(card, /alt="An illustrative photo of a multigenerational family sharing a meal at a table"/);
  assert.doesNotMatch(card, /Photo coming soon/);
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  assert.ok(fs.statSync(path.join(root, "public", "images", "family-traditions.jpg")).size > 0);
});

test("first message does not display a placeholder for nonexistent audio", () => {
  const html = renderPage(["app", "profile-preview", "first-message.tsx"]);
  assert.match(html, /John&#x27;s First Message/);
  assert.doesNotMatch(html, /Audio Coming Soon|This example does not have a recording yet|Duration:/);
});

test("Escape closes a protected moment and clears its entered code and error", () => {
  const state = [true, "wrong", true, false];
  let stateIndex = 0;
  let listener;
  let cleanup;
  const window = {
    addEventListener(type, handler) {
      assert.equal(type, "keydown");
      listener = handler;
    },
    removeEventListener(type, handler) {
      assert.equal(type, "keydown");
      assert.equal(handler, listener);
      listener = undefined;
    },
  };
  const hooks = {
    useState() {
      const index = stateIndex++;
      return [state[index], (value) => { state[index] = value; }];
    },
    useCallback(callback) { return callback; },
    useEffect(effect) { cleanup = effect(); },
  };
  const component = loadPage(
    ["app", "profile-preview", "protected-moment.tsx"],
    null,
    { react: hooks },
    { window },
  );
  component({ title: "Example" });
  listener({ key: "Enter" });
  assert.deepEqual(state, [true, "wrong", true, false]);
  listener({ key: "Escape" });
  assert.deepEqual(state, [false, "", false, false]);
  cleanup();
  assert.equal(listener, undefined);
});
