import type { Language } from "@/lib/language";

type Messages = {
  myLegacy: string; eyebrow: string; title: string; intro: string; setup: string;
  status: string; unavailable: string; statuses: Record<"active" | "inactive" | "memorialized" | "frozen", string>;
  membership: string; email: string; localTime: string; motto: string;
};

export const myProfileMessages: Record<Language, Messages> = {
  en: {
    myLegacy: "My Legacy", eyebrow: "Your story, thoughtfully preserved", title: "My Profile",
    intro: "Share a little about yourself with the people who matter most.", setup: "Edit Profile Setup",
    status: "Account status:", unavailable: "Unavailable",
    statuses: { active: "Active Moment Maker", inactive: "Inactive", memorialized: "Memorialized", frozen: "Frozen" },
    membership: "Membership & Usage", email: "Email Preferences", localTime: "Local time",
    motto: "Build it today. Leave it forever.",
  },
  es: {
    myLegacy: "Mi legado", eyebrow: "Tu historia, conservada con esmero", title: "Mi perfil",
    intro: "Comparte un poco sobre ti con las personas que más te importan.", setup: "Editar configuración del perfil",
    status: "Estado de la cuenta:", unavailable: "No disponible",
    statuses: { active: "Moment Maker activo", inactive: "Inactiva", memorialized: "Conmemorativa", frozen: "Congelada" },
    membership: "Membresía y uso", email: "Preferencias de correo electrónico", localTime: "Hora local",
    motto: "Constrúyelo hoy. Déjalo para siempre.",
  },
};
