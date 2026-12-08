import type { Language } from "@/lib/language";

type BillingMessages = {
  connecting: string; cancellationSet: string; confirmCancellation: string;
  cancelling: string; cancel: string; signInCheckout: string; invalidPurchase: string;
  signInManage: string; confirmRequired: string; cancellationSuccess: (date: string) => string;
};

export const billingMessages: Record<Language, BillingMessages> = {
  en: {
    connecting: "Connecting to secure checkout…",
    cancellationSet: "Your membership is set to cancel at the end of the current billing period.",
    confirmCancellation: "Cancel this membership at the end of its current billing period.",
    cancelling: "Requesting cancellation…", cancel: "Cancel membership",
    signInCheckout: "Sign in before starting checkout.", invalidPurchase: "Choose a valid purchase.",
    signInManage: "Sign in to manage your membership.", confirmRequired: "Confirm cancellation to continue.",
    cancellationSuccess: (date) => `Your membership is set to end on ${date}. Access remains active until then.`,
  },
  es: {
    connecting: "Conectando al proceso de pago seguro…",
    cancellationSet: "Tu membresía está programada para cancelarse al final del período de facturación actual.",
    confirmCancellation: "Cancelar esta membresía al final de su período de facturación actual.",
    cancelling: "Solicitando la cancelación…", cancel: "Cancelar membresía",
    signInCheckout: "Inicia sesión antes de comenzar el pago.", invalidPurchase: "Elige una compra válida.",
    signInManage: "Inicia sesión para administrar tu membresía.", confirmRequired: "Confirma la cancelación para continuar.",
    cancellationSuccess: (date) => `Tu membresía terminará el ${date}. El acceso permanecerá activo hasta entonces.`,
  },
};

export const spanishBillingErrors = {
  priceNotConfigured: "No se pudo iniciar esta compra. Comunícate con asistencia.",
  purchaseUnavailable: "No se pudo iniciar esta compra. Inténtalo de nuevo.",
  priceMismatch: "No se pudo iniciar esta compra. Comunícate con asistencia.",
  accountUnavailable: "Tu cuenta no está disponible.",
  checkoutPreparing: "Se está preparando el pago. Inténtalo de nuevo en un momento.",
  checkoutUnverified: "No se pudo verificar el pago existente. Inténtalo de nuevo más tarde.",
  checkoutProcessing: "Este pago ya se está procesando.",
  checkoutStartFailed: "No se pudo iniciar el pago. Inténtalo de nuevo.",
  checkoutDisabled: "Las compras de pago no están disponibles. Puedes seguir usando tu membresía actual.",
  membershipReview: "Tu membresía actual necesita una revisión de la cuenta antes de poder cambiarla.",
  otherCheckout: "Ya hay otro pago en curso para esta cuenta.",
  cancelBeforeForever: "Cancela tu membresía activa y espera a que termine el período de facturación actual antes de comprar Legacy Forever.",
  cancelBeforePlan: "Ya tienes una membresía de pago activa. Cancélala y espera a que termine el período de facturación actual antes de elegir otro plan.",
  offerUnavailable: "Esta oferta de More Moments no está disponible para tu membresía actual.",
  alreadyForever: "Tu cuenta ya tiene acceso a Legacy Forever.",
  transferReview: "La titularidad vitalicia transferida requiere una revisión de la cuenta antes de otra compra.",
  alreadyMember: "Tu cuenta ya tiene esta membresía.",
  checkoutUrlMissing: "No se pudo iniciar el pago. Inténtalo de nuevo.",
  noSubscription: "No hay una suscripción de membresía activa que cancelar.",
  cancellationFailed: "No se pudo solicitar la cancelación. Inténtalo de nuevo.",
} as const;

export const spanishBillingConfigurationErrors = {
  notConfigured: "Los pagos no están disponibles. Comunícate con asistencia.",
  invalidReturnUrl: "No se pudo iniciar el pago. Comunícate con asistencia.",
  insecureReturnUrl: "No se pudo iniciar el pago. Comunícate con asistencia.",
  webhookNotConfigured: "Los pagos no están disponibles. Comunícate con asistencia.",
  invalidKeyMode: "Los pagos no están disponibles. Comunícate con asistencia.",
} as const;

export type BillingErrorCode = keyof typeof spanishBillingErrors;
export type BillingConfigurationErrorCode = keyof typeof spanishBillingConfigurationErrors;

export const customerBillingErrors: Record<Language, Partial<Record<BillingErrorCode, string>>> = {
  en: {
    priceNotConfigured: "This purchase could not be started. Please contact support.",
    priceMismatch: "This purchase could not be started. Please contact support.",
    checkoutUrlMissing: "Checkout could not be started. Please try again.",
  },
  es: spanishBillingErrors,
};

export const customerBillingConfigurationErrors: Record<Language, Record<BillingConfigurationErrorCode, string>> = {
  en: {
    notConfigured: "Payments are unavailable. Please contact support.",
    invalidReturnUrl: "Checkout could not be started. Please contact support.",
    insecureReturnUrl: "Checkout could not be started. Please contact support.",
    webhookNotConfigured: "Payments are unavailable. Please contact support.",
    invalidKeyMode: "Payments are unavailable. Please contact support.",
  },
  es: spanishBillingConfigurationErrors,
};
