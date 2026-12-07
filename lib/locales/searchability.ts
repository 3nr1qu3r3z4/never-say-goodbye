import type { Language } from "@/lib/language";

type SearchabilityMessages = {
  title: string; hidden: string; change: string; keep: string; stay: string;
};

export const searchabilityMessages: Record<Language, SearchabilityMessages> = {
  en: {
    title: "Want family to find you?",
    hidden: "If your profile is hidden, family members won't be able to find you through Find People or add you to their Legacy Tree™.",
    change: "You can become searchable now and switch back to hidden later after your family has connected with you.",
    keep: "Keep Searchable (Recommended)", stay: "Stay Hidden",
  },
  es: {
    title: "¿Quieres que tu familia pueda encontrarte?",
    hidden: "Si tu perfil está oculto, tu familia no podrá encontrarte mediante la búsqueda de personas ni añadirte a su Legacy Tree™.",
    change: "Puedes permitir que te encuentren ahora y volver a ocultar tu perfil después de que tu familia se haya conectado contigo.",
    keep: "Seguir visible en búsquedas (recomendado)", stay: "Permanecer oculto",
  },
};
