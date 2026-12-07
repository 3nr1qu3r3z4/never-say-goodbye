import type { Language } from "@/lib/language";

type OwnerMessages = {
  editContent: string; releasedReadonly: string; title: string; story: string; writtenMessage: string; tags: string;
  photo: string; video: string; audio: string; willRemove: string; noFileSelected: string; removeFile: (kind: string) => string;
  preparingFile: string; saving: string; saveContent: string; uploadFailed: string;
  imageTooLarge: string; imageFormat: string; imageUnreadable: string; photoUnavailable: string; photoTooLarge: string;
  photoServerTooLarge: string; photoServerFormat: string; photoServerInvalid: string;
  audioSignIn: string; audioFileName: string; audioFormat: string; audioSize: string; audioUnavailable: string; audioNotFinished: string; audioMismatch: string; audioExpired: string;
  videoSignIn: string; videoFileName: string; videoFormat: string; videoSize: string; videoUnavailable: string; videoNotFinished: string; videoMismatch: string; videoExpired: string;
  reviewRequired: string; released: string; scheduled: string; reviewInstructions: string; recipient: (name: string) => string;
  intendedRecipient: string; awaiting: string; recipientUnavailable: string; opens: string; localTimeUnavailable: string; archived: string;
  previousReference: string; notActiveSchedule: string; searchLabel: string; search: string; noSearchResults: string; searchFailed: string;
  searchSignIn: string; searchNameInvalid: string; photoFor: (title: string) => string;
  whoFor: string; selectRecipient: string; currentMakers: string; futureMakers: string; placeholders: string; existingRecipient: string;
  releaseDate: string; openTime: string; accountTime: string; waitForTimeZone: string; activateSchedule: string; updateSchedule: string;
  intendedCannotChange: string; reauthorize: string; createClaimLink: string; privateClaimLink: string; claimFrom: (name: string) => string;
  verifyIdentity: string; approveClaim: string; declineClaim: string; releaseNow: string; confirmRelease: string;
  preservedContent: string; fileNameOnly: (label: string, name: string) => string; manageMoment: string;
  restore: string; archive: string; delete: string; confirmRestore: string; confirmDelete: string;
  signIn: string; restricted: string; localTimeTryAgain: string; localTimeChanged: string; chooseRecipientDateTime: string;
  ambiguousTime: string; chooseAvailableRecipientTime: string; scheduleActive: string; chooseMoment: string; originalRecipientUnavailable: string; recipientReauthorized: string;
  claimUnavailable: string; shareClaimLink: string; chooseClaimDecision: string; claimNoLongerAvailable: string;
  claimRecipientMismatch: string; recipientApproved: string; claimDeclined: string; releaseUnavailable: string;
  alreadyReleased: string; momentReleased: string; momentUnavailable: string; momentDeleted: string;
  invalidContent: string; contentReleasedDuringEdit: string; saveNotFound: string; saveReleased: string; saveConflict: string;
  invalidFiles: string; videoMissing: string; audioMissing: string; saveFailed: string; changesSaved: string;
};

