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
  },
  es: {
    unavailable: "Actualizaciones no disponibles", loadFailed: "No se pudo cargar Family Feed. Inténtalo de nuevo.",
    unread: (count, error) => `Family Feed™, ${count} ${count === 1 ? "elemento sin leer" : "elementos sin leer"}${error ? ", actualizaciones no disponibles" : ""}`,
    close: "Cerrar Family Feed", viewLegacy: "Ver My Legacy™", newActivity: "Nueva actividad familiar",
    signInRequired: "Inicia sesión para ver Family Feed™.", chooseTree: "Elige un árbol familiar disponible.", treeUnavailable: "Este árbol familiar ya no está disponible.",
    capsule: "Alguien te dejó un momento Cannot Open Until™", personal: "Alguien te envió un Personal Moment",
    shoutOut: (name) => `Nuevo mensaje familiar de ${name}`, update: (name) => `Nueva actualización familiar de ${name}`,
    shared: (name) => `Nuevo Shared Moment de ${name}`, request: (name) => `${name} quiere conectar contigo.`,
    accepted: (name) => `Ahora estás conectado con ${name}.`, declined: "Solicitud de conexión rechazada.",
    viewShout: "Ver mensaje", viewUpdate: "Ver actualización", viewActivity: "Ver actividad", loading: "Cargando…",
    signIn: "Iniciar sesión", retry: "Intentar de nuevo", today: "Family Calendar de hoy",
    todayIntro: "Hoy tiene un significado especial para alguien de tu círculo.", viewEvent: "Ver evento", updates: "Actualizaciones familiares",
    updated: (name, title) => `${name} actualizó ${title}.`, viewNamedEvent: (title) => `Ver evento: ${title}`,
    noUpdates: "Todavía no hay actualizaciones familiares.", tree: "Árbol familiar", createShout: "Crear mensaje familiar",
    recentShouts: "Mensajes familiares recientes", noShouts: "Todavía no hay mensajes familiares.",
    shoutUnavailable: "Este mensaje ya no está disponible.", createTreeBefore: "Crea un", createTreeAfter: "o únete a uno para compartir con tu familia.",
  },
};

export function connectionActivityMessage(item: FamilyFeedActivity, language: Language) {
  if (language === "en") return item.message;
  const messages = familyFeedMessages[language];
  if (item.type === "connected_lives_request") {
    const suffix = " would like to connect with you.";
    const name = item.message.endsWith(suffix) ? item.message.slice(0, -suffix.length) : item.actorName;
    return messages.request(name);
  }
  if (item.type === "connected_lives_accepted") {
    const prefix = "You are now connected with ";
    const name = item.message.startsWith(prefix) && item.message.endsWith(".")
      ? item.message.slice(prefix.length, -1) : item.actorName;
    return messages.accepted(name);
  }
  return item.type === "connected_lives_declined" ? messages.declined : item.message;
}
