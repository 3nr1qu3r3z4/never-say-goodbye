import type { Language } from "@/lib/language";

type Messages = {
  title: string; description: string; welcome: (name: string) => string; intro: string; birthdayReminder: string; birthdayIntro: string; addBirthday: string; remindLater: string;
  visibility: string; private: string; searchable: string; public: string; making: string; personalReceived: string; capsuleReceived: string; newSuffix: string;
  shoutOut: string; newShared: (description: string) => string; video: string; photo: string; audio: string; message: string; memory: string;
  noNew: string; start: string; requests: (count: number) => string; updates: (count: number) => string;
  quick: string; appearance: string; membership: string; yourMoments: string; ownShared: string; noShared: string; viewPersonal: string;
  momentView: string; grid: string; list: string; search: string; searchMoments: string; searchPlaceholder: string;
  noMatchingMoments: string; momentResults: (count: number) => string;
  personal: string; drafts: string; noConnections: string; viewConnections: string; snapshot: string; viewCount: (label: string, value: number) => string;
  profileIntro: string; admin: string; growing: string; recent: string; noActivity: string; transferred: string; planning: string; successorIntro: string;
  notAssigned: string; chooseAnother: string; manageSuccessor: string; assignSuccessor: string; footerFirst: string; footerSecond: string;
  frequent: string; noVisits: string; suggested: string; suggestedIntro: string; signupWelcome: string; signupIntro: string; signupAction: string;
  clearing: string; clear: string; clearError: string; created: string; connected: string; toConnected: (name: string) => string;
  dateUnavailable: string; justNow: string;
};

