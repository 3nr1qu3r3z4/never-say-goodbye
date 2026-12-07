import type { Language } from "@/lib/language";

type Messages = {
  myLegacy: string; eyebrow: string; heading: string; subtitle: string; choose: string; chooseLabel: string;
  shared: string; sharedDescription: string; personal: string; personalDescription: string;
  capsuleDescription: string; capsuleRestricted: string; futureDescription: string; build: string; leave: string;
  draftsEyebrow: string; drafts: string; draftsIntro: string; savedDrafts: string; noDrafts: string;
  unfinished: string; untitled: string; updated: (date: string) => string; continueDraft: string;
};

export const momentStartMessages: Record<Language, Messages> = {
  en: {
    myLegacy: "My Legacy", eyebrow: "A story worth keeping", heading: "Create A Moment",
    subtitle: "Every story begins with a moment.", choose: "Choose the kind of story you would like to create.",
    chooseLabel: "Choose a moment type", shared: "Shared Moment", sharedDescription: "Keep a story close and share it with the people you choose.",
    personal: "Personal Moment", personalDescription: "Create a private message, protected by your access preferences.",
    capsuleDescription: "Create a Moment for a recipient to open at a chosen future time.",
    capsuleRestricted: "Save a Moment with a future date or milestone. Timed opening and recipient access are currently limited to approved accounts.",
    futureDescription: "Begin a collection for someone whose story is still unfolding.", build: "Build it today.", leave: "Leave it forever.",
    draftsEyebrow: "Your stories in progress", drafts: "Drafts", draftsIntro: "Continue a moment whenever you are ready.",
    savedDrafts: "Saved drafts", noDrafts: "No saved drafts yet", unfinished: "Your unfinished moments will be kept here when you save them.",
    untitled: "Untitled Moment", updated: (date) => `Updated ${date}`, continueDraft: "Continue Draft",
  },
  es: {
    myLegacy: "Mi legado", eyebrow: "Una historia que merece conservarse", heading: "Crear un momento",
    subtitle: "Toda historia comienza con un momento.", choose: "Elige el tipo de historia que deseas crear.",
    chooseLabel: "Elige un tipo de momento", shared: "Momento compartido", sharedDescription: "Crea una historia y compártela con las personas que elijas.",
    personal: "Momento personal", personalDescription: "Crea un mensaje privado protegido según tus preferencias de acceso.",
    capsuleDescription: "Crea un momento para que un destinatario lo abra en una fecha futura elegida.",
    capsuleRestricted: "Guarda un momento para una fecha o acontecimiento futuro. Por ahora, la apertura programada y el acceso de destinatarios están limitados a cuentas aprobadas.",
    futureDescription: "Comienza una colección para alguien cuya historia aún se está desarrollando.", build: "Constrúyelo hoy.", leave: "Déjalo para siempre.",
    draftsEyebrow: "Tus historias en curso", drafts: "Borradores", draftsIntro: "Retoma un momento cuando quieras.",
    savedDrafts: "Borradores guardados", noDrafts: "Aún no tienes borradores guardados", unfinished: "Tus momentos sin terminar aparecerán aquí cuando los guardes.",
    untitled: "Momento sin título", updated: (date) => `Actualizado ${date}`, continueDraft: "Continuar borrador",
  },
};
