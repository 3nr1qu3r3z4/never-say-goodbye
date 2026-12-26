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

test("Lesson 2 matches bilingual questions and links to real workflows", () => {
  for (const [id, english, spanish] of [
    ["photo", "How do I add a photo?", "¿Cómo agrego una foto?"],
    ["video", "How do I upload a video?", "¿Cómo subo un video?"],
    ["audio", "How do I add an audio recording?", "¿Cómo agrego una grabación de audio?"],
    ["story", "How do I write a caption?", "¿Cómo escribo una descripción?"],
    ["drafts", "How do I save a draft?", "¿Cómo guardo un borrador?"],
    ["editMoment", "How do I edit a Shared Moment?", "¿Cómo edito un Momento compartido?"],
    ["editPersonalMoment", "How do I edit a Personal Moment?", "¿Cómo edito un Momento personal?"],
    ["deleteMoment", "How do I delete a Shared Moment?", "¿Cómo elimino un Momento compartido?"],
    ["deleteOwnMoment", "How do I delete my Personal Moment?", "¿Cómo elimino mi Momento personal?"],
    ["connectedSharing", "How do I share with Connected Lives?", "¿Cómo comparto con una conexión?"],
    ["connectedSharing", "How do I send a Personal Moment to family?", "¿Cómo envío un momento personal a mi familia?"],
    ["audience", "How do I share a moment with family?", "¿Cómo comparto un momento con mi familia?"],
    ["audience", "How do I select the audience?", "¿Cómo elijo la audiencia?"],
    ["createSharedMoment", "How do I create a Shared Moment?", "¿Cómo creo un Momento compartido?"],
    ["sharedMoments", "What are Shared Moments?", "¿Qué son los Momentos compartidos?"],
    ["momentsForUs", "What is Moments for Us?", "¿Qué es Moments for Us?"],
    ["muteContributor", "How do I mute a contributor?", "¿Cómo silencio a una persona?"],
    ["unmuteContributor", "How do I unmute someone?", "¿Cómo dejo de silenciar a alguien?"],
    ["moments", "Where are my Personal Moments?", "¿Dónde están mis momentos personales?"],
    ["moments", "Where do I find previously created Moments?", "¿Dónde encuentro mis momentos anteriores?"],
  ]) {
    for (const question of [english, spanish]) assert.equal(academy.findAcademyLesson(question, "/dashboard"), id, question);
    const lesson = academy.academyLessons[id];
    for (const language of ["en", "es"]) {
      for (const field of ["title", "purpose", "requirements", "troubleshooting", "link"]) assert.ok(lesson[language][field], `${id}.${language}.${field}`);
      assert.ok(lesson[language].steps.length > 0);
    }
    assert.ok(fs.existsSync(path.join(root, "app", ...lesson.href.split("#")[0].slice(1).split("/"), "page.tsx")), id);
  }
  assert.equal(academy.findAcademyLesson("How do I add my profile photo?", "/dashboard"), "profile");
  assert.equal(academy.findAcademyLesson("How do I upload a Cannot Open Until video?", "/dashboard"), null);
  assert.equal(academy.findAcademyLesson("What is a video game?", "/dashboard"), null);
  assert.match(academy.academyLessons.audience.en.requirements, /only to Family Only/);
  assert.match(academy.academyLessons.story.en.troubleshooting, /does not offer a separate media-caption/);
  assert.match(academy.academyLessons.audio.en.troubleshooting, /does not record audio/);
});

