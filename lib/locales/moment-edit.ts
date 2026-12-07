import type { Language } from "@/lib/language";

type MomentEditMessages = {
  back: string; sharedHeading: string; sharedIntro: string; futureBack: string; futureHeading: string; futureIntro: string;
  title: string; titleRequired: string; story: string; tags: string; saving: string; save: string; signIn: string; invalid: string;
  unavailable: string; conflict: string; contentRequired: string; changed: string; saved: string;
  sharedMetadata: string; sharedMetadataDescription: string; futureMetadata: string; futureMetadataDescription: string;
};

export const momentEditMessages: Record<Language, MomentEditMessages> = {
  en: {
    back: "Back to Moment", sharedHeading: "Edit Shared Moment",
    sharedIntro: "Update your title, story, or tags. Your audience and media will stay the same.",
    futureBack: "Back to Future Moment Maker™", futureHeading: "Edit Future Moment",
    futureIntro: "Update your title, story, or tags. The recipient and media will stay the same. Editing ends when this Future Moment Maker is claimed.",
    title: "Title", titleRequired: "Enter a title.", story: "Story", tags: "Tags", saving: "Saving…", save: "Save changes",
    signIn: "Sign in to edit a Moment.", invalid: "Check the title, story, and tags, then try again.",
    unavailable: "This Moment is no longer available to edit.", conflict: "This Moment changed elsewhere. Reload it before saving.",
    contentRequired: "Keep a story, written message, photo, video, or audio in your Moment.",
    changed: "This Moment changed or is no longer available. Reload it before saving.", saved: "Changes saved.",
    sharedMetadata: "Edit Shared Moment | Never Say Goodbye", futureMetadata: "Edit Future Moment | Never Say Goodbye",
    sharedMetadataDescription: "Edit the title, story, and tags of a Shared Moment.",
    futureMetadataDescription: "Edit the title, story, and tags of a Future Moment.",
  },
  es: {
    back: "Volver al momento", sharedHeading: "Editar momento compartido",
    sharedIntro: "Actualiza el título, la historia o las etiquetas. La audiencia y los archivos no cambiarán.",
    futureBack: "Volver a Future Moment Maker™", futureHeading: "Editar momento futuro",
    futureIntro: "Actualiza el título, la historia o las etiquetas. El destinatario y los archivos no cambiarán. La edición termina cuando se reclame este Future Moment Maker.",
    title: "Título", titleRequired: "Introduce un título.", story: "Historia", tags: "Etiquetas", saving: "Guardando…", save: "Guardar cambios",
    signIn: "Inicia sesión para editar un momento.", invalid: "Revisa el título, la historia y las etiquetas e inténtalo de nuevo.",
    unavailable: "Este momento ya no está disponible para editarlo.", conflict: "Este momento cambió en otro lugar. Vuelve a cargarlo antes de guardar.",
    contentRequired: "Conserva una historia, un mensaje escrito, una foto, un video o un audio en tu momento.",
    changed: "Este momento cambió o ya no está disponible. Vuelve a cargarlo antes de guardar.", saved: "Cambios guardados.",
    sharedMetadata: "Editar momento compartido | Never Say Goodbye", futureMetadata: "Editar momento futuro | Never Say Goodbye",
    sharedMetadataDescription: "Edita el título, la historia y las etiquetas de un momento compartido.",
    futureMetadataDescription: "Edita el título, la historia y las etiquetas de un momento futuro.",
  },
};