export const dashboardMessages: Record<Language, Messages> = {
  en: {
    title: "My Legacy", description: "Your Never Say Goodbye moments and connected lives.", welcome: (name) => `Welcome back, ${name}.`,
    intro: "Keep building the moments that matter most.", birthdayReminder: "Birthday reminder",
    birthdayIntro: "Help everyone celebrate your special day. Add your birthday and we'll place it on your Family Calendar automatically.", addBirthday: "Add Birthday", remindLater: "Remind Me Later",
    visibility: "Profile visibility", private: "Hidden", searchable: "Searchable Only", public: "Public", making: "Moments in the Making",
    personalReceived: "Someone sent you a Personal Moment · New", capsuleReceived: "Someone left you a Cannot Open Until™ Moment", newSuffix: " · New",
    shoutOut: "New family shout-out from", newShared: (description) => `New ${description} shared by`,
    video: "video", photo: "photo", audio: "audio", message: "message", memory: "memory",
    noNew: "No new moments yet.", start: "Create a memory, share a photo, or upload a video to start building your family's story.",
    requests: (count) => `${count} ${count === 1 ? "New Request" : "New Requests"}`, updates: (count) => `${count} ${count === 1 ? "New Update" : "New Updates"}`,
    quick: "Quick Actions", appearance: "Appearance", membership: "Membership & Usage", yourMoments: "Your Moments",
    ownShared: "Your Shared Moments appear here.", noShared: "You haven't published a Shared Moment yet.", viewPersonal: "View Personal Moments",
    momentView: "Moment view", grid: "Grid", list: "List", search: "Search", searchMoments: "Search your moments",
    searchPlaceholder: "Type a word or phrase", noMatchingMoments: "No moments match this word or phrase.",
    momentResults: (count) => `${count} ${count === 1 ? "moment" : "moments"} found.`,
    personal: "Personal Moments", drafts: "Drafts", noConnections: "Your accepted connections will appear here.", viewConnections: "View Connected Lives™",
    snapshot: "My Legacy Snapshot", viewCount: (label, value) => `View ${label}, ${value}`, profileIntro: "Update how your Moment Maker profile appears.", admin: "Admin Dashboard",
    growing: "The story keeps growing", recent: "Recent Activity", noActivity: "Your recent moments and connections will appear here.",
    transferred: "Your Lifetime Membership was permanently transferred.", planning: "Planning for the future", successorIntro: "Choose one trusted person to inherit your Lifetime Membership.",
    notAssigned: "Not Assigned", chooseAnother: "Choose another successor.", manageSuccessor: "Manage Successor", assignSuccessor: "Assign Successor",
    footerFirst: "Build it today.", footerSecond: "Leave it forever.", frequent: "Frequently Visited", noVisits: "Profiles you visit will appear here.",
    suggested: "Suggested Connections", suggestedIntro: "People from your Connected Lives™.", signupWelcome: "Welcome to Never Say Goodbye.",
    signupIntro: "Your first moment is waiting to be created.", signupAction: "➕ Create A Moment", clearing: "Clearing...", clear: "Clear All",
    clearError: "Could not clear recent activity. Refresh the page and try again.", created: "Created", connected: "Connected",
    toConnected: (name) => `${name} to Connected Lives™`, dateUnavailable: "Date unavailable", justNow: "Just now",
  },
  es: {
    title: "Mi legado", description: "Tus momentos y vidas conectadas en Never Say Goodbye.", welcome: (name) => `Te damos la bienvenida de nuevo, ${name}.`,
    intro: "Sigue creando los momentos que más importan.", birthdayReminder: "Recordatorio de cumpleaños",
    birthdayIntro: "Ayuda a todos a celebrar tu día especial. Añade tu cumpleaños y lo colocaremos automáticamente en tu Family Calendar.", addBirthday: "Añadir cumpleaños", remindLater: "Recuérdamelo más tarde",
    visibility: "Visibilidad del perfil", private: "Oculto", searchable: "Solo se puede encontrar en búsquedas", public: "Público", making: "Momentos en creación",
    personalReceived: "Alguien te envió un momento personal · Nuevo", capsuleReceived: "Alguien te dejó un momento Cannot Open Until™", newSuffix: " · Nuevo",
    shoutOut: "Nuevo mensaje familiar de", newShared: (description) => `Nuevo contenido compartido (${description}) por`,
    video: "video", photo: "foto", audio: "audio", message: "mensaje", memory: "recuerdo",
    noNew: "Aún no hay momentos nuevos.", start: "Crea un recuerdo, comparte una foto o sube un video para comenzar a construir la historia de tu familia.",
    requests: (count) => `${count} ${count === 1 ? "solicitud nueva" : "solicitudes nuevas"}`, updates: (count) => `${count} ${count === 1 ? "actualización nueva" : "actualizaciones nuevas"}`,
    quick: "Acciones rápidas", appearance: "Apariencia", membership: "Membresía y uso", yourMoments: "Tus momentos",
    ownShared: "Aquí aparecen tus momentos compartidos.", noShared: "Aún no has publicado un momento compartido.", viewPersonal: "Ver momentos personales",
    momentView: "Vista de momentos", grid: "Cuadrícula", list: "Lista", search: "Buscar", searchMoments: "Busca en tus momentos",
    searchPlaceholder: "Escribe una palabra o frase", noMatchingMoments: "Ningún momento coincide con esta palabra o frase.",
    momentResults: (count) => `${count} ${count === 1 ? "momento encontrado" : "momentos encontrados"}.`,
    personal: "Momentos personales", drafts: "Borradores", noConnections: "Aquí aparecerán tus conexiones aceptadas.", viewConnections: "Ver Connected Lives™",
    snapshot: "Resumen de mi legado", viewCount: (label, value) => `Ver ${label}, ${value}`, profileIntro: "Actualiza cómo aparece tu perfil de Moment Maker.", admin: "Panel de administración",
    growing: "La historia sigue creciendo", recent: "Actividad reciente", noActivity: "Aquí aparecerán tus momentos y conexiones recientes.",
    transferred: "Tu membresía de por vida se transfirió permanentemente.", planning: "Planear para el futuro", successorIntro: "Elige a una persona de confianza para heredar tu membresía de por vida.",
    notAssigned: "Sin asignar", chooseAnother: "Elige otro sucesor.", manageSuccessor: "Administrar sucesor", assignSuccessor: "Asignar sucesor",
    footerFirst: "Constrúyelo hoy.", footerSecond: "Déjalo para siempre.", frequent: "Visitados con frecuencia", noVisits: "Aquí aparecerán los perfiles que visites.",
    suggested: "Conexiones sugeridas", suggestedIntro: "Personas de tus Connected Lives™.", signupWelcome: "Te damos la bienvenida a Never Say Goodbye.",
    signupIntro: "Tu primer momento espera ser creado.", signupAction: "➕ Crear un momento", clearing: "Borrando...", clear: "Borrar todo",
    clearError: "No se pudo borrar la actividad reciente. Actualiza la página e inténtalo de nuevo.", created: "Creado", connected: "Conectado",
    toConnected: (name) => `${name} a Connected Lives™`, dateUnavailable: "Fecha no disponible", justNow: "Ahora mismo",
  },
};

export function dashboardRelativeTime(value: string, now: number): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return dashboardMessages.es.dateUnavailable;
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 60) return dashboardMessages.es.justNow;
  const units = [
    { seconds: 86400 * 365, one: "año", many: "años" }, { seconds: 86400 * 30, one: "mes", many: "meses" },
    { seconds: 86400, one: "día", many: "días" }, { seconds: 3600, one: "hora", many: "horas" },
    { seconds: 60, one: "minuto", many: "minutos" },
  ];
  const unit = units.find((item) => seconds >= item.seconds)!;
  const count = Math.floor(seconds / unit.seconds);
  return `hace ${count} ${count === 1 ? unit.one : unit.many}`;
}
