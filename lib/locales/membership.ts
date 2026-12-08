import type { Language } from "@/lib/language";

type MembershipMessages = {
  myProfile: string; legacyMembership: string; manage: string; eyebrow: string; heading: string; intro: string;
  yourMembership: string; currentPlan: string; themes: string; billing: string;
  pastDue: string; monthly: string; periodEnds: (date: string) => string;
  usage: string; usageIntro: string;
  photos: string; stories: string; audio: string; publicVideos: string; nonPublicVideos: string;
  videos: string; future: string; cannotOpen: string; videoOptions: string;
  unlimited: string; reference: (limit: string) => string; unavailable: string;
  atLimit: string; nearLimit: string; approaching: string; progress: (label: string) => string;
  progressValue: (current: number, limit: number) => string;
  paidUnavailable: string; additionalVideos: (count: number, price: string) => string;
  purchaseVideos: (count: number) => string; or: string; upgrade: (name: string) => string;
  totalVideos: (count: string, price: string) => string;
};

export const membershipMessages: Record<Language, MembershipMessages> = {
  en: {
    myProfile: "My Profile", legacyMembership: "Legacy membership", manage: "Manage Content", eyebrow: "Your membership",
    heading: "Membership & Usage", intro: "A simple look at the stories and moments you're preserving.",
    yourMembership: "Your Membership", currentPlan: "Current Plan", themes: "Theme Access",
    billing: "Membership billing", pastDue: "Payment requires attention.", monthly: "Monthly subscription",
    periodEnds: (date) => ` · Current period ends ${date}`, usage: "Usage Summary",
    usageIntro: "Published Moments count toward usage. Drafts and archived Moments do not count.",
    photos: "Photos", stories: "Stories", audio: "Audio Moments", publicVideos: "Public Videos",
    nonPublicVideos: "Non-public Videos", videos: "Videos", future: "Future Moment Makers™", cannotOpen: "Cannot Open Until™ Moments",
    videoOptions: "Video Options", unlimited: "No plan-based limit", reference: (limit) => ` · Plan reference: ${limit}`,
    unavailable: "Plan allowance unavailable", atLimit: "At or above plan allowance", nearLimit: "Near plan allowance",
    approaching: "Approaching plan allowance", progress: (label) => `${label} against plan allowance`,
    progressValue: (current, limit) => `${current} of ${limit}`, paidUnavailable: "Paid purchases are unavailable. Your current membership remains accessible.",
    additionalVideos: (count, price) => `+${count} Additional Videos · $${price} One-Time`,
    purchaseVideos: (count) => `Purchase +${count} Videos`, or: "or", upgrade: (name) => `Upgrade to ${name}™`,
    totalVideos: (count, price) => `${count} Total Videos · ${price}`,
  },
  es: {
    myProfile: "Mi perfil", legacyMembership: "Membresía Legacy", manage: "Administrar contenido", eyebrow: "Tu membresía",
    heading: "Membresía y uso", intro: "Un resumen de las historias y los momentos que estás conservando.",
    yourMembership: "Tu membresía", currentPlan: "Plan actual", themes: "Acceso a temas",
    billing: "Facturación de la membresía", pastDue: "El pago requiere atención.", monthly: "Suscripción mensual",
    periodEnds: (date) => ` · El período actual termina el ${date}`, usage: "Resumen de uso",
    usageIntro: "Los momentos publicados cuentan para el uso. Los borradores y los momentos archivados no cuentan.",
    photos: "Fotos", stories: "Historias", audio: "Momentos de audio", publicVideos: "Videos públicos",
    nonPublicVideos: "Videos no públicos", videos: "Videos", future: "Future Moment Makers™", cannotOpen: "Momentos Cannot Open Until™",
    videoOptions: "Opciones de video", unlimited: "Sin límite basado en el plan", reference: (limit) => ` · Referencia del plan: ${limit}`,
    unavailable: "Límite del plan no disponible", atLimit: "En el límite del plan o por encima", nearLimit: "Cerca del límite del plan",
    approaching: "Acercándose al límite del plan", progress: (label) => `${label} respecto al límite del plan`,
    progressValue: (current, limit) => `${current.toLocaleString("es")} de ${limit.toLocaleString("es")}`, paidUnavailable: "Las compras de pago no están disponibles. Puedes seguir accediendo a tu membresía actual.",
    additionalVideos: (count, price) => `+${count} videos adicionales · $${price} pago único`,
    purchaseVideos: (count) => `Comprar +${count} videos`, or: "o", upgrade: (name) => `Mejorar a ${name}™`,
    totalVideos: (count, price) => `${count} videos en total · ${price}`,
  },
};
