import type { Language } from "@/lib/language";

type PageMetadata = { title: string; description: string };
type LocalizedPage = "about" | "offers" | "help" | "createMoment" | "drafts" | "login" | "signup" | "pricing" | "billingReturn" | "membership" | "manageContent" | "legacyControls" | "myProfile";

export const metadataMessages: Record<Language, Record<LocalizedPage, PageMetadata>> = {
  en: {
    about: { title: "Why We Exist | Never Say Goodbye", description: "Learn about the purpose, values, and intentions behind Never Say Goodbye." },
    offers: { title: "What NSG Offers | Never Say Goodbye", description: "Explore the features and examples that help families preserve and share their stories." },
    help: { title: "Help Center | Never Say Goodbye", description: "Guides, frequently asked questions, and support for Never Say Goodbye." },
    createMoment: { title: "Create A Moment | Never Say Goodbye", description: "Choose how you would like to preserve this moment." },
    drafts: { title: "My Drafts | Never Say Goodbye", description: "Continue the moments and messages you have saved." },
    login: { title: "Sign In | Never Say Goodbye", description: "Sign in to your Moment Maker account." },
    signup: { title: "Become A Moment Maker™ | Never Say Goodbye", description: "Start preserving the moments, stories, and connections that matter most." },
    pricing: { title: "Membership Plans & Pricing | Never Say Goodbye", description: "Explore Never Say Goodbye membership options, pricing, and benefits." },
    billingReturn: { title: "Payment Status | Never Say Goodbye", description: "Check the status of your Never Say Goodbye payment." },
    membership: { title: "Membership & Usage | Never Say Goodbye", description: "See your membership and content usage." },
    manageContent: { title: "Manage Content | Never Say Goodbye", description: "Manage your moments and Future Moment Makers." },
    legacyControls: { title: "Legacy Controls™ | Never Say Goodbye", description: "Choose who can find your Moment Maker profile, what they can see, and who can contribute to your story." },
    myProfile: { title: "My Profile | Never Say Goodbye", description: "Manage your Moment Maker profile." },
  },
  es: {
    about: { title: "Por qué existimos | Never Say Goodbye", description: "Conoce el propósito, los valores y la intención de Never Say Goodbye." },
    offers: { title: "Lo que ofrece NSG | Never Say Goodbye", description: "Descubre las funciones y los ejemplos que ayudan a las familias a conservar y compartir sus historias." },
    help: { title: "Centro de ayuda | Never Say Goodbye", description: "Guías, preguntas frecuentes y asistencia para Never Say Goodbye." },
    createMoment: { title: "Crear un momento | Never Say Goodbye", description: "Elige cómo deseas conservar este momento." },
    drafts: { title: "Mis borradores | Never Say Goodbye", description: "Retoma los momentos y mensajes que has guardado." },
    login: { title: "Iniciar sesión | Never Say Goodbye", description: "Inicia sesión en tu cuenta de Moment Maker." },
    signup: { title: "Conviértete en Moment Maker™ | Never Say Goodbye", description: "Empieza a conservar los momentos, las historias y las conexiones que más importan." },
    pricing: { title: "Planes y precios de membresía | Never Say Goodbye", description: "Explora las opciones de membresía y los precios de Never Say Goodbye." },
    billingReturn: { title: "Estado del pago | Never Say Goodbye", description: "Consulta el estado de tu pago en Never Say Goodbye." },
    membership: { title: "Membresía y uso | Never Say Goodbye", description: "Consulta tu membresía y el uso de tu contenido." },
    manageContent: { title: "Administrar contenido | Never Say Goodbye", description: "Administra tus momentos y Future Moment Makers." },
    legacyControls: { title: "Legacy Controls™ | Never Say Goodbye", description: "Elige quién puede encontrar tu perfil de Moment Maker, qué puede ver y quién puede contribuir a tu historia." },
    myProfile: { title: "Mi perfil | Never Say Goodbye", description: "Administra tu perfil de Moment Maker." },
  },
};
