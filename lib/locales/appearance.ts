import type { Language } from "@/lib/language";
import type { SiteTheme } from "@/lib/site-themes";

type Messages = {
  heading: string; introduction: string; siteTheme: string; preview: string;
  selected: string; select: string; previewOnly: string; saving: string; save: string;
  invalid: string; unavailable: string; missing: string; saved: string;
  names: Record<SiteTheme, string>;
};

export const appearanceMessages: Record<Language, Messages> = {
  en: {
    heading: "Appearance", introduction: "Preview a site theme, then save your selection.",
    siteTheme: "Site Theme", preview: "Preview", selected: "Currently selected", select: "Select theme",
    previewOnly: "Preview only with your current membership",
    saving: "Saving…", save: "Save Site Theme", invalid: "Choose a valid site theme.",
    unavailable: "Your theme could not be saved. Please try again.",
    missing: "Your profile could not be found. Please sign in again.", saved: "Your site theme has been saved.",
    names: { classic: "Classic NSG", evergreen: "Evergreen Legacy", sunset: "Sunset Memories", ocean: "Ocean Breeze", lavender: "Lavender Fields", cottage: "Country Cottage" },
  },
  es: {
    heading: "Apariencia", introduction: "Previsualiza un tema del sitio y guarda tu selección.",
    siteTheme: "Tema del sitio", preview: "Vista previa", selected: "Seleccionado actualmente", select: "Seleccionar tema",
    previewOnly: "Solo vista previa con tu membresía actual",
    saving: "Guardando…", save: "Guardar tema del sitio", invalid: "Elige un tema válido.",
    unavailable: "No se pudo guardar el tema. Inténtalo de nuevo.",
    missing: "No se encontró tu perfil. Vuelve a iniciar sesión.", saved: "Se guardó el tema del sitio.",
    names: { classic: "Classic NSG", evergreen: "Evergreen Legacy", sunset: "Sunset Memories", ocean: "Ocean Breeze", lavender: "Lavender Fields", cottage: "Country Cottage" },
  },
};
