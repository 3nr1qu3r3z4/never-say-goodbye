import type { Language } from "@/lib/language";

type Messages = {
  myProfile: string; viewProfile: string; editProfile: string; previewProfile: string;
  sharedMoments: string; viewSharedMoments: string; createMoment: string;
  viewMoment: string; viewNamedMoment: (name: string) => string; viewShoutOut: string;
};

export const dashboardLinkMessages: Record<Language, Messages> = {
  en: {
    myProfile: "My Profile", viewProfile: "View Profile", editProfile: "Edit Profile", previewProfile: "Preview Profile",
    sharedMoments: "Shared Moments", viewSharedMoments: "View Shared Moments", createMoment: "Create Moment",
    viewMoment: "View Moment", viewNamedMoment: (name) => `View ${name}'s moment`, viewShoutOut: "View Shout-Out",
  },
  es: {
    myProfile: "Mi perfil", viewProfile: "Ver perfil", editProfile: "Editar perfil", previewProfile: "Vista previa del perfil",
    sharedMoments: "Momentos compartidos", viewSharedMoments: "Ver momentos compartidos", createMoment: "Crear momento",
    viewMoment: "Ver momento", viewNamedMoment: (name) => `Ver el momento de ${name}`, viewShoutOut: "Ver mensaje familiar",
  },
};
