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
  priceNotConfigured: "El precio de este producto no está configurado.",
  purchaseUnavailable: "Esta compra no está disponible temporalmente.",
  priceMismatch: "La configuración del precio de Stripe no coincide con este producto.",
  accountUnavailable: "Tu cuenta no está disponible.",
  checkoutPreparing: "Se está preparando el pago. Inténtalo de nuevo en un momento.",
  checkoutUnverified: "No se pudo verificar el pago existente. Inténtalo de nuevo más tarde.",
  checkoutProcessing: "Este pago ya se está procesando.",
  checkoutStartFailed: "No se pudo iniciar el pago. Inténtalo de nuevo.",
  checkoutDisabled: "El pago no está disponible temporalmente. Inténtalo de nuevo más tarde.",
  membershipReview: "Tu membresía actual necesita una revisión de la cuenta antes de poder cambiarla.",
  accountPurchaseUnavailable: "Tu cuenta no cumple los requisitos para esta compra.",
  otherCheckout: "Ya hay otro pago en curso para esta cuenta.",
  cancelBeforeForever: "Cancela tu membresía activa y espera a que termine el período de facturación actual antes de comprar Legacy Forever.",
  cancelBeforePlan: "Ya tienes una membresía de pago activa. Cancélala y espera a que termine el período de facturación actual antes de elegir otro plan.",
  offerUnavailable: "Esta oferta de More Moments no está disponible para tu membresía actual.",
  alreadyForever: "Tu cuenta ya tiene acceso a Legacy Forever.",
  transferReview: "La titularidad vitalicia transferida requiere una revisión de la cuenta antes de otra compra.",
  alreadyMember: "Tu cuenta ya tiene esta membresía.",
  checkoutUrlMissing: "Stripe no proporcionó un enlace de pago.",
  noSubscription: "No hay una suscripción de membresía activa que cancelar.",
  cancellationFailed: "No se pudo solicitar la cancelación. Inténtalo de nuevo.",
} as const;

export const spanishBillingConfigurationErrors = {
  notConfigured: "Los pagos aún no están configurados.",
  invalidReturnUrl: "La dirección de retorno del pago no es válida.",
  insecureReturnUrl: "La dirección de retorno del pago debe usar HTTPS.",
  webhookNotConfigured: "El webhook de pagos no está configurado.",
  invalidKeyMode: "La clave de Stripe tiene un modo no válido.",
} as const;

export type BillingErrorCode = keyof typeof spanishBillingErrors;
export type BillingConfigurationErrorCode = keyof typeof spanishBillingConfigurationErrors;
