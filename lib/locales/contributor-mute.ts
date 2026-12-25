import type { Language } from "@/lib/language";

type ContributorMuteMessages = {
  menu: {
    muteHeading: string; muteDay: string; muteWeek: string; muteMonth: string; muteIndefinite: string;
  };
  people: {
    mutedPeople: string; muteExplanation: string; unmute: string;
  };
  muteFailed: string;
};

export const contributorMuteMessages: Record<Language, ContributorMuteMessages> = {
  en: {
    menu: {
      muteHeading: "Mute content from this person",
      muteDay: "1 day", muteWeek: "1 week", muteMonth: "1 month", muteIndefinite: "Indefinitely",
    },
    people: {
      mutedPeople: "Muted people",
      muteExplanation: "Muting hides their content in Shared Moments and Moments for Us. Your relationships stay the same.",
      unmute: "Show content again",
    },
    muteFailed: "Could not update your feed. Please try again.",
  },
  es: {
    menu: {
      muteHeading: "Silenciar contenido de esta persona",
      muteDay: "1 día", muteWeek: "1 semana", muteMonth: "1 mes", muteIndefinite: "Indefinidamente",
    },
    people: {
      mutedPeople: "Personas silenciadas",
      muteExplanation: "Silenciar oculta su contenido en Momentos compartidos y Moments for Us. Tus relaciones no cambian.",
      unmute: "Volver a mostrar contenido",
    },
    muteFailed: "No se pudieron actualizar tus novedades. Inténtalo de nuevo.",
  },
};
