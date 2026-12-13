import type { Language } from "@/lib/language";

type Common = {
  portraitArea: (name: string) => string; portrait: (name: string) => string;
  moments: string; bornIn: string; calledHome: string; livesIn: string; milestones: string; born: string;
  married: string; shared: string; personal: string; future: string; reserved: string; connected: string;
  video: string; videoFor: (title: string) => string; learnFrame: string; frameAlt: string;
  keepClose: string; frameDescription: string; learnMore: string; tagline: string; viewJohn: string;
};

export const doeCommon: Record<Language, Common> = {
  en: {
    portraitArea: (name) => `Profile portrait area for ${name}`, portrait: (name) => `Portrait of ${name}`,
    moments: "My Moments", bornIn: "Born In", calledHome: "Called Home", livesIn: "Lives In",
    milestones: "Life Milestones", born: "Born", married: "Married", shared: "Shared Moments",
    personal: "Personal Moments", future: "For the moments still to come",
    reserved: "These moments are reserved for the people and milestones they were created for.",
    connected: "Always connected", video: "Video placeholder", videoFor: (title) => `Video placeholder for ${title}`,
    learnFrame: "Learn more about Legacy Frame™", frameAlt: "Legacy Frame™ displaying a family photo in a warm living room",
    keepClose: "Keep Memories Close", frameDescription: "Transform cherished photos, videos, and voice recordings into a beautifully prepared Legacy Frame™.",
    learnMore: "Learn More", tagline: "Connection Beyond Goodbye", viewJohn: "View John's Moments",
  },
  es: {
    portraitArea: (name) => `Área del retrato de perfil de ${name}`, portrait: (name) => `Retrato de ${name}`,
    moments: "Mis momentos", bornIn: "Lugar de nacimiento", calledHome: "Llamó hogar a", livesIn: "Vive en",
    milestones: "Acontecimientos de vida", born: "Nacimiento", married: "Matrimonio", shared: "Momentos compartidos",
    personal: "Momentos personales", future: "Para los momentos que están por venir",
    reserved: "Estos momentos están reservados para las personas y los acontecimientos para los que fueron creados.",
    connected: "Siempre conectados", video: "Marcador de video", videoFor: (title) => `Marcador de video para ${title}`,
    learnFrame: "Conoce más sobre Legacy Frame™", frameAlt: "Legacy Frame™ mostrando una foto familiar en una acogedora sala",
    keepClose: "Mantén cerca los recuerdos", frameDescription: "Transforma fotos, videos y grabaciones de voz preciados en un Legacy Frame™ cuidadosamente preparado.",
    learnMore: "Conocer más", tagline: "Conexión más allá del adiós", viewJohn: "Ver los momentos de John",
  },
};

type Person = {
  description: string; roles: [string, string, string]; milestoneLabels: [string, string, string];
  dates: [string, string, string]; message: string; words: string; sharedTitles: string[]; personalTitles: string[]; relationships: string[];
};

export const doePeople: Record<"emma" | "james" | "mary", Record<Language, Person>> = {
  emma: {
    en: { description: "Explore Emma Rose Doe's moments, stories, and messages for the people she loves.",
      roles: ["Daughter", "Sister", "Artist"], milestoneLabels: ["Born", "Moved to Portland", "First Solo Exhibition"],
      dates: ["September 18, 1985", "2009", "2017"], message: "❤️ A Message From Emma", words: "Moments in her own words",
      sharedTitles: ["Childhood Memories", "Learning to Paint With Mom", "What Family Means to Me", "My Favorite Holiday"],
      personalTitles: ["For My Future Children", "Open On Your 30th Birthday", "A Letter to My Parents"], relationships: ["Father", "Mother", "Brother"] },
    es: { description: "Explora los momentos, historias y mensajes de Emma Rose Doe para las personas que ama.",
      roles: ["Hija", "Hermana", "Artista"], milestoneLabels: ["Nacimiento", "Mudanza a Portland", "Primera exposición individual"],
      dates: ["18 de septiembre de 1985", "2009", "2017"], message: "❤️ Un mensaje de Emma", words: "Momentos en sus propias palabras",
      sharedTitles: ["Recuerdos de la infancia", "Aprender a pintar con mamá", "Lo que significa la familia para mí", "Mi festividad favorita"],
      personalTitles: ["Para mis futuros hijos", "Ábrelo en tu cumpleaños número 30", "Una carta para mis padres"], relationships: ["Padre", "Madre", "Hermano"] },
  },
  james: {
    en: { description: "Explore James Michael Doe's moments, stories, and messages for the people he loves.",
      roles: ["Husband", "Father", "Fire Fighter"], milestoneLabels: ["Born", "Married", "First Child"],
      dates: ["May 3, 1982", "June 14, 2008", "March 22, 2011"], message: "", words: "Moments in his own words",
      sharedTitles: ["Growing Up With Mom & Dad", "The Day I Became a Father", "Lessons From My Parents", "Family Traditions I Carry On"],
      personalTitles: ["For My Children", "Open On Your Wedding Day", "A Letter to My Future Self"], relationships: ["Father", "Mother", "Sister"] },
    es: { description: "Explora los momentos, historias y mensajes de James Michael Doe para las personas que ama.",
      roles: ["Esposo", "Padre", "Bombero"], milestoneLabels: ["Nacimiento", "Matrimonio", "Primer hijo"],
      dates: ["3 de mayo de 1982", "14 de junio de 2008", "22 de marzo de 2011"], message: "", words: "Momentos en sus propias palabras",
      sharedTitles: ["Crecer con mamá y papá", "El día que me convertí en padre", "Lecciones de mis padres", "Tradiciones familiares que continúo"],
      personalTitles: ["Para mis hijos", "Ábrelo el día de tu boda", "Una carta para mi yo del futuro"], relationships: ["Padre", "Madre", "Hermana"] },
  },
  mary: {
    en: { description: "Explore Mary Elizabeth Doe's moments, stories, and messages for the people she loves.",
      roles: ["Wife", "Mother", "Educator"], milestoneLabels: ["Born", "Married", "Teaching Career"],
      dates: ["March 12, 1958", "August 12, 1979", "1981–2018"], message: "❤️ A Message From Mom", words: "Moments in her own words",
      sharedTitles: ["The Day We Met", "Family Traditions", "What Being A Mother Taught Me", "My Favorite Holiday Memory"],
      personalTitles: ["For My Grandchildren", "Open On Your Wedding Day", "A Letter To My Future Family"], relationships: ["Spouse", "Son", "Daughter"] },
    es: { description: "Explora los momentos, historias y mensajes de Mary Elizabeth Doe para las personas que ama.",
      roles: ["Esposa", "Madre", "Educadora"], milestoneLabels: ["Nacimiento", "Matrimonio", "Carrera docente"],
      dates: ["12 de marzo de 1958", "12 de agosto de 1979", "1981–2018"], message: "❤️ Un mensaje de mamá", words: "Momentos en sus propias palabras",
      sharedTitles: ["El día que nos conocimos", "Tradiciones familiares", "Lo que me enseñó ser madre", "Mi recuerdo favorito de una festividad"],
      personalTitles: ["Para mis nietos", "Ábrelo el día de tu boda", "Una carta para mi futura familia"], relationships: ["Esposo", "Hijo", "Hija"] },
  },
};
