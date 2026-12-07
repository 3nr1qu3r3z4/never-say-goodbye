import type { Language } from "@/lib/language";

type Messages = {
  title: string; description: string; intro: string; profile: string; tagline: string; displayName: string; nameRequired: string;
  discoverability: string; visibilityHelp: string; private: string; privateHelp: string; searchable: string; searchableHelp: string;
  public: string; publicHelp: string; controls: string; words: string; first: string; second: string; third: string;
  birthplace: string; optional: string; city: string; birthplaceHelp: string; location: string; birthday: string;
  birthdayHelp: string; birthdaySharing: string; birthdayInvalid: string; motto: string; saving: string; save: string; back: string;
  saveFailure: string; fieldsInvalid: string; birthplaceInvalid: string; visibilityInvalid: string; conflict: string; saved: string;
};

export const profileSetupMessages: Record<Language, Messages> = {
  en: {
    title: "Edit Profile Setup", description: "Review and update your profile setup.", profile: "My Profile", tagline: "Your story, thoughtfully preserved",
    intro: "Review how you introduce yourself and how others can find you.",
    displayName: "Display Name", nameRequired: "Enter a display name.", discoverability: "Discoverability",
    visibilityHelp: "Profile Visibility controls whether other people can find your profile. Your other Legacy Controls™ determine what they can see.",
    private: "Private", privateHelp: "Only approved connections can find me.", searchable: "Searchable",
    searchableHelp: "People may find my profile, but access depends on my visibility settings.", public: "Public",
    publicHelp: "People may find my profile and view content I have chosen to make public.", controls: "Review other Legacy Controls™",
    words: "Three Words That Describe You", first: "First word", second: "Second word", third: "Third word",
    birthplace: "Birthplace", optional: "(Optional)", city: "City, State", birthplaceHelp: "Control public visibility in Legacy Controls™.",
    location: "Current Location", birthday: "Birthday", birthdayHelp: "Your birthday appears on your Family Calendar. Family sharing follows your existing family date settings.",
    birthdaySharing: "Manage birthday sharing", birthdayInvalid: "Enter a valid birthday or leave it blank.", motto: "Personal Motto",
    saving: "Saving…", save: "Save Profile Setup", back: "Back to My Profile",
    saveFailure: "Your profile setup could not be saved. Please try again.", fieldsInvalid: "Complete the profile setup fields and try again.",
    birthplaceInvalid: "Birthplace must be 120 characters or fewer.", visibilityInvalid: "Choose a valid profile visibility option.",
    conflict: "Your profile could not be saved. Check existing family dates or birthday milestones and try again.", saved: "Your profile setup has been saved.",
  },
  es: {
    title: "Editar configuración del perfil", description: "Revisa y actualiza la configuración de tu perfil.", profile: "Mi perfil", tagline: "Tu historia, conservada con cuidado",
    intro: "Revisa cómo te presentas y cómo pueden encontrarte los demás.",
    displayName: "Nombre visible", nameRequired: "Introduce un nombre visible.", discoverability: "Posibilidad de encontrarte",
    visibilityHelp: "La visibilidad del perfil determina si otras personas pueden encontrarlo. Los demás Legacy Controls™ determinan lo que pueden ver.",
    private: "Privado", privateHelp: "Solo las conexiones aprobadas pueden encontrarme.", searchable: "Visible en búsquedas",
    searchableHelp: "Las personas pueden encontrar mi perfil, pero el acceso depende de mis ajustes de visibilidad.", public: "Público",
    publicHelp: "Las personas pueden encontrar mi perfil y ver el contenido que elegí hacer público.", controls: "Revisar otros Legacy Controls™",
    words: "Tres palabras que te describen", first: "Primera palabra", second: "Segunda palabra", third: "Tercera palabra",
    birthplace: "Lugar de nacimiento", optional: "(Opcional)", city: "Ciudad, estado", birthplaceHelp: "Controla la visibilidad pública en Legacy Controls™.",
    location: "Ubicación actual", birthday: "Cumpleaños", birthdayHelp: "Tu cumpleaños aparece en tu calendario familiar. Se comparte según tus ajustes actuales de fechas familiares.",
    birthdaySharing: "Administrar cómo se comparte tu cumpleaños", birthdayInvalid: "Introduce un cumpleaños válido o déjalo en blanco.", motto: "Lema personal",
    saving: "Guardando…", save: "Guardar configuración del perfil", back: "Volver a mi perfil",
    saveFailure: "No se pudo guardar la configuración de tu perfil. Inténtalo de nuevo.", fieldsInvalid: "Completa los campos de configuración del perfil e inténtalo de nuevo.",
    birthplaceInvalid: "El lugar de nacimiento debe tener 120 caracteres o menos.", visibilityInvalid: "Elige una opción válida de visibilidad del perfil.",
    conflict: "No se pudo guardar tu perfil. Revisa las fechas familiares o los cumpleaños existentes e inténtalo de nuevo.", saved: "Se guardó la configuración de tu perfil.",
  },
};
