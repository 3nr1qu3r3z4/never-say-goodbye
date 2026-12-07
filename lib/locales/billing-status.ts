import type { Language } from "@/lib/language";

type Messages = {
  secure: string; title: string; checking: string; returnToMembership: string; invalid: string;
  confirmed: string; active: string; pastDue: string; notActive: string; noEntitlement: string;
  unable: string; signIn: string; confirming: string; pending: string; unreachable: string;
  signInRequired: string; invalidSession: string; notFound: string;
};

export const billingStatusMessages: Record<Language, Messages> = {
  en: {
    secure: "Secure checkout", title: "Payment status", checking: "Checking your payment status...",
    returnToMembership: "Return to Membership & Usage", invalid: "We could not verify the checkout session for this account.",
    confirmed: "Payment confirmed", active: "Your purchase is active on this account.",
    pastDue: "Your purchase is active on this account, but your subscription payment needs attention.",
    notActive: "Purchase not active", noEntitlement: "No entitlement was granted. You can return to pricing and try again.",
    unable: "Unable to verify this checkout", signIn: "Sign in to the purchasing account or return to membership pricing.",
    confirming: "Confirming your payment", pending: "Your entitlement will appear as soon as Stripe confirms the signed payment event.",
    unreachable: "Could not reach the payment status service.",
    signInRequired: "Sign in required.", invalidSession: "Invalid Checkout session.", notFound: "Checkout session not found.",
  },
  es: {
    secure: "Pago seguro", title: "Estado del pago", checking: "Comprobando el estado de tu pago...",
    returnToMembership: "Volver a Membresía y uso", invalid: "No pudimos verificar la sesión de pago para esta cuenta.",
    confirmed: "Pago confirmado", active: "Tu compra está activa en esta cuenta.",
    pastDue: "Tu compra está activa en esta cuenta, pero el pago de tu suscripción requiere atención.",
    notActive: "Compra no activa", noEntitlement: "No se concedió acceso. Puedes volver a los precios e intentarlo de nuevo.",
    unable: "No se puede verificar este pago", signIn: "Inicia sesión en la cuenta que realizó la compra o vuelve a los precios de membresía.",
    confirming: "Confirmando tu pago", pending: "Tu acceso aparecerá en cuanto Stripe confirme el evento de pago firmado.",
    unreachable: "No se pudo conectar con el servicio de estado de pagos.",
    signInRequired: "Debes iniciar sesión.", invalidSession: "La sesión de pago no es válida.", notFound: "No se encontró la sesión de pago.",
  },
};
