import type { Language } from "@/lib/language";

type Messages = {
  description: string; portraitArea: string; portrait: string; myMoments: string;
  friend: string; veteran: string; mentor: string; bornIn: string; calledHome: string; milestones: string;
  born: string; birthday: string; enlisted: string; married: string; retired: string; message: string;
  ownWords: string; shared: string; videoPlaceholder: string; videoFor: (title: string) => string;
  sharedTitles: readonly string[]; upcoming: string; personal: string; personalTitles: readonly string[];
  reserved: string; connected: string; relationship: string; frameLabel: string; frameAlt: string;
  close: string; frameDescription: string; learn: string; tagline: string;
};

export const bobbyExampleMessages: Record<Language, Messages> = {
  en: {
    description: "Explore Robert “Bobby” Hayes's moments, stories, and messages for the people he loves.",
    portraitArea: "Profile portrait area for Robert “Bobby” Hayes", portrait: "Portrait of Robert “Bobby” Hayes",
    myMoments: "My Moments", friend: "Friend", veteran: "Veteran", mentor: "Mentor", bornIn: "Born In",
    calledHome: "Called Home", milestones: "Life Milestones", born: "Born", birthday: "April 8, 1956",
    enlisted: "Enlisted", married: "Married", retired: "Retired from Service", message: "❤️ A Message From Bobby",
    ownWords: "Moments in his own words", shared: "Shared Moments", videoPlaceholder: "Video placeholder",
    videoFor: (title) => `Video placeholder for ${title}`,
    sharedTitles: ["Basic Training Stories", "The Day We Met in the Army", "Life After Service", "Lessons from Friendship"],
    upcoming: "For the moments still to come", personal: "Personal Moments",
    personalTitles: ["For My Family", "Open On Veterans Day", "A Letter to My Brothers"],
    reserved: "These moments are reserved for the people and milestones they were created for.",
    connected: "Always connected", relationship: "Lifelong Friend", frameLabel: "Learn more about Legacy Frame™",
    frameAlt: "Legacy Frame™ displaying a family photo in a warm living room", close: "Keep Memories Close",
    frameDescription: "Transform cherished photos, videos, and voice recordings into a beautifully prepared Legacy Frame™.",
    learn: "Learn More", tagline: "Connection Beyond Goodbye",
  },
  es: {
    description: "Descubre los momentos, historias y mensajes de Robert “Bobby” Hayes para las personas que quiere.",
    portraitArea: "Área del retrato de perfil de Robert “Bobby” Hayes", portrait: "Retrato de Robert “Bobby” Hayes",
    myMoments: "Mis momentos", friend: "Amigo", veteran: "Veterano", mentor: "Mentor", bornIn: "Lugar de nacimiento",
    calledHome: "Lugar de fallecimiento", milestones: "Momentos importantes de su vida", born: "Nacimiento", birthday: "8 de abril de 1956",
    enlisted: "Alistamiento", married: "Matrimonio", retired: "Retiro del servicio", message: "❤️ Un mensaje de Bobby",
    ownWords: "Momentos en sus propias palabras", shared: "Momentos compartidos", videoPlaceholder: "Espacio para video",
    videoFor: (title) => `Espacio para el video de ${title}`,
    sharedTitles: ["Historias del entrenamiento básico", "El día que nos conocimos en el ejército", "La vida después del servicio", "Lecciones de amistad"],
    upcoming: "Para los momentos que aún están por venir", personal: "Momentos personales",
    personalTitles: ["Para mi familia", "Abrir el Día de los Veteranos", "Una carta para mis hermanos"],
    reserved: "Estos momentos están reservados para las personas y los acontecimientos para los que se crearon.",
    connected: "Siempre conectados", relationship: "Amigo de toda la vida", frameLabel: "Conoce más sobre Legacy Frame™",
    frameAlt: "Legacy Frame™ muestra una foto familiar en una acogedora sala", close: "Mantén cerca los recuerdos",
    frameDescription: "Transforma fotos, videos y grabaciones de voz preciados en un Legacy Frame™ cuidadosamente preparado.",
    learn: "Conocer más", tagline: "Conexión más allá de la despedida",
  },
};
