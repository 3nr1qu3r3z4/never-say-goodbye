import type { Language } from "@/lib/language";

type Messages = {
  description: string; back: string; intro: string; yours: string; detached: string; shown: string; hidden: string; view: string; empty: string; create: string;
  noTree: string; visitTree: string; viewTree: string; another: string; newPlaceholder: string; explanation: string;
  years: (born: number | null, passed: number | null) => string; name: string; relationship: string; birth: string; passing: string; story: string; photo: string;
  preparing: string; ready: string; choosePhoto: string; removePhoto: string; saving: string; submit: string;
  requiredName: string; requiredRelationship: string; requiredTree: string; invalidDate: string;
  photoTooLarge: string; photoOpen: string; photoUnavailable: string; photoPrepare: string; photoFailure: string;
  signIn: string; invalidFields: string; invalidDates: string; duplicate: string; saveFailure: string; saved: string;
};

export const honoredLifeCreateMessages: Record<Language, Messages> = {
  en: {
    description: "Preserve and manage Honored Lives™ in your family.", back: "← My Legacy",
    intro: "Preserve a loved one's story as part of your family's Legacy Tree™. Honored Lives are visible to their creators, members of the selected tree, and anyone explicitly granted access.",
    yours: "Your and shared Honored Lives™", detached: "No longer linked to a Legacy Tree™", shown: "Shown on Legacy Tree™", hidden: "Hidden from Legacy Tree™",
    view: "View Honored Life™", empty: "You have no created or shared Honored Lives™ yet.", create: "Create an Honored Life™",
    noTree: "A tree owner or administrator can create an Honored Life.", visitTree: "Visit your Legacy Tree™", viewTree: "View your Legacy Tree™", another: "Honor another life",
    newPlaceholder: "Create a new placeholder",
    explanation: "Choosing an existing placeholder updates its name, relationship and birth date. Birth dates can appear in the tree calendar when imports are enabled. All members of this tree can see the Honored Life. Changing the tree or placeholder clears the story, passing date and photo.",
    years: (born, passed) => `Existing years: born ${born ?? "unknown"}; passed ${passed ?? "unknown"}. Full dates must match recorded years.`,
    name: "Name", relationship: "Relationship", birth: "Birth Date (optional)", passing: "Passing Date (optional)", story: "Short Story (optional)", photo: "Profile Photo (optional)",
    preparing: "Preparing photo…", ready: "Photo ready.", choosePhoto: "Choose a photo up to 20 MB.", removePhoto: "Remove photo", saving: "Saving…", submit: "Create Honored Life",
    requiredName: "Enter a name.", requiredRelationship: "Enter a relationship.", requiredTree: "Choose a tree.", invalidDate: "Enter a valid date in year 1000 or later.",
    photoTooLarge: "Choose an image smaller than 20 MB.", photoOpen: "This image could not be opened.", photoUnavailable: "Photo preparation is unavailable in this browser.", photoPrepare: "This browser could not prepare the photo.", photoFailure: "The photo could not be prepared.",
    signIn: "Sign in to honor a life.", invalidFields: "Choose a tree and enter a name, relationship, and story of at most 1,000 characters.",
    invalidDates: "Enter valid dates, with the passing date on or after the birth date.", duplicate: "This Family Placeholder already has an Honored Life.",
    saveFailure: "Unable to save. Check your tree administrator access and that dates match existing placeholder years and memorial date.", saved: "Honored Life added to your Legacy Tree™.",
  },
  es: {
    description: "Conserva y administra los Honored Lives™ de tu familia.", back: "← Mi legado",
    intro: "Conserva la historia de un ser querido como parte del Legacy Tree™ de tu familia. Los Honored Lives son visibles para sus creadores, los miembros del árbol seleccionado y las personas con acceso explícito.",
    yours: "Tus Honored Lives™ y los compartidos contigo", detached: "Ya no está vinculado a un Legacy Tree™", shown: "Visible en Legacy Tree™", hidden: "Oculto en Legacy Tree™",
    view: "Ver Honored Life™", empty: "Aún no tienes Honored Lives™ creados ni compartidos contigo.", create: "Crear un Honored Life™",
    noTree: "El propietario o administrador de un árbol puede crear un Honored Life.", visitTree: "Visita tu Legacy Tree™", viewTree: "Ver tu Legacy Tree™", another: "Honrar otra vida",
    newPlaceholder: "Crear un nuevo familiar sin cuenta",
    explanation: "Elegir un familiar sin cuenta existente actualiza su nombre, relación y fecha de nacimiento. Las fechas de nacimiento pueden aparecer en el calendario del árbol cuando se habilitan las importaciones. Todos los miembros de este árbol pueden ver el Honored Life. Cambiar el árbol o el familiar sin cuenta borra la historia, la fecha de fallecimiento y la foto.",
    years: (born, passed) => `Años existentes: nacimiento ${born ?? "desconocido"}; fallecimiento ${passed ?? "desconocido"}. Las fechas completas deben coincidir con los años registrados.`,
    name: "Nombre", relationship: "Relación", birth: "Fecha de nacimiento (opcional)", passing: "Fecha de fallecimiento (opcional)", story: "Historia breve (opcional)", photo: "Foto de perfil (opcional)",
    preparing: "Preparando foto…", ready: "Foto lista.", choosePhoto: "Elige una foto de hasta 20 MB.", removePhoto: "Eliminar foto", saving: "Guardando…", submit: "Crear Honored Life",
    requiredName: "Introduce un nombre.", requiredRelationship: "Introduce una relación.", requiredTree: "Elige un árbol.", invalidDate: "Introduce una fecha válida a partir del año 1000.",
    photoTooLarge: "Elige una imagen de menos de 20 MB.", photoOpen: "No se pudo abrir esta imagen.", photoUnavailable: "Este navegador no permite preparar fotos.", photoPrepare: "Este navegador no pudo preparar la foto.", photoFailure: "No se pudo preparar la foto.",
    signIn: "Inicia sesión para honrar una vida.", invalidFields: "Elige un árbol e introduce un nombre, una relación y una historia de hasta 1.000 caracteres.",
    invalidDates: "Introduce fechas válidas; la fecha de fallecimiento debe ser igual o posterior a la de nacimiento.", duplicate: "Este familiar sin cuenta ya tiene un Honored Life.",
    saveFailure: "No se pudo guardar. Comprueba tu acceso de administrador al árbol y que las fechas coincidan con los años y la fecha conmemorativa del familiar sin cuenta.", saved: "Se añadió el Honored Life a tu Legacy Tree™.",
  },
};
