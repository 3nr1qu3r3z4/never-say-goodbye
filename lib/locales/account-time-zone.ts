import type { Language } from "@/lib/language";

type Messages = {
  signIn: string; invalid: string; unsupported: string; missingAccount: string;
  detectFailure: string; saveFailure: string; saveFallback: string; updated: string;
  intro: string; updating: string; retry: string; useDevice: string;
};

export const accountTimeZoneMessages: Record<Language, Messages> = {
  en: {
    signIn: "Sign in to set your local time.",
    invalid: "We couldn't detect your local time. Please try again.",
    unsupported: "We couldn't use your device's local time. Please contact support.",
    missingAccount: "Your account could not be found. Please sign in again.",
    detectFailure: "We couldn't detect your local time. Please try again or contact support.",
    saveFailure: "Your local time could not be saved. Please try again or contact support.",
    saveFallback: "Your local time could not be saved.",
    updated: "Your local time has been updated. Existing schedules stay the same.",
    intro: "Use your device's local time for future schedules and display. Existing schedules will not change.",
    updating: "Updating…", retry: "Try again", useDevice: "Use this device’s local time",
  },
  es: {
    signIn: "Inicia sesión para establecer tu hora local.",
    invalid: "No pudimos detectar tu hora local. Inténtalo de nuevo.",
    unsupported: "No pudimos usar la hora local de tu dispositivo. Comunícate con soporte.",
    missingAccount: "No se encontró tu cuenta. Vuelve a iniciar sesión.",
    detectFailure: "No pudimos detectar tu hora local. Inténtalo de nuevo o comunícate con soporte.",
    saveFailure: "No se pudo guardar tu hora local. Inténtalo de nuevo o comunícate con soporte.",
    saveFallback: "No se pudo guardar tu hora local.",
    updated: "Se actualizó tu hora local. Los horarios existentes no cambiarán.",
    intro: "Usa la hora local de tu dispositivo para mostrar y programar contenido en el futuro. Los horarios existentes no cambiarán.",
    updating: "Actualizando…", retry: "Intentar de nuevo", useDevice: "Usar la hora local de este dispositivo",
  },
};
