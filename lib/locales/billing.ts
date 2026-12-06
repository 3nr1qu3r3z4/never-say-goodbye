import type { Language } from "@/lib/language";

type BillingMessages = {
  connecting: string; cancellationSet: string; confirmCancellation: string;
  cancelling: string; cancel: string;
};

export const billingMessages: Record<Language, BillingMessages> = {
  en: {
    connecting: "Connecting to secure checkout…",
    cancellationSet: "Your membership is set to cancel at the end of the current billing period.",
    confirmCancellation: "Cancel this membership at the end of its current billing period.",
    cancelling: "Requesting cancellation…", cancel: "Cancel membership",
  },
  es: {
    connecting: "Conectando al proceso de pago seguro…",
    cancellationSet: "Tu membresía está programada para cancelarse al final del período de facturación actual.",
    confirmCancellation: "Cancelar esta membresía al final de su período de facturación actual.",
    cancelling: "Solicitando la cancelación…", cancel: "Cancelar membresía",
  },
};