test("Lesson 3 matches preservation questions in both languages and links to existing pages", () => {
  for (const [id, english, spanish] of [
    ["legacyContent", "How do I preserve my legacy memories?", "¿Cómo conservo los recuerdos de mi legado?"],
    ["legacyTree", "Where is my family tree?", "¿Dónde está mi árbol genealógico?"],
    ["treeAdd", "How do I add a family member to my Legacy Tree?", "¿Cómo agrego un familiar a mi árbol familiar?"],
    ["treeAdd", "What is a family placeholder?", "¿Qué es un familiar sin cuenta?"],
    ["treeEdit", "How do I edit dates in the family tree?", "¿Cómo edito las fechas del árbol familiar?"],
    ["familyConnections", "How do I edit my family connection?", "¿Cómo edito mi conexión familiar?"],
    ["honoredLife", "How do I create an Honored Life?", "¿Cómo creo un Honored Life?"],
    ["honoredLife", "How do I create an Honored Life in my family tree?", "¿Cómo creo un Honored Life en mi árbol familiar?"],
    ["honoredManage", "How do I edit an Honored Life?", "¿Cómo edito un Honored Life?"],
    ["honoredManage", "How do I add a story to an Honored Life?", "¿Cómo agrego una historia a un Honored Life?"],
    ["capsuleCreate", "How do I create a time capsule?", "¿Cómo creo una cápsula del tiempo?"],
    ["capsuleCreate", "How do I select a recipient for a Cannot Open Until Moment?", "¿Cómo elijo destinatario para Cannot Open Until?"],
    ["capsuleManage", "Where do I find my time capsules?", "¿Dónde encuentro mis cápsulas del tiempo?"],
    ["capsuleAccess", "How do I receive a time capsule?", "¿Cómo recibo una cápsula del tiempo?"],
    ["legacyPrivacy", "Who can see my legacy?", "¿Quién puede ver mi legado?"],
    ["membershipExpiry", "What happens when my membership expires?", "¿Qué pasa cuando termina mi membresía?"],
  ]) {
    for (const question of [english, spanish]) assert.equal(academy.findAcademyLesson(question, "/dashboard"), id, question);
    const lesson = academy.academyLessons[id];
    for (const language of ["en", "es"]) {
      for (const field of ["title", "purpose", "requirements", "troubleshooting", "link"]) assert.ok(lesson[language][field], `${id}.${language}.${field}`);
      assert.ok(lesson[language].steps.length > 0);
    }
    assert.ok(fs.existsSync(path.join(root, "app", ...lesson.href.split("#")[0].slice(1).split("/"), "page.tsx")), id);
  }
});

test("Lesson 3 preserves real access, release and membership restrictions", () => {
  assert.match(academy.academyLessons.treeAdd.en.troubleshooting, /does not create a Connected Lives connection/);
  assert.match(academy.academyLessons.treeEdit.en.troubleshooting, /does not offer a general edit button/);
  assert.match(academy.academyLessons.honoredLife.en.requirements, /owner or administrator/);
  assert.match(academy.academyLessons.honoredManage.en.requirements, /Only the contributor can edit/);
  assert.match(academy.academyLessons.capsuleCreate.en.requirements, /approved accounts/);
  assert.match(academy.academyLessons.capsuleCreate.en.steps.join(" "), /delay starts when you send/);
  assert.match(academy.academyLessons.capsuleManage.en.steps.join(" "), /permanently read-only/);
  assert.match(academy.academyLessons.capsuleAccess.en.steps.join(" "), /confirm your identity/);
  assert.match(academy.academyLessons.membershipExpiry.en.purpose, /does not automatically delete/);
  assert.match(academy.academyLessons.membershipExpiry.en.requirements, /permissions/);
  assert.equal(academy.findAcademyLesson("How do I create a Cannot Open Until video?", "/dashboard"), null);
  assert.equal(academy.findAcademyLesson("Where is my profile?", "/legacy-tree"), "profile");
  assert.equal(academy.findAcademyLesson("help", "/legacy-tree"), "legacyTree");
  assert.equal(academy.findAcademyLesson("ayuda", "/honored-lives"), "honoredManage");
  assert.equal(academy.findAcademyLesson("help", "/cannot-open-until/inbox"), "capsuleAccess");
  assert.equal(academy.findAcademyLesson("help", "/cannot-open-until"), "capsuleManage");
  assert.equal(academy.findAcademyLesson("help", "/create-moment/cannot-open-until"), "capsuleCreate");
});

