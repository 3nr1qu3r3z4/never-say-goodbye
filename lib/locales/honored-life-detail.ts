import type { Language } from "@/lib/language";

type Messages = {
  description: string; shared: string; relationshipTo: string; owner: string; previous: string; positionUnchanged: string; detached: string;
  birthDate: string; birthYear: string; passingDate: string; passingYear: string; memorialDate: string; story: string; notes: string;
  photo: string; photoAlt: (name: string) => string; replace: string; adjust: string; cropPreview: string; zoom: string; zoomPhoto: string;
  horizontal: string; horizontalPhoto: string; vertical: string; verticalPhoto: string; applyCrop: string; cancel: string; discard: string;
  show: string; hideExplanation: string; contributed: (name: string, date: string) => string; save: string; cropFirst: string;
  invalidYear: string; openPhoto: string; cropFailure: string;
  signIn: string; invalidFields: string; invalidRelationship: string; invalidDates: string; inconsistentDates: string; saveFailure: string; saved: string;
};

export const honoredLifeDetailMessages: Record<Language, Messages> = {
  en: {
    description: "View an Honored Life™.", shared: "This Honored Life™ is shared with members of this tree. Only its contributor can make changes.",
    relationshipTo: "Relationship to", owner: "Tree owner", previous: "Previously selected person (no longer available)",
    positionUnchanged: "Tree positioning remains unchanged because you no longer belong to this tree.", detached: "This memorial is no longer linked to a Legacy Tree™. Your memorial remains preserved.",
    birthDate: "Birth Date", birthYear: "Birth Year", passingDate: "Passing Date", passingYear: "Passing Year", memorialDate: "Memorial Date", story: "Short Story", notes: "Family Notes",
    photo: "Profile Photo", photoAlt: (name) => `Photo of ${name}`, replace: "Choose a replacement photo", adjust: "Adjust photo", cropPreview: "Photo crop preview",
    zoom: "Zoom", zoomPhoto: "Zoom photo", horizontal: "Horizontal position", horizontalPhoto: "Horizontal photo position", vertical: "Vertical position", verticalPhoto: "Vertical photo position",
    applyCrop: "Apply crop", cancel: "Cancel", discard: "Discard photo changes", show: "Show this person on the Legacy Tree™",
    hideExplanation: "To hide this person, first reposition anyone placed relative to them. Hiding them does not remove their memories.",
    contributed: (name, date) => `Contributed by ${name} · Created ${date}`, save: "Save changes", cropFirst: "Apply or cancel the crop before saving.",
    invalidYear: "Enter a year from 1000 to 9999.", openPhoto: "This photo could not be opened.", cropFailure: "The photo could not be cropped.",
    signIn: "Sign in to manage an Honored Life.", invalidFields: "Enter a name and relationship, a story of at most 1,000 characters, and notes of at most 2,000 characters.",
    invalidRelationship: "Choose an available person for the relationship.", invalidDates: "Enter valid dates and years.",
    inconsistentDates: "Make sure the dates and years agree and the passing and memorial dates follow the birth date.",
    saveFailure: "Unable to save. Only the contributor can edit this record. Tree positioning and family notes require current tree membership. Choose a valid relationship without cycles; a person cannot be hidden while others are positioned relative to them.",
    saved: "Honored Life™ saved.",
  },
  es: {
    description: "Consulta un Honored Life™.", shared: "Este Honored Life™ se comparte con los miembros de este árbol. Solo su colaborador puede hacer cambios.",
    relationshipTo: "Relación con", owner: "Propietario del árbol", previous: "Persona seleccionada anteriormente (ya no disponible)",
    positionUnchanged: "La posición en el árbol no cambia porque ya no perteneces a este árbol.", detached: "Este homenaje ya no está vinculado a un Legacy Tree™. Tu homenaje permanece conservado.",
    birthDate: "Fecha de nacimiento", birthYear: "Año de nacimiento", passingDate: "Fecha de fallecimiento", passingYear: "Año de fallecimiento", memorialDate: "Fecha conmemorativa", story: "Historia breve", notes: "Notas familiares",
    photo: "Foto de perfil", photoAlt: (name) => `Foto de ${name}`, replace: "Elegir una foto de reemplazo", adjust: "Ajustar foto", cropPreview: "Vista previa del recorte de la foto",
    zoom: "Zoom", zoomPhoto: "Ajustar zoom de la foto", horizontal: "Posición horizontal", horizontalPhoto: "Posición horizontal de la foto", vertical: "Posición vertical", verticalPhoto: "Posición vertical de la foto",
    applyCrop: "Aplicar recorte", cancel: "Cancelar", discard: "Descartar cambios de la foto", show: "Mostrar a esta persona en el Legacy Tree™",
    hideExplanation: "Para ocultar a esta persona, primero cambia la posición de quienes estén colocados en relación con ella. Ocultarla no elimina sus recuerdos.",
    contributed: (name, date) => `Compartido por ${name} · Creado ${date}`, save: "Guardar cambios", cropFirst: "Aplica o cancela el recorte antes de guardar.",
    invalidYear: "Introduce un año entre 1000 y 9999.", openPhoto: "No se pudo abrir esta foto.", cropFailure: "No se pudo recortar la foto.",
    signIn: "Inicia sesión para administrar un Honored Life.", invalidFields: "Introduce un nombre y una relación, una historia de hasta 1.000 caracteres y notas de hasta 2.000 caracteres.",
    invalidRelationship: "Elige una persona disponible para la relación.", invalidDates: "Introduce fechas y años válidos.",
    inconsistentDates: "Comprueba que las fechas y los años coincidan y que las fechas de fallecimiento y conmemoración sean iguales o posteriores a la fecha de nacimiento.",
    saveFailure: "No se pudo guardar. Solo el colaborador puede editar este registro. La posición en el árbol y las notas familiares requieren pertenecer actualmente al árbol. Elige una relación válida sin ciclos; no se puede ocultar a una persona mientras otras estén colocadas en relación con ella.",
    saved: "Se guardó el Honored Life™.",
  },
};
