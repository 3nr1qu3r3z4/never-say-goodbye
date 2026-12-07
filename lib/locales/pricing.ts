import type { Language } from "@/lib/language";
import type { MembershipPlan } from "@/lib/membership-plans";
import { signupMessages } from "@/lib/locales/signup";

type PricingMessages = {
  eyebrow: string; heading: string; explore: string; choose: string; forever: string;
  enabled: string; disabled: string; grandfathered: string; limits: string;
  popular: string; comingSoon: string; viewUsage: string; createFree: string;
  choosePlan: (name: string) => string; signIn: string; information: string; billing: string;
  cancel: string; memoriesYours: string; cancelDetails: string; cancelHeading: string;
  accountActive: string; memoriesPreserved: string; accessible: string; renew: string;
  purchasesUnavailable: string; overLimit: string; preserved: string; upgrade: string; neverDelete: string;
  extraPrompt: string; videos: string; oneTime: string; purchaseVideos: (count: number) => string;
  createPurchase: string; capacity: string; available: string; promise: string; promiseIntro: string; promiseDetails: string;
};

export const pricingMessages: Record<Language, PricingMessages> = {
  en: {
    eyebrow: "A legacy for every family", heading: "Membership Plans & Pricing", explore: "Explore membership plans and benefits.",
    choose: "Choose the plan that feels right for your story.", forever: "Your account has Legacy Forever membership.",
    enabled: "New members start with a free account. Sign in to purchase a paid plan through secure checkout.",
    disabled: "New members start with a free account. Paid purchases are temporarily unavailable.",
    grandfathered: "Existing grandfathered beta access is unchanged.",
    limits: "Plan limits apply to eligible accounts when enforcement is enabled. Cannot Open Until™ access is currently limited to approved accounts.",
    popular: "⭐ Most Popular", comingSoon: "Coming Soon", viewUsage: "View Membership & Usage", createFree: "Create a Free Account",
    choosePlan: (name) => `Choose ${name}`, signIn: "Sign in to purchase", information: "Membership Information",
    billing: "Memberships are billed securely through Stripe. Monthly memberships remain active through the end of the billing period when cancelled.",
    cancel: "Cancel Anytime", memoriesYours: "Your memories remain yours.",
    cancelDetails: "You may cancel Legacy Plus™ or Family Legacy™ at any time. Membership benefits remain active through the end of the current billing period.",
    cancelHeading: "What Happens When I Cancel?", accountActive: "Your account remains active.", memoriesPreserved: "Your memories remain preserved.",
    accessible: "Your Legacy Tree™, Connected Lives™, Family Calendar™, Stories, Photos, Shared Moments™, Personal Moments™, and Audio Moments™ remain accessible according to your membership level and permissions.",
    renew: "You may renew your membership at any time.", purchasesUnavailable: "Paid membership purchases are temporarily unavailable.",
    overLimit: "If Your Content Exceeds Free Legacy™ Limits",
    preserved: "Existing content remains preserved and accessible. When limits are enforced, accounts cannot add new content in a category above their limit.",
    upgrade: "Eligible accounts can upgrade their membership or purchase More Moments™ for videos.",
    neverDelete: "NSG will never automatically delete preserved memories because a paid membership has ended.",
    extraPrompt: "Need room for additional memories without changing plans?", videos: "Videos", oneTime: "One-Time",
    purchaseVideos: (count) => `Purchase +${count} Videos`, createPurchase: "Create a free account to purchase",
    capacity: "More Moments™ adds permanent video capacity to the purchasing account.",
    available: "It is available for Free Legacy™ and Legacy Plus™.",
    promise: "Our Promise", promiseIntro: "Your legacy should never be locked away.",
    promiseDetails: "Memberships help support the preservation of your memories and family history, but NSG will never delete preserved memories solely because a paid membership has ended.",
  },
  es: {
    eyebrow: "Un legado para cada familia", heading: "Planes y precios de membresía", explore: "Explora los planes de membresía y sus beneficios.",
    choose: "Elige el plan adecuado para tu historia.", forever: "Tu cuenta tiene la membresía Legacy Forever.",
    enabled: "Los nuevos miembros comienzan con una cuenta gratuita. Inicia sesión para comprar un plan de pago mediante el proceso seguro.",
    disabled: "Los nuevos miembros comienzan con una cuenta gratuita. Las compras de pago no están disponibles temporalmente.",
    grandfathered: "El acceso de los usuarios beta existentes se mantiene sin cambios.",
    limits: "Los límites de los planes se aplican a las cuentas elegibles cuando se activa su aplicación. El acceso a Cannot Open Until™ está limitado actualmente a cuentas aprobadas.",
    popular: "⭐ Más popular", comingSoon: "Próximamente", viewUsage: "Ver membresía y uso", createFree: "Crear una cuenta gratuita",
    choosePlan: (name) => `Elegir ${name}`, signIn: "Inicia sesión para comprar", information: "Información de membresía",
    billing: "Las membresías se facturan de forma segura mediante Stripe. Al cancelarse, las membresías mensuales permanecen activas hasta el final del período de facturación.",
    cancel: "Cancela cuando quieras", memoriesYours: "Tus recuerdos siguen siendo tuyos.",
    cancelDetails: "Puedes cancelar Legacy Plus™ o Family Legacy™ en cualquier momento. Los beneficios permanecen activos hasta el final del período de facturación actual.",
    cancelHeading: "¿Qué sucede cuando cancelo?", accountActive: "Tu cuenta permanece activa.", memoriesPreserved: "Tus recuerdos permanecen conservados.",
    accessible: "Tu Legacy Tree™, Connected Lives™, Family Calendar™, historias, fotos, momentos compartidos, momentos personales y momentos de audio siguen siendo accesibles según tu nivel de membresía y permisos.",
    renew: "Puedes renovar tu membresía en cualquier momento.", purchasesUnavailable: "Las compras de membresías de pago no están disponibles temporalmente.",
    overLimit: "Si tu contenido supera los límites de Free Legacy™",
    preserved: "El contenido existente permanece conservado y accesible. Cuando se aplican límites, las cuentas no pueden añadir contenido en una categoría que supere su límite.",
    upgrade: "Las cuentas elegibles pueden mejorar su membresía o comprar More Moments™ para videos.",
    neverDelete: "NSG nunca eliminará automáticamente los recuerdos conservados porque haya terminado una membresía de pago.",
    extraPrompt: "¿Necesitas espacio para más recuerdos sin cambiar de plan?", videos: "videos", oneTime: "pago único",
    purchaseVideos: (count) => `Comprar +${count} videos`, createPurchase: "Crea una cuenta gratuita para comprar",
    capacity: "More Moments™ añade capacidad permanente de video a la cuenta que realiza la compra.",
    available: "Está disponible para Free Legacy™ y Legacy Plus™.",
    promise: "Nuestra promesa", promiseIntro: "Tu legado nunca debería quedar inaccesible.",
    promiseDetails: "Las membresías ayudan a conservar tus recuerdos y tu historia familiar, pero NSG nunca eliminará recuerdos conservados únicamente porque haya terminado una membresía de pago.",
  },
};