test("Lesson 4 matches bilingual family questions and uses real routes", () => {
  for (const [id, english, spanish] of [
    ["connectionsOverview", "Where are my Connected Lives?", "¿Dónde está Connected Lives?"],
    ["connectionsOverview", "What are family relationships?", "¿Cuáles son las relaciones familiares?"],
    ["connectionRequest", "How do I send a connection request?", "¿Cómo envío una solicitud de conexión?"],
    ["connectionResponse", "How do I accept a connection request?", "¿Cómo acepto una solicitud de conexión?"],
    ["inviteFamily", "How do I invite family?", "¿Cómo invito a mi familia?"],
    ["manageInvitations", "Where are my pending invitations?", "¿Dónde están mis invitaciones pendientes?"],
    ["respondInvitation", "How do I accept an invitation?", "¿Cómo acepto una invitación?"],
    ["familyCalendar", "Where is my Family Calendar?", "¿Dónde está mi calendario familiar?"],
    ["calendarEvent", "How do I add an event to the family calendar?", "¿Cómo agrego un evento al calendario familiar?"],
    ["calendarBirthday", "How do I add a birthday?", "¿Cómo agrego un cumpleaños?"],
    ["calendarAnniversary", "How do I add an anniversary?", "¿Cómo agrego un aniversario?"],
    ["calendarSharing", "How do I share my birthday?", "¿Cómo comparto mi cumpleaños?"],
    ["calendarManage", "How do I edit a calendar event?", "¿Cómo edito un evento del calendario?"],
    ["calendarReminders", "How do birthday reminders work?", "¿Cómo funcionan los recordatorios de cumpleaños?"],
    ["calendarReminders", "Why are birthday notifications missing?", "¿Por qué faltan las notificaciones de cumpleaños?"],
    ["notificationPreferences", "Where are notification settings?", "¿Dónde están los ajustes de notificaciones?"],
    ["familyActivity", "Where are my family notifications?", "¿Dónde están mis notificaciones familiares?"],
    ["familyPrivacy", "Who can see private family content?", "¿Quién puede ver el contenido privado familiar?"],
  ]) {
    for (const question of [english, spanish]) assert.equal(academy.findAcademyLesson(question, "/dashboard"), id, question);
    const lesson = academy.academyLessons[id];
    for (const language of ["en", "es"]) {
      for (const field of ["title", "purpose", "requirements", "troubleshooting", "link"]) assert.ok(lesson[language][field], `${id}.${language}.${field}`);
      assert.ok(lesson[language].steps.length > 0);
    }
    assert.ok(fs.existsSync(path.join(root, "app", ...lesson.href.split("#")[0].slice(1).split("/"), "page.tsx")), id);
  }
});

test("Lesson 4 states actual reminder, calendar and invitation limitations", () => {
  for (const language of ["en", "es"]) {
    assert.match(academy.academyLessons.calendarReminders[language].requirements, language === "en" ? /not sent yet/ : /aún no se envían/);
    assert.match(academy.academyLessons.notificationPreferences[language].requirements, language === "en" ? /not enabled yet/ : /aún no están activados/);
    assert.match(academy.academyLessons.calendarManage[language].troubleshooting, language === "en" ? /no edit or delete control/ : /no tienen controles para editarlos o eliminarlos/);
    assert.match(academy.academyLessons.inviteFamily[language].requirements, language === "en" ? /not an automatic tree membership/ : /no una membresía automática del árbol/);
  }
  assert.match(academy.academyLessons.calendarAnniversary.en.requirements, /both people.*same tree.*share their anniversaries/);
  assert.match(academy.academyLessons.familyPrivacy.en.steps.join(" "), /Family Only.*shared family tree/);
  assert.equal(academy.findAcademyLesson("How do I share a moment with family?", "/family-calendar"), "audience");
  assert.equal(academy.findAcademyLesson("Where is my profile?", "/family-calendar"), "profile");
  assert.equal(academy.findAcademyLesson("Remind me to buy groceries", "/dashboard"), null);
  assert.equal(academy.findAcademyLesson("help", "/connected-lives"), "connectionsOverview");
  assert.equal(academy.findAcademyLesson("ayuda", "/email-preferences"), "notificationPreferences");
});

test("Lesson 5 matches bilingual account and support questions and links to real routes", () => {
  for (const [id, english, spanish] of [
    ["accountDeletion", "How do I delete my account?", "¿Cómo elimino mi cuenta?"],
    ["accountDeactivation", "How can I deactivate my account?", "¿Cómo desactivo mi cuenta?"],
    ["usernameRecovery", "I forgot my username", "Olvidé mi nombre de usuario"],
    ["accountRecovery", "How do I recover my account?", "¿Cómo recupero mi cuenta?"],
    ["accountRecovery", "I can't access my account", "No puedo acceder a mi cuenta"],
    ["accountRestrictions", "Why is my account suspended?", "¿Por qué está suspendida mi cuenta?"],
    ["accountEmail", "How do I change my account email?", "¿Cómo cambio el correo de mi cuenta?"],
    ["moreMoments", "What is More Moments?", "¿Qué es More Moments?"],
    ["contactSupport", "How do I contact support?", "¿Cómo contacto con soporte?"],
    ["mediaHelp", "Why can't I upload my video?", "¿Por qué no puedo subir mi video?"],
    ["helpResources", "Where can I find help?", "¿Dónde encuentro ayuda?"],
    ["helpResources", "Why is a feature not available?", "¿Por qué una función no está disponible?"],
    ["legacyPrivacy", "Who can see my profile?", "¿Quién puede ver mi perfil?"],
  ]) {
    for (const question of [english, spanish]) assert.equal(academy.findAcademyLesson(question, "/dashboard"), id, question);
    const lesson = academy.academyLessons[id];
    for (const language of ["en", "es"]) {
      for (const field of ["title", "purpose", "requirements", "troubleshooting", "link"]) assert.ok(lesson[language][field], `${id}.${language}.${field}`);
      assert.ok(lesson[language].steps.length > 0);
    }
    assert.ok(fs.existsSync(path.join(root, "app", ...lesson.href.split("#")[0].slice(1).split("/"), "page.tsx")), id);
  }
});

