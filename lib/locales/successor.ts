import type { Language } from "@/lib/language";

type Messages = {
  title: string; description: string; legacy: string; intro: string; transferRule: string; findPerson: string; findPlaceholder: string;
  find: string; empty: string; unavailable: string; choose: string; select: string; trigger: string;
  days30: string; days60: string; days90: string; now: string; confirm: string; saving: string; transfer: string; save: string;
  removing: string; remove: string; signIn: string; invalidPerson: string; invalidTrigger: string; confirmRequired: string;
  ineligible: string; invalidSuccessor: string; saved: string; assignmentUnavailable: string; removed: string;
};

export const successorMessages: Record<Language, Messages> = {
  en: {
    title: "Legacy Successor", description: "Manage your Legacy Successor™.", legacy: "My Legacy",
    intro: "Choose one trusted person to inherit your Never Say Goodbye™ Lifetime Membership if you stop using your account.",
    transferRule: "A Lifetime Membership can be transferred once. After the transfer, the recipient cannot transfer that membership again.",
    findPerson: "Find a person", findPlaceholder: "Find a person by name or username", find: "Find", empty: "No eligible people found. Try another name.",
    unavailable: "Your successor is no longer available or already has Lifetime Membership. Choose another person.",
    choose: "Choose your successor", select: "Select a person", trigger: "Transfer begins:",
    days30: "After 30 days inactive", days60: "After 60 days inactive", days90: "After 90 days inactive", now: "Transfer now",
    confirm: "I understand this transfer is permanent, my account will become Free, and the recipient cannot transfer this membership again.",
    saving: "Saving…", transfer: "Transfer Lifetime Membership", save: "Save successor", removing: "Removing…", remove: "Remove successor",
    signIn: "Sign in to manage your successor.", invalidPerson: "Choose an eligible successor other than yourself.",
    invalidTrigger: "Choose when the transfer should begin.", confirmRequired: "Confirm that you want to permanently transfer your membership now.",
    ineligible: "This membership cannot be transferred.", invalidSuccessor: "Choose an available successor who does not already have Lifetime Membership.",
    saved: "Your successor assignment was saved.", assignmentUnavailable: "Your successor assignment is no longer available.", removed: "Your successor assignment was removed.",
  },
  es: {
    title: "Sucesor de legado", description: "Administra tu Legacy Successor™.", legacy: "Mi legado",
    intro: "Elige a una persona de confianza para heredar tu membresía vitalicia de Never Say Goodbye™ si dejas de usar tu cuenta.",
    transferRule: "Una membresía vitalicia puede transferirse una vez. Después de la transferencia, el destinatario no puede volver a transferir esa membresía.",
    findPerson: "Buscar una persona", findPlaceholder: "Busca una persona por nombre o nombre de usuario", find: "Buscar", empty: "No se encontraron personas elegibles. Prueba otro nombre.",
    unavailable: "Tu sucesor ya no está disponible o ya tiene una membresía vitalicia. Elige a otra persona.",
    choose: "Elige a tu sucesor", select: "Selecciona una persona", trigger: "La transferencia comienza:",
    days30: "Después de 30 días de inactividad", days60: "Después de 60 días de inactividad", days90: "Después de 90 días de inactividad", now: "Transferir ahora",
    confirm: "Entiendo que esta transferencia es permanente, que mi cuenta pasará a ser gratuita y que el destinatario no podrá volver a transferir esta membresía.",
    saving: "Guardando…", transfer: "Transferir membresía vitalicia", save: "Guardar sucesor", removing: "Eliminando…", remove: "Eliminar sucesor",
    signIn: "Inicia sesión para administrar tu sucesor.", invalidPerson: "Elige un sucesor elegible que no seas tú.",
    invalidTrigger: "Elige cuándo debe comenzar la transferencia.", confirmRequired: "Confirma que deseas transferir tu membresía permanentemente ahora.",
    ineligible: "Esta membresía no se puede transferir.", invalidSuccessor: "Elige un sucesor disponible que aún no tenga una membresía vitalicia.",
    saved: "Se guardó tu asignación de sucesor.", assignmentUnavailable: "Tu asignación de sucesor ya no está disponible.", removed: "Se eliminó tu asignación de sucesor.",
  },
};
