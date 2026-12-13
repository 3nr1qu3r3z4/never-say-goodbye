import type { Language } from "@/lib/language";

export type ProfileEditorMessages = {
  photo: string; photoIntro: string; photoPreview: (name: string) => string; upload: string;
  preparing: string; preparingPhoto: string; chooseFile: string; displayName: string;
  nameRequired: string; words: string; wordsIntro: string; bio: string; bioIntro: string;
  currentLocation: string; optional: string; city: string; motto: string; saving: string;
  saveProfile: string; previewProfile: string; adjust: string; adjustIntro: string;
  cancelEditing: string; cropPreview: string; reposition: string; squarePreview: string;
  zoom: string; zoomPhoto: string; fit: string; reset: string; cancel: string; savePhoto: string;
  tooLarge: string; wrongType: string; openFailure: string; timeout: string; preparationFailure: string;
  notReady: string; photoSaved: string; cropSaveFailure: string; profileSaved: string; profileSaveFailure: string;
  incomplete: string; nameLength: string; descriptorLength: string; fieldLength: string;
  photoTooLarge: string; photoType: string; photoInvalid: string; bornIn: string; livesIn: string;
  helperErrors: Record<string, string>;
};

export const profileEditorMessages: Record<Language, ProfileEditorMessages> = {
  en: {
    photo: "Profile Photo", photoIntro: "Choose a photo that helps your family recognize you.",
    photoPreview: (name) => `${name} profile preview`, upload: "Upload Profile Photo",
    preparing: "Preparing Photo…", preparingPhoto: "Preparing your photo…",
    chooseFile: "Choose a JPG, JPEG, PNG, WEBP, HEIC, or HEIF profile photo", displayName: "Display Name",
    nameRequired: "Enter a display name.", words: "Three Words That Describe You", wordsIntro: "Share a few words that reflect who you are.",
    bio: "Bio", bioIntro: "Share a brief introduction, background, story, or personal philosophy.",
    currentLocation: "Current Location", optional: "(Optional)", city: "City, State", motto: "Personal Motto",
    saving: "Saving…", saveProfile: "Save Profile", previewProfile: "Preview My Profile", adjust: "Adjust Your Photo",
    adjustIntro: "Drag to position, then adjust the zoom for a square crop.", cancelEditing: "Cancel photo editing",
    cropPreview: "Crop Preview", reposition: "Drag to reposition your profile photo", squarePreview: "Square crop result preview",
    zoom: "Zoom", zoomPhoto: "Zoom profile photo", fit: "Fit", reset: "Reset", cancel: "Cancel", savePhoto: "Save Photo",
    tooLarge: "Choose an image smaller than 20 MB.", wrongType: "Choose a JPG, JPEG, PNG, WEBP, HEIC, or HEIF image.",
    openFailure: "This image could not be opened.", timeout: "Preparing this photo took too long. Please try a smaller image or another photo.",
    preparationFailure: "This photo could not be prepared. Please try another image.",
    notReady: "The photo is not ready to save. Please try again.", photoSaved: "Your profile photo has been saved.",
    cropSaveFailure: "The cropped profile photo could not be saved.", profileSaved: "Your profile has been saved.",
    profileSaveFailure: "Your profile could not be saved. Please try again.",
    incomplete: "Complete the profile fields and try again.", nameLength: "Display Name must be between 1 and 120 characters.",
    descriptorLength: "Each describing word must be 40 characters or fewer.", fieldLength: "One or more profile fields exceed the allowed length.",
    photoTooLarge: "Choose an image smaller than 640 KB after optimization.", photoType: "Choose a JPG, JPEG, PNG, or WEBP image.",
    photoInvalid: "The selected image could not be saved. Please try another.", bornIn: "Born In", livesIn: "Lives In",
    helperErrors: {},
  },
  es: {
    photo: "Foto de perfil", photoIntro: "Elige una foto que ayude a tu familia a reconocerte.",
    photoPreview: (name) => `Vista previa del perfil de ${name}`, upload: "Subir foto de perfil",
    preparing: "Preparando foto…", preparingPhoto: "Preparando tu foto…",
    chooseFile: "Elige una foto de perfil JPG, JPEG, PNG, WEBP, HEIC o HEIF", displayName: "Nombre visible",
    nameRequired: "Introduce un nombre visible.", words: "Tres palabras que te describen", wordsIntro: "Comparte algunas palabras que reflejen quién eres.",
    bio: "Biografía", bioIntro: "Comparte una breve presentación, tus antecedentes, una historia o tu filosofía personal.",
    currentLocation: "Ubicación actual", optional: "(Opcional)", city: "Ciudad, estado", motto: "Lema personal",
    saving: "Guardando…", saveProfile: "Guardar perfil", previewProfile: "Ver vista previa de mi perfil", adjust: "Ajustar tu foto",
    adjustIntro: "Arrastra para colocarla y ajusta el zoom para recortarla en forma cuadrada.", cancelEditing: "Cancelar edición de la foto",
    cropPreview: "Vista previa del recorte", reposition: "Arrastra para cambiar la posición de tu foto de perfil", squarePreview: "Vista previa del recorte cuadrado",
    zoom: "Zoom", zoomPhoto: "Ajustar zoom de la foto de perfil", fit: "Ajustar", reset: "Restablecer", cancel: "Cancelar", savePhoto: "Guardar foto",
    tooLarge: "Elige una imagen de menos de 20 MB.", wrongType: "Elige una imagen JPG, JPEG, PNG, WEBP, HEIC o HEIF.",
    openFailure: "No se pudo abrir esta imagen.", timeout: "La preparación de esta foto tardó demasiado. Prueba con una imagen más pequeña u otra foto.",
    preparationFailure: "No se pudo preparar esta foto. Prueba con otra imagen.",
    notReady: "La foto no está lista para guardarse. Inténtalo de nuevo.", photoSaved: "Se guardó tu foto de perfil.",
    cropSaveFailure: "No se pudo guardar la foto de perfil recortada.", profileSaved: "Se guardó tu perfil.",
    profileSaveFailure: "No se pudo guardar tu perfil. Inténtalo de nuevo.",
    incomplete: "Completa los campos del perfil e inténtalo de nuevo.", nameLength: "El nombre visible debe tener entre 1 y 120 caracteres.",
    descriptorLength: "Cada palabra descriptiva debe tener 40 caracteres o menos.", fieldLength: "Uno o más campos del perfil superan la longitud permitida.",
    photoTooLarge: "Elige una imagen de menos de 640 KB después de optimizarla.", photoType: "Elige una imagen JPG, JPEG, PNG o WEBP.",
    photoInvalid: "No se pudo guardar la imagen seleccionada. Prueba con otra.", bornIn: "Lugar de nacimiento", livesIn: "Lugar de residencia",
    helperErrors: {
      "Choose an image smaller than 20 MB.": "Elige una imagen de menos de 20 MB.",
      "Choose a JPG, JPEG, PNG, WEBP, HEIC, or HEIF image.": "Elige una imagen JPG, JPEG, PNG, WEBP, HEIC o HEIF.",
      "This image could not be opened.": "No se pudo abrir esta imagen.",
      "Preparing this photo took too long. Please try a smaller image or another photo.": "La preparación de esta foto tardó demasiado. Prueba con una imagen más pequeña u otra foto.",
      "This iPhone photo could not be converted. Please try again.": "No se pudo convertir esta foto de iPhone. Inténtalo de nuevo.",
      "Photo cropping is unavailable in this browser.": "Este navegador no permite recortar fotos.",
      "The cropped photo could not be read.": "No se pudo leer la foto recortada.",
      "This browser could not prepare the cropped photo.": "Este navegador no pudo preparar la foto recortada.",
      "This photo is too large to save.": "Esta foto es demasiado grande para guardarla.",
      "The cropped photo could not be prepared.": "No se pudo preparar la foto recortada.",
    },
  },
};

export function profilePhotoError(cause: unknown, language: Language, fallback: string): string {
  if (!(cause instanceof Error)) return fallback;
  if (language === "en") return cause.message;
  const errors = profileEditorMessages.es.helperErrors;
  return Object.prototype.hasOwnProperty.call(errors, cause.message) ? errors[cause.message] : fallback;
}
