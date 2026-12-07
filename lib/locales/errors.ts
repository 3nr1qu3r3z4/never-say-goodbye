import type { Language } from "@/lib/language";

type ErrorMessages = {
  notFoundTitle: string; notFoundDescription: string; notFoundMetadata: string;
  errorTitle: string; errorDescription: string; errorMetadata: string; retry: string; home: string;
  membershipTitle: string; membershipDescription: string; membershipMetadata: string; profile: string;
};

export const errorMessages: Record<Language, ErrorMessages> = {
  en: {
    notFoundTitle: "Page not found",
    notFoundDescription: "The page you are looking for could not be found.",
    notFoundMetadata: "Page Not Found | Never Say Goodbye",
    errorTitle: "This page could not be loaded",
    errorDescription: "Something went wrong. Please try again.",
    errorMetadata: "Page Unavailable | Never Say Goodbye",
    retry: "Try again",
    home: "Return to Never Say Goodbye",
    membershipTitle: "Membership & Usage",
    membershipDescription: "Your membership information could not be loaded. Please try again.",
    membershipMetadata: "Membership Unavailable | Never Say Goodbye",
    profile: "My Profile",
  },
  es: {
    notFoundTitle: "Página no encontrada",
    notFoundDescription: "No se encontró la página que buscas.",
    notFoundMetadata: "Página no encontrada | Never Say Goodbye",
    errorTitle: "No se pudo cargar esta página",
    errorDescription: "Algo salió mal. Inténtalo de nuevo.",
    errorMetadata: "Página no disponible | Never Say Goodbye",
    retry: "Intentar de nuevo",
    home: "Volver a Never Say Goodbye",
    membershipTitle: "Membresía y uso",
    membershipDescription: "No se pudo cargar la información de tu membresía. Inténtalo de nuevo.",
    membershipMetadata: "Membresía no disponible | Never Say Goodbye",
    profile: "Mi perfil",
  },
};