test("Lesson 5 explains account safety and respects feature availability", () => {
  for (const language of ["en", "es"]) {
    const removal = academy.academyLessons.accountDeletion[language];
    assert.match(removal.requirements, language === "en" ? /only shown when/ : /solo aparece cuando/);
    assert.match(removal.steps.join(" "), /DELETE MY ACCOUNT/);
    assert.match(removal.steps.join(" "), language === "en" ? /Undelivered.*deleted.*already received.*may remain/ : /no entregados se eliminan.*ya recibido.*puede seguir/);
    assert.match(removal.troubleshooting, language === "en" ? /do not submit again/ : /no vuelvas a enviarla/);
    assert.match(academy.academyLessons.accountEmail[language].requirements, language === "en" ? /only when.*enabled/ : /solo aparece cuando.*habilitada/);
    assert.match(academy.academyLessons.contactSupport[language].steps.join(" "), language === "en" ? /Do not send passwords/ : /No envíes contraseñas/);
  }
  assert.equal(academy.findAcademyLesson("How do I delete my Personal Moment from my account?", "/dashboard"), "deleteOwnMoment");
  assert.equal(academy.findAcademyLesson("How do I sign out of my account?", "/dashboard"), "signOut");
  assert.equal(academy.findAcademyLesson("¿Cómo cerrar sesión en mi cuenta?", "/dashboard"), "signOut");
  assert.equal(academy.findAcademyLesson("Where is my Family Calendar?", "/my-profile"), "familyCalendar");
  assert.equal(academy.findAcademyLesson("How do I change notification settings?", "/dashboard"), "notificationPreferences");
  assert.equal(academy.findAcademyLesson("Why can't I upload my video?", "/legacy-tree"), "mediaHelp");
  assert.equal(academy.findAcademyLesson("How do I fix my bicycle?", "/dashboard"), null);
});

test("page context helps only ambiguous questions and never overrides explicit requests", () => {
  for (const [question, route, expected] of [
    ["help here", "/my-profile", "profile"],
    ["¿Cómo hago esto?", "/my-profile/setup", "profileSetup"],
    ["What can I do here?", "/my-profile/membership", "membership"],
    ["help", "/create-moment/personal", "personal"],
    ["help", "/personal-moments/123", "moments"],
    ["help", "/dashboard", "dashboard"],
    ["help", "/moments", "sharedMoments"],
    ["help", "/moments-for-us", "momentsForUs"],
    ["help", "/create-moment/shared", "createSharedMoment"],
    ["help", "/drafts", "drafts"],
    ["help", "/family-calendar", "familyCalendar"],
    ["Where is my profile?", "/my-profile/membership", "profile"],
    ["How do I sign in with my password?", "/dashboard", "signIn"],
    ["I cannot sign in because I forgot my password", "/dashboard", "password"],
    ["¿Cómo inicio sesión?", "/dashboard", "signIn"],
    ["Where can I find available NSG features?", "/dashboard", "navigation"],
    ["¿Qué funciones hay?", "/dashboard", "navigation"],
    ["How do I create a Cannot Open Until video?", "/dashboard", null],
    ["How do I change a calendar event?", "/my-profile", "calendarManage"],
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

test("Lesson 5 answers account deletion questions in both languages in the compact panel", () => {
  for (const [language, question] of [["en", "How do I delete my account?"], ["es", "¿Cómo elimino mi cuenta?"]]) {
    const render = assistantHarness(language, true);
    const copy = exports.momentTechCopy[language];
    elements(render()).find((element) => element.props["aria-label"] === copy.open).props.onClick();
    let panel = elements(render());
    panel.find((element) => element.type === "input").props.onChange({ target: { value: question } });
    panel = elements(render());
    panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "h2" && element.props.children === academy.academyLessons.accountDeletion[language].title));
    assert.ok(panel.some((element) => element.props.href === "/my-profile/membership"));
    assert.ok(!panel.some((element) => element.type === "input" || element.type === "form"));
  }
});

test("Lesson 4 renders bilingual guidance in the existing compact panel", () => {
  for (const [language, question] of [["en", "How do birthday reminders work?"], ["es", "¿Cómo funcionan los recordatorios de cumpleaños?"]]) {
    const render = assistantHarness(language, true);
    const copy = exports.momentTechCopy[language];
    elements(render()).find((element) => element.props["aria-label"] === copy.open).props.onClick();
    let panel = elements(render());
    panel.find((element) => element.type === "input").props.onChange({ target: { value: question } });
    panel = elements(render());
    panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "h2" && element.props.children === academy.academyLessons.calendarReminders[language].title));
    assert.ok(panel.some((element) => element.props.href === "/family-calendar"));
    assert.ok(!panel.some((element) => element.type === "input" || element.type === "form"));
    panel.find((element) => element.type === "button" && element.props.children === copy.next).props.onClick();
    assert.ok(elements(render()).some((element) => element.type === "p" && element.props.children === academy.academyLessons.calendarReminders[language].steps[1]));
  }
});

