import type { Language } from "@/lib/language";
import type { SiteTheme } from "@/lib/site-themes";

type Messages = {
  heading: string; enforced: string; beta: string; siteTheme: string; preview: string;
  selected: string; select: string; available: (plan: string) => string;
  afterBeta: (plan: string) => string; saving: string; save: string;
  invalid: string; unavailable: string; missing: string; saved: string;
  names: Record<SiteTheme, string>;
};

export const appearanceMessages: Record<Language, Messages> = {
  en: {
    heading: "Appearance", enforced: "Choose a theme included with your membership. Your current theme remains in place until you change it.",
    beta: "Choose your site theme. All themes are available during beta; plan labels show future availability.",
    siteTheme: "Site Theme", preview: "Preview", selected: "Currently selected", select: "Select theme",
    available: (plan) => ` · Available with ${plan} and above`,
    afterBeta: (plan) => ` · 🔒 After beta: Available with ${plan} and above`,
    saving: "Saving…", save: "Save Site Theme", invalid: "Choose a valid site theme.",
    unavailable: "This theme is not available for your membership, or your profile could not be found.",
    missing: "Your profile could not be found. Please sign in again.", saved: "Your site theme has been saved.",
    names: { classic: "Classic NSG", evergreen: "Evergreen Legacy", sunset: "Sunset Memories", ocean: "Ocean Breeze", lavender: "Lavender Fields", cottage: "Country Cottage" },
  },
  es: {
    heading: "Apariencia", enforced: "Elige un tema incluido en tu membresía. Tu tema actual permanecerá hasta que lo cambies.",
    beta: "Elige el tema del sitio. Durante la versión beta están disponibles todos los temas; las etiquetas indican su disponibilidad futura según el plan.",
    siteTheme: "Tema del sitio", preview: "Vista previa", selected: "Seleccionado actualmente", select: "Seleccionar tema",
    available: (plan) => ` · Disponible con ${plan} y planes superiores`,
    afterBeta: (plan) => ` · 🔒 Después de la versión beta: disponible con ${plan} y planes superiores`,
    saving: "Guardando…", save: "Guardar tema del sitio", invalid: "Elige un tema válido.",
    unavailable: "Este tema no está disponible con tu membresía o no se encontró tu perfil.",
    missing: "No se encontró tu perfil. Vuelve a iniciar sesión.", saved: "Se guardó el tema del sitio.",
    names: { classic: "Classic NSG", evergreen: "Evergreen Legacy", sunset: "Sunset Memories", ocean: "Ocean Breeze", lavender: "Lavender Fields", cottage: "Country Cottage" },
  },
};
