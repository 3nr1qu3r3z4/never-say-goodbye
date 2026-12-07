import type { Language } from "@/lib/language";

const en = {
  title: "Lifetime Provisioning", heading: "Legacy Forever Provisioning", back: "Founder Dashboard",
  intro: "Manually grant Legacy Forever without a payment. Each new grant records the authorizing founder and previous membership. Lifetime ownership can be transferred once; the recipient cannot transfer it again.",
  recent: "Recent grants", none: "No manual grants recorded.", recipient: "Recipient:", authorized: "Authorized by:",
  previous: "Previous plan:", deleted: "Deleted account", unavailable: "unavailable", disabled: "Lifetime provisioning is disabled.",
  review: "Review account", name: "Name:", username: "Username:", email: "Email:", accountId: "Account ID:",
  membership: "Current membership:", accountStatus: "Account status:", reviewRequired: "This account requires manual review before any grant.",
  alreadyOwns: "This account already owns a Lifetime membership. No new grant is needed.",
  confirm: "I verified this account and authorize a manual Legacy Forever grant. This does not record a payment.",
  granting: "Granting…", grant: "Grant Legacy Forever", exactUsername: "Exact username", looking: "Looking up…", find: "Find account",
  notEnabled: "Lifetime provisioning is not enabled.", invalidUsername: "Enter the account's exact username.",
  noAccount: "No account matches that username.", confirmRequired: "Review the account and confirm the grant.",
  manualReview: "This account requires manual review; no grant was made.",
  changed: "The account changed or is no longer available. Look it up again.",
  alreadyActive: "This account already has Lifetime ownership. No new grant was created.",
  granted: "Legacy Forever and Lifetime ownership were granted and recorded.",
};
type Messages = { [K in keyof typeof en]: string };

export const lifetimeProvisioningMessages: Record<Language, Messages> = {
  en,
  es: {
    title: "Asignación de membresía vitalicia", heading: "Asignación de Legacy Forever", back: "Panel de la fundación",
    intro: "Asigna Legacy Forever manualmente sin un pago. Cada nueva asignación registra al fundador que la autoriza y la membresía anterior. La titularidad vitalicia puede transferirse una vez; el destinatario no puede volver a transferirla.",
    recent: "Asignaciones recientes", none: "No hay asignaciones manuales registradas.", recipient: "Destinatario:", authorized: "Autorizado por:",
    previous: "Plan anterior:", deleted: "Cuenta eliminada", unavailable: "no disponible", disabled: "La asignación de membresías vitalicias está desactivada.",
    review: "Revisar cuenta", name: "Nombre:", username: "Nombre de usuario:", email: "Correo electrónico:", accountId: "ID de cuenta:",
    membership: "Membresía actual:", accountStatus: "Estado de la cuenta:", reviewRequired: "Esta cuenta requiere revisión manual antes de cualquier asignación.",
    alreadyOwns: "Esta cuenta ya posee una membresía vitalicia. No se necesita una nueva asignación.",
    confirm: "Verifiqué esta cuenta y autorizo una asignación manual de Legacy Forever. Esto no registra un pago.",
    granting: "Asignando…", grant: "Asignar Legacy Forever", exactUsername: "Nombre de usuario exacto", looking: "Buscando…", find: "Buscar cuenta",
    notEnabled: "La asignación de membresías vitalicias no está activada.", invalidUsername: "Introduce el nombre de usuario exacto de la cuenta.",
    noAccount: "No hay ninguna cuenta con ese nombre de usuario.", confirmRequired: "Revisa la cuenta y confirma la asignación.",
    manualReview: "Esta cuenta requiere revisión manual; no se realizó ninguna asignación.",
    changed: "La cuenta cambió o ya no está disponible. Búscala de nuevo.",
    alreadyActive: "Esta cuenta ya posee la membresía vitalicia. No se creó una nueva asignación.",
    granted: "Se asignaron y registraron Legacy Forever y la titularidad vitalicia.",
  },
};

export function lifetimeAccountStatus(status: string, language: Language) {
  if (language === "en") return status;
  const statuses: Record<string, string> = {
    active: "activa", inactive: "inactiva", memorialized: "conmemorativa", frozen: "congelada",
  };
  return Object.prototype.hasOwnProperty.call(statuses, status) ? statuses[status] : status;
}
