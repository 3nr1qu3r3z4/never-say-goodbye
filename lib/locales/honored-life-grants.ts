import type { Language } from "@/lib/language";

type Messages = {
  heading: string; explanation: string; username: string; rights: string; view: string; edit: string;
  confirm: string; confirmRevoke: string; grant: string; granting: string; revoke: string; active: string; none: string;
  signIn: string; invalid: string; unavailable: string; saved: string; revoked: string;
};

export const honoredLifeGrantMessages: Record<Language, Messages> = {
  en: {
    heading: "Share memorial rights", explanation: "Choose an existing member and exactly what they may do. This does not grant ownership, tree access, family notes, or permission to share. Active grants continue if your account is deleted.",
    username: "Member's exact username", rights: "Rights", view: "View memorial", edit: "View and edit memorial content",
    confirm: "I authorize these rights for this member.", confirmRevoke: "I want to revoke this member's granted rights.",
    grant: "Grant rights", granting: "Saving…", revoke: "Revoke",
    active: "Active grants", none: "No active grants.", signIn: "Sign in to manage memorial rights.",
    invalid: "Enter a username, choose rights, and confirm your authorization.",
    unavailable: "The memorial or member is unavailable, or you cannot manage this grant.",
    saved: "Memorial rights saved.", revoked: "Memorial rights revoked.",
  },
  es: {
    heading: "Compartir derechos del homenaje", explanation: "Elige un miembro existente y exactamente lo que puede hacer. Esto no concede propiedad, acceso al árbol, notas familiares ni permiso para compartir. Los permisos activos continúan si se elimina tu cuenta.",
    username: "Nombre de usuario exacto del miembro", rights: "Derechos", view: "Ver el homenaje", edit: "Ver y editar el contenido del homenaje",
    confirm: "Autorizo estos derechos para este miembro.", confirmRevoke: "Quiero revocar los derechos concedidos a este miembro.",
    grant: "Conceder derechos", granting: "Guardando…", revoke: "Revocar",
    active: "Permisos activos", none: "No hay permisos activos.", signIn: "Inicia sesión para administrar los derechos del homenaje.",
    invalid: "Introduce un nombre de usuario, elige los derechos y confirma tu autorización.",
    unavailable: "El homenaje o el miembro no está disponible, o no puedes administrar este permiso.",
    saved: "Se guardaron los derechos del homenaje.", revoked: "Se revocaron los derechos del homenaje.",
  },
};
