import type { Language } from "@/lib/language";
import type { SiteTheme } from "@/lib/site-themes";

type Messages = {
  heading: string; intro: string; siteTheme: string; preview: string;
  selected: string; select: string; available: (plan: string) => string;
  included: string; saving: string; save: string;
  invalid: string; unavailable: string; missing: string; saved: string;
  names: Record<SiteTheme, string>;
};

export const appearanceMessages: Record<Language, Messages> = {
  en: {
    heading: "Appearance", intro: "Choose a theme available for your account. Your current theme remains in place until you change it.",
    siteTheme: "Site Theme", preview: "Preview", selected: "Currently selected", select: "Select theme",
    available: (plan) => ` · Available with ${plan} and above`,
    included: " · Included with your account",
    saving: "Saving…", save: "Save Site Theme", invalid: "Choose a valid site theme.",
    unavailable: "This theme is not available for your membership, or your profile could not be found.",
    missing: "Your profile could not be found. Please sign in again.", saved: "Your site theme has been saved.",
    names: { classic: "Classic NSG", evergreen: "Evergreen Legacy", sunset: "Sunset Memories", ocean: "Ocean Breeze", lavender: "Lavender Fields", cottage: "Country Cottage" },
  },
  es: {
    heading: "Apariencia", intro: "Elige un tema disponible para tu cuenta. Tu tema actual permanecerá hasta que lo cambies.",
    siteTheme: "Tema del sitio", preview: "Vista previa", selected: "Seleccionado actualmente", select: "Seleccionar tema",
    available: (plan) => ` · Disponible con ${plan} y planes superiores`,
    included: " · Incluido con tu cuenta",
    saving: "Guardando…", save: "Guardar tema del sitio", invalid: "Elige un tema válido.",
    unavailable: "Este tema no está disponible con tu membresía o no se encontró tu perfil.",
    missing: "No se encontró tu perfil. Vuelve a iniciar sesión.", saved: "Se guardó el tema del sitio.",
    names: { classic: "Classic NSG", evergreen: "Evergreen Legacy", sunset: "Sunset Memories", ocean: "Ocean Breeze", lavender: "Lavender Fields", cottage: "Country Cottage" },
  },
};
