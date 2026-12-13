import type { Language } from "@/lib/language";

type Messages = {
  title: string; description: string; detailTitle: string; detailDescription: string; legacy: string; empty: string;
  forRecipient: (name: string) => string; fromAuthor: (name: string) => string;
};

export const personalListMessages: Record<Language, Messages> = {
  en: {
    title: "Personal Moments", description: "Private Moments you sent or received.", legacy: "My Legacy",
    detailTitle: "Personal Moment", detailDescription: "View a private Personal Moment.",
    empty: "No Personal Moments are available here yet.",
    forRecipient: (name) => `For ${name}`, fromAuthor: (name) => `From ${name}`,
  },
  es: {
    title: "Momentos personales", description: "Momentos privados que enviaste o recibiste.", legacy: "Mi legado",
    detailTitle: "Momento personal", detailDescription: "Consulta un momento personal privado.",
    empty: "Aún no hay momentos personales disponibles aquí.",
    forRecipient: (name) => `Para ${name}`, fromAuthor: (name) => `De ${name}`,
  },
};
