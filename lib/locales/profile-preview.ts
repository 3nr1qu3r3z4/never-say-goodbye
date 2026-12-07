import type { Language } from "@/lib/language";

type Messages = {
  title: string; description: string; publicTitle: string; publicDescription: string; editProfile: string; portraitArea: (name: string) => string; portrait: (name: string) => string;
  moments: string; visibility: string; public: string; searchable: string; private: string; privateNotice: string;
  born: string; lives: string; stories: string; shared: string; saved: string; personal: string; connected: string;
};

export const profilePreviewMessages: Record<Language, Messages> = {
  en: {
    title: "Profile Preview", description: "Preview your Moment Maker profile as visitors will see it.",
    publicTitle: "Moment Maker Profile", publicDescription: "View a Moment Maker profile.", editProfile: "Edit My Profile",
    portraitArea: (name) => `Moment Maker profile for ${name}`, portrait: (name) => `${name} profile`,
    moments: "My Moments", visibility: "Profile visibility", public: "Public", searchable: "Searchable Only", private: "Private",
    privateNotice: "Your profile is private. Only approved connections can find it.", born: "Born In", lives: "Lives In",
    stories: "Stories in your own words", shared: "Shared Moments", saved: "Saved for the right moment", personal: "Personal Moments", connected: "Always connected",
  },
  es: {
    title: "Vista previa del perfil", description: "Mira cómo verán los visitantes tu perfil de Moment Maker.",
    publicTitle: "Perfil de Moment Maker", publicDescription: "Consulta un perfil de Moment Maker.", editProfile: "Editar mi perfil",
    portraitArea: (name) => `Perfil de Moment Maker de ${name}`, portrait: (name) => `Perfil de ${name}`,
    moments: "Mis momentos", visibility: "Visibilidad del perfil", public: "Público", searchable: "Solo en búsquedas", private: "Privado",
    privateNotice: "Tu perfil es privado. Solo las conexiones aprobadas pueden encontrarlo.", born: "Lugar de nacimiento", lives: "Vive en",
    stories: "Historias en tus propias palabras", shared: "Momentos compartidos", saved: "Guardados para el momento adecuado", personal: "Momentos personales", connected: "Siempre conectados",
  },
};