test("Lesson 3 answers in both languages through the existing lesson panel", () => {
  for (const [language, question] of [["en", "How do I create a time capsule?"], ["es", "¿Cómo creo una cápsula del tiempo?"]]) {
    const render = assistantHarness(language, true);
    const copy = exports.momentTechCopy[language];
    elements(render()).find((element) => element.props["aria-label"] === copy.open).props.onClick();
    let panel = elements(render());
    panel.find((element) => element.type === "input").props.onChange({ target: { value: question } });
    panel = elements(render());
    panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "h2" && element.props.children === academy.academyLessons.capsuleCreate[language].title));
    assert.ok(panel.some((element) => element.props.href === "/create-moment/cannot-open-until"));
    assert.ok(!panel.some((element) => element.type === "input" || element.type === "form"));
    panel.find((element) => element.type === "button" && element.props.children === copy.next).props.onClick();
    assert.ok(elements(render()).some((element) => element.type === "p" && element.props.children === academy.academyLessons.capsuleCreate[language].steps[1]));
  }
});

test("the bilingual panel switches between question and lesson states and resumes after closing", () => {
  assert.equal(exports.momentTechCopy.en.subtitle, "Your expert in making moments happen.");
  assert.equal(exports.momentTechCopy.en.placeholder, "For example: How do I add a video?");
  for (const language of ["en", "es"]) {
    const render = assistantHarness(language, true);
    const copy = exports.momentTechCopy[language];
    elements(render()).find((element) => element.props["aria-label"] === copy.open).props.onClick();
    let panel = elements(render());
    const header = panel.find((element) => element.type === "header");
    const headingGroup = elements(header).find((element) => element.type === "div");
    assert.deepEqual(Array.from(headingGroup.props.children, (element) => element.props.children), ["Sr. Moment Tech", copy.subtitle]);
    assert.ok(elements(headingGroup).some((element) => element.type === "p" && element.props.className.includes("text-xs") && element.props.className.includes("text-slate-400")));
    assert.ok(panel.some((element) => element.type === "p" && element.props.children === copy.greeting));
    assert.ok(panel.some((element) => element.type === "p" && element.props.children === copy.tagline));
    assert.ok(panel.some((element) => element.type === "label" && element.props.children === copy.question && element.props.htmlFor === "moment-tech-question" && element.props.className === "sr-only"));
    assert.ok(panel.some((element) => element.type === "input" && element.props.id === "moment-tech-question" && element.props.placeholder === copy.placeholder));
    assert.ok(panel.some((element) => element.type === "button" && element.props.children === copy.ask));
    assert.equal(panel.filter((element) => element.type === "input").length, 1);
    assert.ok(!panel.some((element) => element.props.href));

    panel.find((element) => element.type === "input").props.onChange({ target: { value: language === "en" ? "Cannot Open Until video" : "video Cannot Open Until" } });
    panel = elements(render());
    panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "h3" && element.props.children === copy.steps[1].title));
    assert.ok(!panel.some((element) => element.type === "input" || element.type === "form"));
    assert.ok(!panel.some((element) => element.type === "p" && [copy.subtitle, copy.greeting, copy.tagline].includes(element.props.children)));
    assert.ok(!panel.some((element) => element.type === "h2" && element.props.children === "Sr. Moment Tech"));
    assert.ok(panel.some((element) => element.props.href === "/create-moment/cannot-open-until"));
    panel.find((element) => element.type === "button" && element.props.children === copy.next).props.onClick();
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "h3" && element.props.children === copy.steps[2].title));
    panel.find((element) => element.props["aria-label"] === copy.close && element.type === "button").props.onClick();
    panel = elements(render());
    panel.find((element) => element.props["aria-label"] === copy.open).props.onClick();
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "h3" && element.props.children === copy.steps[2].title));
    panel.find((element) => element.type === "button" && element.props.children === copy.restart).props.onClick();
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "input"));
    assert.ok(panel.some((element) => element.type === "h2" && element.props.children === "Sr. Moment Tech"));

    panel.find((element) => element.type === "input").props.onChange({ target: { value: "What is a video game?" } });
    panel = elements(render());
    panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "p" && element.props.children === copy.noMatch));
    assert.ok(panel.some((element) => element.type === "button" && element.props.children === copy.restart));
    assert.ok(!panel.some((element) => element.type === "input"));
    assert.ok(!panel.some((element) => element.props.href));
    assert.ok(!panel.some((element) => element.type === "h3"));
  }
});