export const cannotOpenUntilOwnerMessages: Record<Language, OwnerMessages> = {
  en: {
    editContent: "Edit content", releasedReadonly: "Content becomes permanently read-only when this Moment is released.",
    title: "Title", story: "Story", writtenMessage: "Written message", tags: "Tags", photo: "Photo", video: "Video", audio: "Audio",
    willRemove: "Will be removed when saved.", noFileSelected: "No file selected.", removeFile: (kind) => `Remove ${kind}`,
    preparingFile: "Preparing your file…", saving: "Saving…", saveContent: "Save content", uploadFailed: "The file could not be uploaded. Try again.",
    imageTooLarge: "Choose an image smaller than 20 MB.", imageFormat: "Choose a JPG, JPEG, PNG, WEBP, HEIC, or HEIF image.",
    imageUnreadable: "This image could not be opened.", photoUnavailable: "Photo preparation is unavailable in this browser.",
    photoTooLarge: "This photo is too large to save. Please try another image.",
    photoServerTooLarge: "Choose an image smaller than 640 KB after optimization.",
    photoServerFormat: "Choose a JPG, JPEG, PNG, or WEBP image.",
    photoServerInvalid: "The selected image could not be saved. Please try another.",
    audioSignIn: "Sign in to upload audio.", audioFileName: "Choose audio with a valid file name.",
    audioFormat: "Choose an MP3, M4A, or WAV audio file.", audioSize: "Choose audio up to 100 MiB.",
    audioUnavailable: "This audio upload is not available.", audioNotFinished: "The audio upload did not finish. Please try again.",
    audioMismatch: "The uploaded audio did not match the selected file. Please try again.", audioExpired: "This audio upload is no longer available.",
    videoSignIn: "Sign in to upload a video.", videoFileName: "Choose a video with a valid file name.",
    videoFormat: "Choose an MP4, MOV, or M4V video.", videoSize: "Choose a video up to 100 MiB.",
    videoUnavailable: "This video upload is not available.", videoNotFinished: "The video upload did not finish. Please try again.",
    videoMismatch: "The uploaded video did not match the selected file. Please try again.", videoExpired: "This video upload is no longer available.",
    reviewRequired: "Review Required", released: "Released · Read-only", scheduled: "Scheduled",
    reviewInstructions: "This Moment is inactive. Review the content, choose an intended recipient and a concrete date, then activate it.",
    recipient: (name) => `Recipient: ${name}`, intendedRecipient: "Intended recipient", awaiting: " · Awaiting claim or re-authorization",
    recipientUnavailable: "Recipient unavailable. Owner review is required.", opens: "Opens", localTimeUnavailable: "Local time unavailable",
    archived: " · Archived", previousReference: "Previously saved reference", notActiveSchedule: "This is not an active schedule.",
    searchLabel: "Find a searchable Moment Maker™", search: "Search", noSearchResults: "No searchable Moment Makers found.",
    searchFailed: "The search could not be completed. Please try again.", whoFor: "Who is this for?", selectRecipient: "Select a recipient",
    searchSignIn: "Sign in to search for a Moment Maker™.", searchNameInvalid: "Enter a name of 1 to 100 characters.",
    photoFor: (title) => `Photo for ${title}`,
    currentMakers: "Current Moment Makers", futureMakers: "Future Moment Makers™", placeholders: "Family Placeholders™", existingRecipient: "Existing recipient",
    releaseDate: "Release date", openTime: "Open time", accountTime: "Dates and times use your account’s local time.",
    waitForTimeZone: "Your local time is unavailable. Please wait or try again above.", activateSchedule: "Activate schedule",
    updateSchedule: "Update schedule", intendedCannotChange: "The intended recipient cannot be changed after release.",
    reauthorize: "Re-authorize intended recipient", createClaimLink: "Create private claim link", privateClaimLink: "Private claim link",
    claimFrom: (name) => `Claim request from ${name}.`, verifyIdentity: "Confirm their identity independently; a name alone is not proof.",
    approveClaim: "Approve claim", declineClaim: "Decline", releaseNow: "Release now",
    confirmRelease: "Release now? This is irreversible and the content will become read-only.",
    preservedContent: "Your preserved content", fileNameOnly: (label, name) => `${label}: ${name} (file name only; not uploaded)`,
    manageMoment: "Manage Moment", restore: "Restore", archive: "Archive", delete: "Delete permanently",
    confirmRestore: "Restore this Moment? Its assigned recipient can immediately open it.",
    confirmDelete: "Permanently delete this Moment and its contents? This cannot be undone.",
    signIn: "Sign in to use Cannot Open Until™.", restricted: "Cannot Open Until™ is currently limited to approved accounts.",
    localTimeTryAgain: "Your local time is unavailable. Please refresh the page and try again.",
    localTimeChanged: "Your local time has changed. Please refresh the page and review the opening time.",
    chooseRecipientDateTime: "Choose a recipient and a valid date and time.",
    ambiguousTime: "That local time occurs twice or does not exist on this date. Please choose a nearby time.",
    chooseAvailableRecipientTime: "Choose an available recipient and a valid future date and time. Released Moments cannot be rescheduled.",
    scheduleActive: "The schedule is active.", chooseMoment: "Choose an available Moment.",
    originalRecipientUnavailable: "The original recipient is unavailable or has not been approved.",
    recipientReauthorized: "The intended recipient has been re-authorized.", claimUnavailable: "A claim is pending, already approved, or no longer available.",
    shareClaimLink: "Share this private link with the intended recipient. It expires in seven days.",
    chooseClaimDecision: "Choose a valid claim decision.", claimNoLongerAvailable: "This claim is no longer available.",
    claimRecipientMismatch: "This claim does not match the confirmed recipient. Review it before granting access.",
    recipientApproved: "The intended recipient was approved.", claimDeclined: "The claim was declined.",
    releaseUnavailable: "This Moment is not available for release.", alreadyReleased: "This Moment has already been released.",
    momentReleased: "The Moment has been released.", momentUnavailable: "This Moment is no longer available.",
    momentDeleted: "The Moment was deleted.", invalidContent: "Check the content and selected files, then try again.",
    contentReleasedDuringEdit: "This Moment was released while you were editing. Its contents are now read-only.",
    saveNotFound: "This Moment is no longer available.", saveReleased: "This Moment has been released and is read-only.",
    saveConflict: "This Moment changed elsewhere. Reload it before saving.", invalidFiles: "Check the selected files and try again.",
    videoMissing: "The video is no longer available. Upload it again.", audioMissing: "The audio is no longer available. Upload it again.",
    saveFailed: "The Moment could not be saved.", changesSaved: "Changes saved.",
  },
  es: {
    editContent: "Editar contenido", releasedReadonly: "El contenido será de solo lectura permanentemente cuando se libere este momento.",
    title: "Título", story: "Historia", writtenMessage: "Mensaje escrito", tags: "Etiquetas", photo: "Foto", video: "Video", audio: "Audio",
    willRemove: "Se eliminará al guardar.", noFileSelected: "No se seleccionó ningún archivo.", removeFile: (kind) => `Quitar ${kind}`,
    preparingFile: "Preparando el archivo…", saving: "Guardando…", saveContent: "Guardar contenido", uploadFailed: "No se pudo subir el archivo. Inténtalo de nuevo.",
    imageTooLarge: "Elige una imagen de menos de 20 MB.", imageFormat: "Elige una imagen JPG, JPEG, PNG, WEBP, HEIC o HEIF.",
    imageUnreadable: "No se pudo abrir esta imagen.", photoUnavailable: "La preparación de fotos no está disponible en este navegador.",
    photoTooLarge: "Esta foto es demasiado grande para guardarla. Prueba con otra imagen.",
    photoServerTooLarge: "Elige una imagen de menos de 640 KB después de optimizarla.",
    photoServerFormat: "Elige una imagen JPG, JPEG, PNG o WEBP.",
    photoServerInvalid: "No se pudo guardar la imagen seleccionada. Prueba con otra.",
    audioSignIn: "Inicia sesión para subir audio.", audioFileName: "Elige un archivo de audio con un nombre válido.",
    audioFormat: "Elige un archivo de audio MP3, M4A o WAV.", audioSize: "Elige un archivo de audio de hasta 100 MiB.",
    audioUnavailable: "Esta carga de audio no está disponible.", audioNotFinished: "No se completó la carga de audio. Inténtalo de nuevo.",
    audioMismatch: "El audio subido no coincide con el archivo seleccionado. Inténtalo de nuevo.", audioExpired: "Esta carga de audio ya no está disponible.",
    videoSignIn: "Inicia sesión para subir un video.", videoFileName: "Elige un video con un nombre de archivo válido.",
    videoFormat: "Elige un video MP4, MOV o M4V.", videoSize: "Elige un video de hasta 100 MiB.",
    videoUnavailable: "Esta carga de video no está disponible.", videoNotFinished: "No se completó la carga del video. Inténtalo de nuevo.",
    videoMismatch: "El video subido no coincide con el archivo seleccionado. Inténtalo de nuevo.", videoExpired: "Esta carga de video ya no está disponible.",
    reviewRequired: "Revisión requerida", released: "Liberado · Solo lectura", scheduled: "Programado",
    reviewInstructions: "Este momento está inactivo. Revisa el contenido, elige un destinatario y una fecha concreta, y actívalo.",
    recipient: (name) => `Destinatario: ${name}`, intendedRecipient: "Destinatario previsto", awaiting: " · Pendiente de reclamación o nueva autorización",
    recipientUnavailable: "Destinatario no disponible. Se requiere la revisión del propietario.", opens: "Se abre",
    localTimeUnavailable: "Hora local no disponible", archived: " · Archivado", previousReference: "Referencia guardada anteriormente",
    notActiveSchedule: "Esta no es una programación activa.", searchLabel: "Buscar un creador de momentos", search: "Buscar",
    noSearchResults: "No se encontraron Moment Makers disponibles para búsqueda.",
    searchFailed: "No se pudo completar la búsqueda. Inténtalo de nuevo.", whoFor: "¿Para quién es?", selectRecipient: "Selecciona un destinatario",
    searchSignIn: "Inicia sesión para buscar un Moment Maker™.", searchNameInvalid: "Introduce un nombre de 1 a 100 caracteres.",
    photoFor: (title) => `Foto de ${title}`,
    currentMakers: "Creadores de momentos actuales", futureMakers: "Future Moment Makers™", placeholders: "Family Placeholders™",
    existingRecipient: "Destinatario existente", releaseDate: "Fecha de liberación", openTime: "Hora de apertura",
    accountTime: "Las fechas y horas usan la hora local de tu cuenta.",
    waitForTimeZone: "La hora local no está disponible. Espera o vuelve a intentarlo arriba.",
    activateSchedule: "Activar programación", updateSchedule: "Actualizar programación",
    intendedCannotChange: "El destinatario previsto no se puede cambiar después de la liberación.",
    reauthorize: "Volver a autorizar al destinatario previsto", createClaimLink: "Crear enlace privado de reclamación",
    privateClaimLink: "Enlace privado de reclamación", claimFrom: (name) => `Solicitud de reclamación de ${name}.`,
    verifyIdentity: "Confirma su identidad de forma independiente; un nombre por sí solo no es una prueba.",
    approveClaim: "Aprobar reclamación", declineClaim: "Rechazar", releaseNow: "Liberar ahora",
    confirmRelease: "¿Liberar ahora? Esta acción es irreversible y el contenido será de solo lectura.",
    preservedContent: "Tu contenido conservado", fileNameOnly: (label, name) => `${label}: ${name} (solo nombre del archivo; no se subió)`,
    manageMoment: "Administrar momento", restore: "Restaurar", archive: "Archivar", delete: "Eliminar permanentemente",
    confirmRestore: "¿Restaurar este momento? El destinatario asignado podrá abrirlo de inmediato.",
    confirmDelete: "¿Eliminar permanentemente este momento y su contenido? Esta acción no se puede deshacer.",
    signIn: "Inicia sesión para usar Cannot Open Until™.",
    restricted: "Cannot Open Until™ está limitado actualmente a cuentas aprobadas.",
    localTimeTryAgain: "La hora local no está disponible. Actualiza la página e inténtalo de nuevo.",
    localTimeChanged: "La hora local cambió. Actualiza la página y revisa la hora de apertura.",
    chooseRecipientDateTime: "Elige un destinatario y una fecha y hora válidas.",
    ambiguousTime: "Esa hora local ocurre dos veces o no existe en esta fecha. Elige una hora cercana.",
    chooseAvailableRecipientTime: "Elige un destinatario disponible y una fecha y hora futuras válidas. Los momentos liberados no se pueden reprogramar.",
    scheduleActive: "La programación está activa.", chooseMoment: "Elige un momento disponible.",
    originalRecipientUnavailable: "El destinatario original no está disponible o no ha sido aprobado.",
    recipientReauthorized: "Se volvió a autorizar al destinatario previsto.",
    claimUnavailable: "Hay una reclamación pendiente, ya aprobada o que ya no está disponible.",
    shareClaimLink: "Comparte este enlace privado con el destinatario previsto. Caduca en siete días.",
    chooseClaimDecision: "Elige una decisión válida para la reclamación.", claimNoLongerAvailable: "Esta reclamación ya no está disponible.",
    claimRecipientMismatch: "Esta reclamación no corresponde al destinatario confirmado. Revísala antes de conceder acceso.",
    recipientApproved: "Se aprobó al destinatario previsto.", claimDeclined: "Se rechazó la reclamación.",
    releaseUnavailable: "Este momento no está disponible para su liberación.", alreadyReleased: "Este momento ya se liberó.",
    momentReleased: "Se liberó el momento.", momentUnavailable: "Este momento ya no está disponible.",
    momentDeleted: "Se eliminó el momento.", invalidContent: "Revisa el contenido y los archivos seleccionados e inténtalo de nuevo.",
    contentReleasedDuringEdit: "Este momento se liberó mientras lo editabas. Su contenido ahora es de solo lectura.",
    saveNotFound: "Este momento ya no está disponible.", saveReleased: "Este momento se liberó y es de solo lectura.",
    saveConflict: "Este momento cambió en otro lugar. Vuelve a cargarlo antes de guardar.",
    invalidFiles: "Revisa los archivos seleccionados e inténtalo de nuevo.",
    videoMissing: "El video ya no está disponible. Vuelve a subirlo.", audioMissing: "El audio ya no está disponible. Vuelve a subirlo.",
    saveFailed: "No se pudo guardar el momento.", changesSaved: "Se guardaron los cambios.",
  },
};

