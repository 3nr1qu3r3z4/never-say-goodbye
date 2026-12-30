import type { Language } from "@/lib/language";
import type { MomentKind } from "@/lib/moment-types";

type Messages = {
  membership: string; heading: string; intro: string; moments: string; kindsIntro: string; manageCapsule: string;
  kinds: Record<MomentKind, string>; archived: string; active: string; story: string; photo: string; photos: string;
  video: string; audio: string; noMedia: string; manageMoment: string; noMoments: string;
  makerIntro: string; legacyStatus: string; noMakers: string;
  archive: string; restore: string; saving: string; archiveLabel: (name: string) => string; restoreLabel: (name: string) => string;
  restoreWarning: string; delete: string; deleteLabel: (name: string) => string; deleteTitle: string; cleanupPending: string;
  close: string; deleteDescription: string; deleteItems: string; capsuleContent: string; futureContent: string;
  irreversible: string; cancel: string; deleting: string; deletePermanently: string; deleteFailed: string;
  signInManage: string; invalidItem: string; unavailableItem: string; archivedSuccess: string; restoredSuccess: string;
  signInDelete: string; notFound: string; unavailableDelete: string;
};

export const contentManagementMessages: Record<Language, Messages> = {
  en: {
    membership: "Membership & Usage", heading: "Manage Content",
    intro: "Archiving a Moment hides the whole Moment, including its story, photo, video and audio, and removes it from usage. Restore it anytime; all its contents count again. Grandfathered Legacy Forever accounts retain no membership limits.",
    moments: "Your Moments", kindsIntro: "Shared, Personal, Cannot Open Until™ and Future Moment Maker™ Moments are listed here.",
    manageCapsule: "Manage Cannot Open Until™ Moments",
    kinds: { shared: "shared", personal: "personal", "cannot-open-until": "cannot open until", "future-moment-maker": "future moment maker" },
    archived: "Archived", active: "Active", story: "Story", photo: "Photo", photos: "Photos", video: "Video", audio: "Audio",
    noMedia: "No counted media or story", manageMoment: "Manage this Moment", noMoments: "You have no published Moments yet.",
    makerIntro: "Archiving hides a person from your tree, calendar and search until restored. Family relationships and dates are preserved, but the tree layout may change. Related Moments remain active and can be managed separately.",
    legacyStatus: "The original status is unavailable. Restoring this older record sets it to Awaiting Claim.", noMakers: "You have no Future Moment Makers yet.",
    archive: "Archive", restore: "Restore", saving: "Saving…", archiveLabel: (name) => `Archive ${name}`, restoreLabel: (name) => `Restore ${name}`,
    restoreWarning: "Restore this Moment? If it has been released, its assigned recipient can immediately open it.",
    delete: "Delete", deleteLabel: (name) => `Delete ${name}`, deleteTitle: "Delete Moment?",
    cleanupPending: "The Moment was deleted, but some media could not be removed yet. Media cleanup will be retried automatically.",
    close: "Close", deleteDescription: "This action permanently deletes the entire Moment and all associated content.",
    deleteItems: "The following will be deleted:", capsuleContent: "Cannot Open Until™ content", futureContent: "Future Moment Maker™ content",
    irreversible: "This action cannot be undone.", cancel: "Cancel", deleting: "Deleting…", deletePermanently: "Delete Permanently",
    deleteFailed: "This Moment could not be deleted. Please try again.",
    signInManage: "Sign in to manage your content.", invalidItem: "Choose an available item to manage.",
    unavailableItem: "This item is no longer available for that action.", archivedSuccess: "Archived.", restoredSuccess: "Restored.",
    signInDelete: "Sign in to delete a Moment.", notFound: "This Moment could not be found.",
    unavailableDelete: "This Moment is no longer available to delete.",
  },
  es: {
    membership: "Membresía y uso", heading: "Administrar contenido",
    intro: "Al archivar un momento se oculta el momento completo, incluida su historia, foto, video y audio, y deja de contar para el uso. Puedes restaurarlo en cualquier momento; todo su contenido volverá a contar. Las cuentas Legacy Forever con acceso integrado conservan todos sus beneficios sin límites.",
    moments: "Tus momentos", kindsIntro: "Aquí aparecen los momentos compartidos, personales, Cannot Open Until™ y Future Moment Maker™.",
    manageCapsule: "Administrar momentos Cannot Open Until™",
    kinds: { shared: "compartido", personal: "personal", "cannot-open-until": "Cannot Open Until™", "future-moment-maker": "Future Moment Maker™" },
    archived: "Archivado", active: "Activo", story: "Historia", photo: "Foto", photos: "Fotos", video: "Video", audio: "Audio",
    noMedia: "Sin historia ni archivos que cuenten para el uso", manageMoment: "Administrar este momento", noMoments: "Aún no tienes momentos publicados.",
    makerIntro: "Al archivar a una persona, esta se oculta de tu árbol, calendario y búsqueda hasta que la restaures. Se conservan las relaciones y fechas familiares, pero la disposición del árbol puede cambiar. Los momentos relacionados permanecen activos y se pueden administrar por separado.",
    legacyStatus: "El estado original no está disponible. Al restaurar este registro anterior, quedará pendiente de reclamación.", noMakers: "Aún no tienes Future Moment Makers.",
    archive: "Archivar", restore: "Restaurar", saving: "Guardando…", archiveLabel: (name) => `Archivar ${name}`, restoreLabel: (name) => `Restaurar ${name}`,
    restoreWarning: "¿Restaurar este momento? Si ya se ha liberado, su destinatario asignado podrá abrirlo inmediatamente.",
    delete: "Eliminar", deleteLabel: (name) => `Eliminar ${name}`, deleteTitle: "¿Eliminar momento?",
    cleanupPending: "El momento se eliminó, pero algunos archivos aún no se pudieron eliminar. Se volverá a intentar automáticamente.",
    close: "Cerrar", deleteDescription: "Esta acción elimina permanentemente el momento completo y todo su contenido asociado.",
    deleteItems: "Se eliminará lo siguiente:", capsuleContent: "Contenido de Cannot Open Until™", futureContent: "Contenido de Future Moment Maker™",
    irreversible: "Esta acción no se puede deshacer.", cancel: "Cancelar", deleting: "Eliminando…", deletePermanently: "Eliminar permanentemente",
    deleteFailed: "No se pudo eliminar este momento. Inténtalo de nuevo.",
    signInManage: "Inicia sesión para administrar tu contenido.", invalidItem: "Elige un elemento disponible para administrarlo.",
    unavailableItem: "Este elemento ya no está disponible para esa acción.", archivedSuccess: "Archivado.", restoredSuccess: "Restaurado.",
    signInDelete: "Inicia sesión para eliminar un momento.", notFound: "No se encontró este momento.",
    unavailableDelete: "Este momento ya no está disponible para eliminarlo.",
  },
};
