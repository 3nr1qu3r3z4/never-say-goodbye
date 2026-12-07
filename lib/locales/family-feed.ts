import type { Language } from "@/lib/language";
import type { FamilyFeedActivity } from "@/lib/family-activity";

type FeedMessages = {
  unavailable: string; loadFailed: string; unread: (count: number, error: boolean) => string;
  close: string; viewLegacy: string; newActivity: string; capsule: string; personal: string;
  signInRequired: string; chooseTree: string; treeUnavailable: string;
  shoutOut: (name: string) => string; update: (name: string) => string; shared: (name: string) => string;
  request: (name: string) => string; accepted: (name: string) => string; declined: string;
  viewShout: string; viewUpdate: string; viewActivity: string; loading: string; signIn: string; retry: string;
  today: string; todayIntro: string; viewEvent: string; updates: string; updated: (name: string, title: string) => string;
  viewNamedEvent: (title: string) => string; noUpdates: string; tree: string; createShout: string;
  recentShouts: string; noShouts: string; shoutUnavailable: string; createTreeBefore: string; createTreeAfter: string;
  shoutPrompt: string; shoutLimit: string; shoutTooLong: string; shareShout: string; saving: string;
  invalidShout: string; notTreeMember: string; shoutShared: string;
  eventUnavailable: string; invalidUpdate: string; eventLoadFailed: string; eventPostFailed: string;
  eventTitle: string; closeEvent: string; updatePrompt: string; posting: string; postUpdate: string;
  readFailed: string; unknownActor: string;
};

