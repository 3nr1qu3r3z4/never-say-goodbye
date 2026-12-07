import type { Language } from "@/lib/language";

type FrameMessages = {
  explore: string; image: string; home: string; appears: string;
  contents: [string, string, string, string, string, string];
  availability: string; sizes: string; connection: string; email: string; placeholder: string;
  saving: string; notify: string; privacy: string; invalid: string; success: string; saveFailed: string;
  metadataTitle: string; metadataDescription: string;
};

export const frameMessages: Record<Language, FrameMessages> = {
  en: {
    explore: "Explore Legacy Frame™", image: "Legacy Frame™ displaying a family portrait in a warm living room",
    home: "A home for the moments you share", appears: "What Appears On The Frame?",
    contents: ["Messages From Family", "Shared Photos", "Family Videos", "Audio Moments", "Cannot Open Until™ Moments", "Future Moment Maker™ Milestones"],
    availability: "Availability", sizes: "Available in multiple sizes and finishes.", connection: "Connection Beyond Goodbye",
    email: "Email address", placeholder: "Your email address", saving: "Saving...", notify: "Notify Me When Available",
    privacy: "Your email is saved with your interest. Availability details will be shared here when announced.",
    invalid: "Enter a valid email address.", success: "Your interest has been recorded. Availability details will be shared here when announced.",
    saveFailed: "Your interest could not be recorded. Please try again later.",
    metadataTitle: "Legacy Frame™ | Never Say Goodbye",
    metadataDescription: "Display your family's moments, photos, videos, and audio at home with Legacy Frame™.",
  },
  es: {
    explore: "Explorar Legacy Frame™", image: "Legacy Frame™ muestra un retrato familiar en una acogedora sala",
    home: "Un hogar para los momentos que compartes", appears: "¿Qué aparece en el marco?",
    contents: ["Mensajes de la familia", "Fotos compartidas", "Videos familiares", "Momentos de audio", "Momentos Cannot Open Until™", "Acontecimientos de Future Moment Maker™"],
    availability: "Disponibilidad", sizes: "Disponible en varios tamaños y acabados.", connection: "Conexión más allá de la despedida",
    email: "Correo electrónico", placeholder: "Tu correo electrónico", saving: "Guardando...", notify: "Avisarme cuando esté disponible",
    privacy: "Tu correo se guarda junto con tu interés. Los detalles de disponibilidad se compartirán aquí cuando se anuncien.",
    invalid: "Introduce una dirección de correo electrónico válida.", success: "Tu interés se ha registrado. Los detalles de disponibilidad se compartirán aquí cuando se anuncien.",
    saveFailed: "No se pudo registrar tu interés. Inténtalo de nuevo más tarde.",
    metadataTitle: "Legacy Frame™ | Never Say Goodbye",
    metadataDescription: "Muestra en casa los momentos, fotos, videos y audios de tu familia con Legacy Frame™.",
  },
};