export function localizedPlanFeatures(plan: MembershipPlan, language: Language) {
  if (language === "en") return plan.features;
  const { limits } = plan;
  const number = (value: number | null) => value === null ? "Ilimitados" : value.toLocaleString("en-US");
  if (limits.videos.kind !== "total") throw new Error(`Unsupported video limit for ${plan.id}`);
  const photos = `${number(limits.photos)} fotos`;
  const stories = `${number(limits.stories)} historias`;
  const audio = `${number(limits.audioMoments)} momentos de audio`;
  const future = `${number(limits.futureMomentMakers)} Future Moment Makers™`;
  const video = limits.videos.total.toLocaleString("en-US");
  const translations: Record<MembershipPlan["id"], string[]> = {
    free: [
      "1 perfil de Moment Maker™", "Tema Classic de NSG", `${video} videos compartidos con la familia`, photos, stories, audio,
      `${limits.cannotOpenUntil} mensajes Cannot Open Until™`, "Crea y amplía tu Legacy Tree™", future,
      "Exportación de Legacy Tree™ a PDF imprimible", "Mantente conectado mediante Connected Lives™",
      "Comparte momentos solo con la familia", "Registra fechas y eventos familiares con Family Calendar™",
    ],
    "legacy-plus": [
      "Todo lo incluido en Free Legacy, más:", "Temas Evergreen Legacy y Ocean Breeze", `${video} videos en total`, photos, stories, audio, future,
      `${limits.cannotOpenUntil} mensajes Cannot Open Until™`,
    ],
    "family-legacy": [
      "Todo lo incluido en Legacy Plus, más:", "Temas Sunset Memories, Lavender Fields y Country Cottage", `${video} videos`, photos, stories, audio, future,
    ],
    "legacy-forever": [
      "Todo lo incluido en Family Legacy, más:", `${video} videos`, photos, stories, audio, future,
      "Asignación de sucesor (transferencia única; el destinatario no puede volver a transferir)",
    ],
  };
  const features = translations[plan.id];
  if (features.length !== plan.features.length) throw new Error(`Missing translated features for ${plan.id}`);
  return plan.features.map((feature, index) => ({ ...feature, text: features[index] }));
}

export function localizedPlanTagline(plan: MembershipPlan, language: Language) {
  return language === "en" ? plan.tagline : signupMessages[language].planTaglines[plan.id];
}