export const familyFeedMessages: Record<Language, FeedMessages> = {
  en: {
    unavailable: "Updates unavailable", loadFailed: "Family Feed could not be loaded. Please try again.",
    unread: (count, error) => `Family Feed™, ${count} unread ${count === 1 ? "item" : "items"}${error ? ", updates unavailable" : ""}`,
    close: "Close Family Feed", viewLegacy: "View My Legacy™", newActivity: "New Family Activity",
    signInRequired: "Sign in to view Family Feed™.", chooseTree: "Choose an available family tree.", treeUnavailable: "This family tree is no longer available.",
    capsule: "Someone left you a Cannot Open Until™ Moment", personal: "Someone sent you a Personal Moment",
    shoutOut: (name) => `New family shout-out from ${name}`, update: (name) => `New family update from ${name}`,
    shared: (name) => `New Shared Moment from ${name}`, request: (name) => `${name} would like to connect with you.`,
    accepted: (name) => `You are now connected with ${name}.`, declined: "Connection request declined.",
    viewShout: "View Shout-Out", viewUpdate: "View Update", viewActivity: "View Activity", loading: "Loading…",
    signIn: "Sign In", retry: "Try Again", today: "Today's Family Calendar",
    todayIntro: "Today has special meaning for someone in your circle.", viewEvent: "View Event", updates: "Family Updates",
    updated: (name, title) => `${name} updated ${title}.`, viewNamedEvent: (title) => `View Event: ${title}`,
    noUpdates: "No family updates yet.", tree: "Family tree", createShout: "Create Family Shout-Out",
    recentShouts: "Recent Family Shout-Outs", noShouts: "No family shout-outs yet.",
    shoutUnavailable: "This shout-out is no longer available.", createTreeBefore: "Create or join a", createTreeAfter: "to share with family.",
    shoutPrompt: "What's happening with the family today?", shoutLimit: "300 characters maximum",
    shoutTooLong: "Enter no more than 300 characters.", shareShout: "Share Shout-Out", saving: "Saving…",
    invalidShout: "Enter a shout-out of up to 300 characters and choose a family tree.",
    notTreeMember: "You must belong to the selected tree.", shoutShared: "Family Shout-Out shared!",
    eventUnavailable: "This family event is unavailable.", invalidUpdate: "Enter an update of up to 1,000 characters.",
    eventLoadFailed: "Could not load this event. Please try again.", eventPostFailed: "Could not post this update. Please try again.",
    eventTitle: "Family Event", closeEvent: "Close event", updatePrompt: "Share a family update",
    posting: "Posting…", postUpdate: "Post Update",
    readFailed: "This activity could not be marked as read. Reopen this page to retry.", unknownActor: "Someone",
  },
  es: {
    unavailable: "Actualizaciones no disponibles", loadFailed: "No se pudo cargar Family Feed. Inténtalo de nuevo.",
    unread: (count, error) => `Family Feed™, ${count} ${count === 1 ? "elemento sin leer" : "elementos sin leer"}${error ? ", actualizaciones no disponibles" : ""}`,
    close: "Cerrar Family Feed", viewLegacy: "Ver My Legacy™", newActivity: "Nueva actividad familiar",
    signInRequired: "Inicia sesión para ver Family Feed™.", chooseTree: "Elige un árbol familiar disponible.", treeUnavailable: "Este árbol familiar ya no está disponible.",
    capsule: "Alguien te dejó un momento Cannot Open Until™", personal: "Alguien te envió un momento personal",
    shoutOut: (name) => `Nuevo mensaje familiar de ${name}`, update: (name) => `Nueva actualización familiar de ${name}`,
    shared: (name) => `Nuevo momento compartido de ${name}`, request: (name) => `${name} quiere conectar contigo.`,
    accepted: (name) => `Ahora estás conectado con ${name}.`, declined: "Solicitud de conexión rechazada.",
    viewShout: "Ver mensaje", viewUpdate: "Ver actualización", viewActivity: "Ver actividad", loading: "Cargando…",
    signIn: "Iniciar sesión", retry: "Intentar de nuevo", today: "Family Calendar de hoy",
    todayIntro: "Hoy tiene un significado especial para alguien de tu círculo.", viewEvent: "Ver evento", updates: "Actualizaciones familiares",
    updated: (name, title) => `${name} actualizó ${title}.`, viewNamedEvent: (title) => `Ver evento: ${title}`,
    noUpdates: "Todavía no hay actualizaciones familiares.", tree: "Árbol familiar", createShout: "Crear mensaje familiar",
    recentShouts: "Mensajes familiares recientes", noShouts: "Todavía no hay mensajes familiares.",
    shoutUnavailable: "Este mensaje ya no está disponible.", createTreeBefore: "Crea un", createTreeAfter: "o únete a uno para compartir con tu familia.",
    shoutPrompt: "¿Qué sucede hoy en la familia?", shoutLimit: "Máximo 300 caracteres",
    shoutTooLong: "Escribe un máximo de 300 caracteres.", shareShout: "Compartir mensaje", saving: "Guardando…",
    invalidShout: "Escribe un mensaje de hasta 300 caracteres y elige un árbol familiar.",
    notTreeMember: "Debes pertenecer al árbol seleccionado.", shoutShared: "¡Mensaje familiar compartido!",
    eventUnavailable: "Este evento familiar no está disponible.", invalidUpdate: "Escribe una actualización de hasta 1.000 caracteres.",
    eventLoadFailed: "No se pudo cargar este evento. Inténtalo de nuevo.", eventPostFailed: "No se pudo publicar esta actualización. Inténtalo de nuevo.",
    eventTitle: "Evento familiar", closeEvent: "Cerrar evento", updatePrompt: "Comparte una actualización familiar",
    posting: "Publicando…", postUpdate: "Publicar actualización",
    readFailed: "No se pudo marcar esta actividad como leída. Vuelve a abrir esta página para intentarlo de nuevo.", unknownActor: "Alguien",
  },
};

export function familyFeedActorName(item: FamilyFeedActivity, language: Language) {
  return item.actorNameIsFallback ? familyFeedMessages[language].unknownActor : item.actorName;
}

export function connectionActivityMessage(item: FamilyFeedActivity, language: Language) {
  if (language === "en") return item.message;
  const messages = familyFeedMessages[language];
  if (item.type === "connected_lives_request") {
    const suffix = " would like to connect with you.";
    const name = item.message.endsWith(suffix) ? item.message.slice(0, -suffix.length) : familyFeedActorName(item, language);
    return messages.request(name);
  }
  if (item.type === "connected_lives_accepted") {
    const prefix = "You are now connected with ";
    const name = item.message.startsWith(prefix) && item.message.endsWith(".")
      ? item.message.slice(prefix.length, -1) : familyFeedActorName(item, language);
    return messages.accepted(name);
  }
  return item.type === "connected_lives_declined" ? messages.declined : item.message;
}
