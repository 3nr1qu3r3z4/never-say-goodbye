import type { Language } from "@/lib/language";
import { englishGuides } from "@/lib/locales/help-en";
import { spanishGuides } from "@/lib/locales/help-es";

type HelpMessages = {
  eyebrow: string; title: string; intro: string; tagline: string; topics: string;
  membership: string; support: string; ideas: string; important: string; importantText: string;
  screenshot: string; freeStart: string; paidEnabled: string; paidDisabled: string; beta: string;
  transfer: string; popular: string; freeAvailable: string; paidAvailable: string; purchasesUnavailable: string;
  compare: string; supportBefore: string; supportAfter: string; supportInstructions: string;
  forgotBefore: string; forgot: string; forgotAfter: string; ideasIntro: string; ideasBefore: string; ideasAfter: string; closing: string;
};

export const helpMessages: Record<Language, HelpMessages> = {
  en: {
    eyebrow: "Here for your family", title: "Help Center", intro: "Everything you need to know about Never Say Goodbye.",
    tagline: "Life gets busy. Family shouldn't have to wait.", topics: "Help Center topics",
    membership: "Membership Plans", support: "Support & Account Help", ideas: "Have an Idea?", important: "Important:",
    importantText: "To be found in Search or added as an existing member of a Legacy Tree™, set your profile to Searchable Only or Public. After connecting and being added to the tree, you can return it to Private. Public Moment visibility also depends on this setting.",
    screenshot: "📷 Screenshot Coming Soon:", freeStart: "New accounts start with Free Legacy.",
    paidEnabled: "Existing members can purchase paid plans through secure checkout.", paidDisabled: "Paid purchases are temporarily unavailable.",
    beta: "Plan limits are not enforced during beta by default.",
    transfer: "Legacy Forever includes one Lifetime Membership transfer. After the transfer, the recipient cannot transfer that membership again.",
    popular: "⭐ Most Popular", freeAvailable: "Available for new accounts", paidAvailable: "Purchase after sign-in",
    purchasesUnavailable: "Purchases temporarily unavailable", compare: "Compare plans and current features",
    supportBefore: "For bugs, account problems, or media issues, contact", supportAfter: ".",
    supportInstructions: "When contacting support, include your email address, device type, a description of the issue, and screenshots if available. Do not send your password.",
    forgotBefore: "Forgot your password? Use", forgot: "Forgot Password", forgotAfter: "to request a reset. For other account issues, contact support.",
    ideasIntro: "Many of Never Say Goodbye's best improvements come directly from families using the platform every day.",
    ideasBefore: "Share ideas for Moments, Connected Lives™, Legacy Tree™, Honored Lives™, Future Moment Makers™, photos, or videos with", ideasAfter: ".",
    closing: "Never Say Goodbye is being built with families, not just for families.",
  },
  es: {
    eyebrow: "Estamos aquí para tu familia", title: "Centro de ayuda", intro: "Todo lo que necesitas saber sobre Never Say Goodbye.",
    tagline: "La vida se llena de ocupaciones. La familia no debería tener que esperar.", topics: "Temas del centro de ayuda",
    membership: "Planes de membresía", support: "Ayuda y asistencia para la cuenta", ideas: "¿Tienes una idea?", important: "Importante:",
    importantText: "Para que te encuentren en la búsqueda o te añadan como miembro existente de un Legacy Tree™, configura tu perfil como Solo visible en búsquedas o Público. Después de conectarte y ser añadido al árbol, puedes volver a configurarlo como Privado. La visibilidad pública de los momentos también depende de esta opción.",
    screenshot: "📷 Captura de pantalla próximamente:", freeStart: "Las cuentas nuevas comienzan con Free Legacy.",
    paidEnabled: "Los miembros existentes pueden comprar planes de pago mediante el proceso seguro.", paidDisabled: "Las compras de pago no están disponibles temporalmente.",
    beta: "Por defecto, los límites del plan no se aplican durante la versión beta.",
    transfer: "Legacy Forever incluye una transferencia de membresía vitalicia. Después de la transferencia, el destinatario no puede volver a transferir esa membresía.",
    popular: "⭐ Más popular", freeAvailable: "Disponible para cuentas nuevas", paidAvailable: "Compra después de iniciar sesión",
    purchasesUnavailable: "Compras no disponibles temporalmente", compare: "Comparar planes y funciones actuales",
    supportBefore: "Para errores, problemas de cuenta o archivos multimedia, contacta a", supportAfter: ".",
    supportInstructions: "Al contactar con asistencia, incluye tu correo electrónico, tipo de dispositivo, una descripción del problema y capturas de pantalla si están disponibles. No envíes tu contraseña.",
    forgotBefore: "¿Olvidaste tu contraseña? Usa", forgot: "Olvidé mi contraseña", forgotAfter: "para solicitar un restablecimiento. Para otros problemas de cuenta, contacta con asistencia.",
    ideasIntro: "Muchas de las mejores mejoras de Never Say Goodbye provienen directamente de las familias que usan la plataforma cada día.",
    ideasBefore: "Comparte ideas sobre momentos, Connected Lives™, Legacy Tree™, Honored Lives™, Future Moment Makers™, fotos o videos con", ideasAfter: ".",
    closing: "Never Say Goodbye se está creando con las familias, no solo para las familias.",
  },
};

export function getHelpGuides(language: Language) {
  if (language === "en") return englishGuides;
  if (spanishGuides.length !== englishGuides.length) throw new Error("Missing translated help guides");
  return englishGuides.map((guide, index) => {
    const translated = spanishGuides[index];
    if (translated.id !== guide.id || translated.questions.length !== guide.questions.length) {
      throw new Error(`Missing translated help content for ${guide.id}`);
    }
    for (const [questionIndex, question] of guide.questions.entries()) {
      const localized = translated.questions[questionIndex];
      const originalSteps = "steps" in question ? question.steps?.length : undefined;
      const translatedSteps = "steps" in localized ? localized.steps?.length : undefined;
      if (originalSteps !== translatedSteps || ("answer" in question) !== ("answer" in localized)) {
        throw new Error(`Missing translated help answer for ${guide.id}`);
      }
    }
    return { ...guide, ...translated };
  });
}
