import type { Language } from "@/lib/language";

type SharedMomentMessages = {
  myLegacy: string; heading: string; intro: string; received: string; empty: string;
  by: (name: string) => string; audio: string; video: string;
  actions: (title: string) => string; view: string; viewHonored: string; edit: string; delete: string;
  muteHeading: string; muteDay: string; muteWeek: string; muteMonth: string; muteIndefinite: string; deleteTitle: string; deleteQuestion: string;
  cancel: string; deleting: string; confirmDelete: string; deleteFailed: string; muteFailed: string;
  signInDelete: string; notFound: string; unavailableDelete: string;
  metadataTitle: string; metadataDescription: string;
};

export const sharedMomentMessages: Record<Language, SharedMomentMessages> = {
  en: {
    myLegacy: "My Legacy", heading: "Shared Moments",
    intro: "Your Shared Moments and moments shared with your Connected Lives™ or Family audience appear here.",
    received: "Received Cannot Open Until™ Moments", empty: "No Shared Moments are available yet.",
    by: (name) => `By ${name}`, audio: "🎵 Audio", video: "Video Moment",
    actions: (title) => `Actions for ${title}`, view: "View Moment", viewHonored: "View Honored Life",
    edit: "Edit Moment", delete: "Delete Moment", muteHeading: "Mute content from this person",
    muteDay: "1 day", muteWeek: "1 week", muteMonth: "1 month", muteIndefinite: "Indefinitely",
    deleteTitle: "Delete Moment?", deleteQuestion: "Are you sure you want to permanently delete this moment?",
    cancel: "Cancel", deleting: "Deleting…", confirmDelete: "Delete",
    deleteFailed: "This moment could not be deleted. Please try again.",
    muteFailed: "Could not update your feed. Please try again.",
    signInDelete: "Sign in to delete a moment.", notFound: "This moment could not be found.",
    unavailableDelete: "This moment is no longer available to delete.",
    metadataTitle: "Shared Moments | Never Say Goodbye", metadataDescription: "View your shared moments on Never Say Goodbye.",
  },
  es: {
    myLegacy: "Mi legado", heading: "Momentos compartidos",
    intro: "Aquí aparecen tus momentos compartidos y los momentos compartidos con tus Connected Lives™ o tu familia.",
    received: "Momentos Cannot Open Until™ recibidos", empty: "Aún no hay momentos compartidos disponibles.",
    by: (name) => `Por ${name}`, audio: "🎵 Audio", video: "Momento en video",
    actions: (title) => `Acciones para ${title}`, view: "Ver momento", viewHonored: "Ver Honored Lives",
    edit: "Editar momento", delete: "Eliminar momento", muteHeading: "Silenciar contenido de esta persona",
    muteDay: "1 día", muteWeek: "1 semana", muteMonth: "1 mes", muteIndefinite: "Indefinidamente",
    deleteTitle: "¿Eliminar momento?", deleteQuestion: "¿Seguro que deseas eliminar este momento permanentemente?",
    cancel: "Cancelar", deleting: "Eliminando…", confirmDelete: "Eliminar",
    deleteFailed: "No se pudo eliminar este momento. Inténtalo de nuevo.",
    muteFailed: "No se pudieron actualizar tus novedades. Inténtalo de nuevo.",
    signInDelete: "Inicia sesión para eliminar un momento.", notFound: "No se encontró este momento.",
    unavailableDelete: "Este momento ya no está disponible para eliminarlo.",
    metadataTitle: "Momentos compartidos | Never Say Goodbye", metadataDescription: "Mira tus momentos compartidos en Never Say Goodbye.",
  },
};
