import type { Language } from "@/lib/language";
import type { EmailPreferences } from "@/lib/email-preferences";

type Messages = {
  myLegacy: string; title: string; intro: string; disabled: string; saved: string;
  email: string; accountEmail: string; notificationPreferences: string; save: string; invalid: string;
  metadataTitle: string; metadataDescription: string;
  options: Record<keyof EmailPreferences, string>;
};

export const emailPreferenceMessages: Record<Language, Messages> = {
  en: {
    myLegacy: "My Legacy", title: "Email Preferences", intro: "Choose the activity you would like to hear about.",
    disabled: "Email notifications are not enabled yet. Your preferences will be used when email notifications are activated in a future release.",
    saved: "Email preferences saved successfully.", email: "Email Address", accountEmail: "This is your account email address.",
    notificationPreferences: "Notification Preferences", save: "Save Preferences", invalid: "Invalid email preferences. Please try again.",
    metadataTitle: "Email Preferences | Never Say Goodbye",
    metadataDescription: "Choose which activity notifications you would like to receive.",
    options: {
      newConnectionRequests: "New Connection Requests", connectionRequestAccepted: "Connection Request Accepted",
      newPhotoShared: "New Photo Shared", newVideoShared: "New Video Shared",
      newAudioMessageShared: "New Audio Moment Shared", sharedMoments: "Shared Moments",
    },
  },
  es: {
    myLegacy: "Mi legado", title: "Preferencias de correo electrónico", intro: "Elige la actividad sobre la que deseas recibir noticias.",
    disabled: "Las notificaciones por correo electrónico aún no están activadas. Tus preferencias se utilizarán cuando se activen en una versión futura.",
    saved: "Preferencias de correo electrónico guardadas correctamente.", email: "Dirección de correo electrónico",
    accountEmail: "Esta es la dirección de correo electrónico de tu cuenta.", notificationPreferences: "Preferencias de notificaciones",
    save: "Guardar preferencias", invalid: "Las preferencias de correo electrónico no son válidas. Inténtalo de nuevo.",
    metadataTitle: "Preferencias de correo electrónico | Never Say Goodbye",
    metadataDescription: "Elige qué notificaciones de actividad deseas recibir.",
    options: {
      newConnectionRequests: "Nuevas solicitudes de conexión", connectionRequestAccepted: "Solicitud de conexión aceptada",
      newPhotoShared: "Nueva foto compartida", newVideoShared: "Nuevo video compartido",
      newAudioMessageShared: "Nuevo momento de audio compartido", sharedMoments: "Momentos compartidos",
    },
  },
};
