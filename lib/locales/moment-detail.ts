import type { Language } from "@/lib/language";

type MomentDetailMessages = {
  profile: string; updated: string; unavailableDate: string; tags: string; selectedMedia: string;
  filesNotUploaded: string; photo: string; video: string; audio: string;
  readFailed: string; tryAgain: string; metadataTitle: string; metadataDescription: string;
};

export const momentDetailMessages: Record<Language, MomentDetailMessages> = {
  en: {
    profile: "Moment Maker Profile", updated: "Last updated:", unavailableDate: "Date unavailable", tags: "Tags:",
    selectedMedia: "Selected media", filesNotUploaded: "Only file names were saved; these files were not uploaded with the moment.",
    photo: "Photo", video: "Video", audio: "Audio", readFailed: "This activity could not be marked as read.",
    tryAgain: "Try again", metadataTitle: "Shared Moment | Never Say Goodbye",
    metadataDescription: "View a shared moment on Never Say Goodbye.",
  },
  es: {
    profile: "Perfil del creador de momentos", updated: "Última actualización:", unavailableDate: "Fecha no disponible", tags: "Etiquetas:",
    selectedMedia: "Archivos seleccionados", filesNotUploaded: "Solo se guardaron los nombres; estos archivos no se cargaron con el momento.",
    photo: "Foto", video: "Video", audio: "Audio", readFailed: "No se pudo marcar esta actividad como leída.",
    tryAgain: "Intentar de nuevo", metadataTitle: "Momento compartido | Never Say Goodbye",
    metadataDescription: "Mira un momento compartido en Never Say Goodbye.",
  },
};
