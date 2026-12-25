import type { Language } from "@/lib/language";

type ScrapbookMessages = {
  heading: string; tagline: string; sortBy: string; sortMemories: string;
  newest: string; oldest: string; taken: string; uploaded: string;
  photo: (title: string) => string; video: (title: string) => string; audio: (title: string) => string;
  noVideoSupport: string; noAudioSupport: string; by: (name: string) => string;
  empty: string; quickNavigation: string; scrollTop: string;
  actionUnavailable: string; invalidDuration: string; memoryUnavailable: string;
  invalidPerson: string; notMuted: string; mutedPeople: string; muteExplanation: string; unmute: string; muteFailed: string;
  metadataTitle: string; metadataDescription: string;
};

export const scrapbookMessages: Record<Language, ScrapbookMessages> = {
  en: {
    heading: "Moments for Us.", tagline: "By Moments from You.", sortBy: "Sort By", sortMemories: "Sort memories",
    newest: "Newest First", oldest: "Oldest First", taken: "Date Taken", uploaded: "Date Uploaded",
    photo: (title) => `Photo for ${title}`, video: (title) => `Video for ${title}`, audio: (title) => `Audio for ${title}`,
    noVideoSupport: "Your browser does not support video playback.", noAudioSupport: "Your browser does not support audio playback.",
    by: (name) => `By ${name}`, empty: "No shared memories to show.", quickNavigation: "Quick navigation", scrollTop: "Scroll to Top",
    actionUnavailable: "This action is unavailable.", invalidDuration: "Choose a valid mute duration.",
    memoryUnavailable: "This memory is no longer available.", invalidPerson: "Choose a valid person.",
    notMuted: "This person is no longer muted.",
    mutedPeople: "Muted people", muteExplanation: "Muting hides their content in Shared Moments and Moments for Us. Your relationships stay the same.",
    unmute: "Show content again", muteFailed: "Could not update your feed. Please try again.",
    metadataTitle: "Moments for Us | Never Say Goodbye",
    metadataDescription: "Explore shared memories from the people in your life.",
  },
  es: {
    heading: "Moments for Us.", tagline: "Con momentos de ustedes.", sortBy: "Ordenar por", sortMemories: "Ordenar recuerdos",
    newest: "Más recientes primero", oldest: "Más antiguos primero", taken: "Fecha de captura", uploaded: "Fecha de carga",
    photo: (title) => `Foto de ${title}`, video: (title) => `Video de ${title}`, audio: (title) => `Audio de ${title}`,
    noVideoSupport: "Tu navegador no admite la reproducción de video.", noAudioSupport: "Tu navegador no admite la reproducción de audio.",
    by: (name) => `Por ${name}`, empty: "No hay recuerdos compartidos para mostrar.", quickNavigation: "Navegación rápida", scrollTop: "Volver arriba",
    actionUnavailable: "Esta acción no está disponible.", invalidDuration: "Elige un período válido para silenciar.",
    memoryUnavailable: "Este recuerdo ya no está disponible.", invalidPerson: "Elige una persona válida.",
    notMuted: "Esta persona ya no está silenciada.",
    mutedPeople: "Personas silenciadas", muteExplanation: "Silenciar oculta su contenido en Momentos compartidos y Moments for Us. Tus relaciones no cambian.",
    unmute: "Volver a mostrar contenido", muteFailed: "No se pudieron actualizar tus novedades. Inténtalo de nuevo.",
    metadataTitle: "Moments for Us | Never Say Goodbye",
    metadataDescription: "Explora los recuerdos compartidos por las personas de tu vida.",
  },
};