test("gated video guidance stays hidden and Start Over returns to the question screen", () => {
  const render = assistantHarness("en", false);
  const copy = exports.momentTechCopy.en;
  elements(render()).find((element) => element.props["aria-label"] === copy.open).props.onClick();
  let panel = elements(render());
  panel.find((element) => element.type === "input").props.onChange({ target: { value: "upload a Cannot Open Until video" } });
  panel = elements(render());
  panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
  panel = elements(render());
  assert.ok(panel.some((element) => element.type === "p" && element.props.children === copy.unavailable));
  assert.ok(!panel.some((element) => element.type === "h3" || element.props.href));
  panel.find((element) => element.type === "button" && element.props.children === copy.restart).props.onClick();
  panel = elements(render());
  panel.find((element) => element.type === "input").props.onChange({ target: { value: "Where is my profile?" } });
  panel = elements(render());
  panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
  panel = elements(render());
  assert.ok(panel.some((element) => element.type === "h2" && element.props.children === academy.academyLessons.profile.en.title));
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
  assert.ok(panel.some((element) => element.type === "h2" && element.props.children === academy.academyLessons.profileSetup.es.title));
  assert.ok(panel.some((element) => element.props.href === "/my-profile/setup"));
});

test("the existing Cannot Open Until video lesson remains available in its editor", () => {
  const render = assistantHarness("en", true, "/create-moment/cannot-open-until");
  const copy = exports.momentTechCopy.en;
  elements(render()).find((element) => element.props["aria-label"] === copy.open).props.onClick();
  let panel = elements(render());
  panel.find((element) => element.type === "input").props.onChange({ target: { value: "How do I upload a video?" } });
  panel = elements(render());
  panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
  panel = elements(render());
  assert.ok(panel.some((element) => element.type === "h3" && element.props.children === copy.steps[1].title));
  assert.ok(panel.some((element) => element.props.href === "/create-moment/cannot-open-until"));
});

test("Lesson 2 answers in both languages with navigation and step controls", () => {
  for (const language of ["en", "es"]) {
    const render = assistantHarness(language, false);
    const copy = exports.momentTechCopy[language];
    elements(render()).find((element) => element.props["aria-label"] === copy.open).props.onClick();
    let panel = elements(render());
    panel.find((element) => element.type === "input").props.onChange({
      target: { value: language === "en" ? "How do I add a photo?" : "¿Cómo agrego una foto?" },
    });
    panel = elements(render());
    panel.find((element) => element.type === "form").props.onSubmit({ preventDefault() {} });
    panel = elements(render());
    const lesson = academy.academyLessons.photo[language];
    assert.ok(panel.some((element) => element.type === "h2" && element.props.children === lesson.title));
    assert.ok(panel.some((element) => element.type === "p" && element.props.children === lesson.steps[0]));
    assert.ok(panel.some((element) => element.props.href === "/create-moment"));
    assert.ok(!panel.some((element) => element.type === "input"));
    assert.ok(panel.find((element) => element.type === "button" && element.props.children === copy.previous).props.disabled);
    panel.find((element) => element.type === "button" && element.props.children === copy.next).props.onClick();
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "p" && element.props.children === lesson.steps[1]));
    panel.find((element) => element.type === "button" && element.props.children === copy.previous).props.onClick();
    panel = elements(render());
    assert.ok(panel.some((element) => element.type === "p" && element.props.children === lesson.steps[0]));
  }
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