export function localizeCannotOpenUntilClientError(error: string, language: Language, fallback: string) {
  const messages = cannotOpenUntilOwnerMessages[language];
  const translations: Record<string, string> = language === "es" ? {
    "Sign in to search for a Moment Maker™.": messages.searchSignIn,
    "Enter a name of 1 to 100 characters.": messages.searchNameInvalid,
    "Choose an image smaller than 20 MB.": messages.imageTooLarge,
    "Choose a JPG, JPEG, PNG, WEBP, HEIC, or HEIF image.": messages.imageFormat,
    "This image could not be opened.": messages.imageUnreadable,
    "Photo preparation is unavailable in this browser.": messages.photoUnavailable,
    "This photo is too large to save. Please try another image.": messages.photoTooLarge,
    "Sign in to upload audio.": messages.audioSignIn,
    "Choose audio with a valid file name.": messages.audioFileName,
    "Choose an MP3, M4A, or WAV audio file.": messages.audioFormat,
    "Choose audio up to 100 MiB.": messages.audioSize,
    "This audio upload is not available.": messages.audioUnavailable,
    "The audio upload did not finish. Please try again.": messages.audioNotFinished,
    "The uploaded audio did not match the selected file. Please try again.": messages.audioMismatch,
    "This audio upload is no longer available.": messages.audioExpired,
    "Sign in to upload a video.": messages.videoSignIn,
    "Choose a video with a valid file name.": messages.videoFileName,
    "Choose an MP4, MOV, or M4V video.": messages.videoFormat,
    "Choose a video up to 100 MiB.": messages.videoSize,
    "This video upload is not available.": messages.videoUnavailable,
    "The video upload did not finish. Please try again.": messages.videoNotFinished,
    "The uploaded video did not match the selected file. Please try again.": messages.videoMismatch,
    "This video upload is no longer available.": messages.videoExpired,
  } : {};
  return translations[error] ?? fallback;
}
