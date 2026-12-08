import type { Language } from "@/lib/language";

type Messages = {
  description: string; featured: string; featuredIntro: string; portraitArea: string; portrait: string;
  roles: string[]; about: string; biography: string; motto: string; mottoText: string; born: string; married: string;
  viewTree: string; storiesHeading: string; photoSoon: string; privacy: string; privacyIntro: string;
  generations: string; treeHeading: string; treeIntro: string; treeExample: string; treeLines: string;
  futureHeading: string; futureIntro: string; futureNames: string[]; futureDescriptions: string[]; debbie: string; exploreDebbie: string;
  remembering: string; placeholders: string; placeholdersIntro: string; calendarPreview: string; events: string; eventIntro: string;
  eventTitles: string[]; eventDates: string[]; closeAtHand: string; visited: string; visitedIntro: string;
  relationships: string[]; treeRelationships: string[][]; viewMary: string; viewBobby: string;
  frameDescription: string; alwaysConnected: string; alwaysClose: string;
  sharedTitles: string[]; sharedStories: string[]; sharedAlts: string[]; personalTitles: string[];
  firstButton: string; firstClose: string; firstTitle: string; firstGreeting: string; firstParagraph: string; firstSecond: string; firstSignoff: string;
  privateMoment: string; privateExample: string; protected: string; demo: string; sampleCode: string; codeLabel: string; showCode: string; hideCode: string;
  invalidCode: string; requiredCode: string; cancel: string; unlock: string;
};

export const johnExampleMessages: Record<Language, Messages> = {
  en: {
    description: "Explore John Michael Doe's moments, stories, and messages for the people he loves.",
    featured: "Featured Example Profile", featuredIntro: "Explore what a completed Never Say Goodbye profile can become.",
    portraitArea: "Portrait of a mature man for the John Michael Doe legacy profile", portrait: "Warm portrait of a smiling mature man",
    roles: ["Father", "Veteran", "Musician"], about: "A Little About John",
    biography: "John grew up in San Diego and made a home in Nashville with Mary. A veteran and lifelong musician, he finds joy in family dinners, old songs, and passing along the stories behind them. He hopes James, Emma, and the generations after them will always know how much the ordinary days mattered.",
    motto: "Personal Motto", mottoText: "“Be present for the moments that matter.”", born: "June 6, 1955", married: "August 12, 1979",
    viewTree: "🌳 View Legacy Tree™", storiesHeading: "Stories in his own words", photoSoon: "Photo unavailable",
    privacy: "Cannot Open Until™ & Privacy", privacyIntro: "These fictional examples illustrate private and scheduled moments. Try the sample code JOHN2026 to see the demonstration. It unlocks sample text only and is not a real access control.",
    generations: "A place for every generation", treeHeading: "John's Legacy Tree™", treeIntro: "The people who shaped John's story and the generations still to come.",
    treeExample: "Illustrative example: actual Legacy Trees show membership, not inferred generations.", treeLines: "Lines indicate generations, not specific parentage. Relationships are relative to John unless otherwise noted.",
    futureHeading: "For generations to come", futureIntro: "These fictional profiles illustrate reserved places for future loved ones. Only Debbie's example has a detail page.",
    futureNames: ["A Future Grandchild", "Another Future Grandchild", "Future Godchild"],
    futureDescriptions: ["A place to share family stories with a future grandchild.", "A separate place for another grandchild's future memories.", "A place for a godchild's story before they have an account."],
    debbie: "James has reserved a place for his daughter.", exploreDebbie: "Explore Debbie's example",
    remembering: "Remembering family", placeholders: "Family Placeholders", placeholdersIntro: "Family members can appear in the tree even if they never had an account.",
    calendarPreview: "Family Calendar™ Preview", events: "Upcoming Family Events", eventIntro: "Example dates for this showcase, not a live calendar.",
    eventTitles: ["Emma Doe Birthday", "James & Sarah Anniversary", "Lucas Doe Graduation"], eventDates: ["November 18", "June 14", "May 25"],
    closeAtHand: "Close at hand", visited: "Frequently Visited", visitedIntro: "A fictional example of a shortcut to profiles John visits frequently.",
    relationships: ["Spouse", "Son", "Daughter", "Lifelong Friend", "Daughter-in-law", "Granddaughter", "Grandson"],
    treeRelationships: [["John's grandmother"], ["James's grandfather", "James's grandmother"], ["John", "Wife"], ["Son", "Daughter-in-law", "Daughter"], ["Granddaughter", "Grandson"]],
    viewMary: "View Mary's Moments", viewBobby: "View Bobby's Moments",
    frameDescription: "Transform cherished photos, videos, and voice recordings into a beautifully prepared Legacy Frame™. Display moments from the people who matter most.",
    alwaysConnected: "Always connected.", alwaysClose: "Always close.",
    sharedTitles: ["The Day I Met You", "Lessons I've Learned", "Meeting Mom", "Family Traditions I Carry On"],
    sharedStories: ["Mary and I met at a neighborhood gathering. Whether at home or at the fair, she always made everyone around her feel welcome.", "Listen before you offer advice. The people you love usually need your time more than the perfect answer.", "I brought flowers to our first dinner together and spent the evening laughing with her family around the table.", "Sunday suppers were never fancy, but everyone had a place at the table and a story to share."],
    sharedAlts: ["A joyful moment together at a state fair", "A mechanic looking at an open car hood", "A family sharing a conversation in their living room", "An illustrative photo of a multigenerational family sharing a meal at a table"],
    personalTitles: ["Open On Your Wedding Day", "When You Become A Parent", "On My First Grandchild's Birthday"],
    firstButton: "❤️ Read John's First Message", firstClose: "Close message", firstTitle: "John's First Message", firstGreeting: "To my family,",
    firstParagraph: "If you are reading this, I hope you remember the laughter around our table, the songs we sang together, and how welcome you always were in our home.",
    firstSecond: "Keep telling your stories. The little moments are worth remembering, too.", firstSignoff: "With love,",
    privateMoment: "Private Moment", privateExample: "This sample message illustrates a private moment. The demonstration code does not protect real content.",
    protected: "ACCESS PROTECTED", demo: "This is a demonstration of a protected moment.", sampleCode: "Enter the sample code JOHN2026 to continue.",
    codeLabel: "Access Code", showCode: "Show access code", hideCode: "Hide access code", invalidCode: "The access code entered is not valid. Please try again.",
    requiredCode: "Enter the sample access code.", cancel: "Cancel", unlock: "Unlock Moment",
  },
  es: {
    description: "Explora los momentos, historias y mensajes de John Michael Doe para las personas que ama.",
    featured: "Perfil de ejemplo destacado", featuredIntro: "Descubre lo que puede llegar a ser un perfil completo de Never Say Goodbye.",
    portraitArea: "Retrato de un hombre adulto para el perfil de legado de John Michael Doe", portrait: "Retrato cálido de un hombre adulto sonriente",
    roles: ["Padre", "Veterano", "Músico"], about: "Un poco sobre John",
    biography: "John creció en San Diego y formó un hogar en Nashville con Mary. Veterano y músico de toda la vida, disfruta de las cenas familiares, las canciones antiguas y de compartir las historias que hay detrás. Espera que James, Emma y las generaciones futuras siempre sepan cuánto importaban los días ordinarios.",
    motto: "Lema personal", mottoText: "«Está presente en los momentos que importan».", born: "6 de junio de 1955", married: "12 de agosto de 1979",
    viewTree: "🌳 Ver Legacy Tree™", storiesHeading: "Historias en sus propias palabras", photoSoon: "Foto no disponible",
    privacy: "Cannot Open Until™ y privacidad", privacyIntro: "Estos ejemplos ficticios ilustran momentos privados y programados. Prueba el código de ejemplo JOHN2026 para ver la demostración. Solo muestra texto de ejemplo y no es un control de acceso real.",
    generations: "Un lugar para cada generación", treeHeading: "Legacy Tree™ de John", treeIntro: "Las personas que dieron forma a la historia de John y las generaciones que aún están por venir.",
    treeExample: "Ejemplo ilustrativo: los Legacy Trees reales muestran la pertenencia, no generaciones deducidas.", treeLines: "Las líneas indican generaciones, no relaciones de filiación específicas. Las relaciones son respecto a John salvo que se indique lo contrario.",
    futureHeading: "Para las generaciones futuras", futureIntro: "Estos perfiles ficticios ilustran lugares reservados para futuros seres queridos. Solo el ejemplo de Debbie tiene una página de detalles.",
    futureNames: ["Un futuro nieto", "Otro futuro nieto", "Futuro ahijado"],
    futureDescriptions: ["Un lugar para compartir historias familiares con un futuro nieto.", "Un lugar separado para los recuerdos futuros de otro nieto.", "Un lugar para la historia de un ahijado antes de que tenga una cuenta."],
    debbie: "James ha reservado un lugar para su hija.", exploreDebbie: "Explorar el ejemplo de Debbie",
    remembering: "Recordando a la familia", placeholders: "Familiares sin cuenta", placeholdersIntro: "Los familiares pueden aparecer en el árbol aunque nunca hayan tenido una cuenta.",
    calendarPreview: "Vista previa de Family Calendar™", events: "Próximos eventos familiares", eventIntro: "Fechas de ejemplo para esta muestra, no un calendario real.",
    eventTitles: ["Cumpleaños de Emma Doe", "Aniversario de James y Sarah", "Graduación de Lucas Doe"], eventDates: ["18 de noviembre", "14 de junio", "25 de mayo"],
    closeAtHand: "Siempre a mano", visited: "Visitados con frecuencia", visitedIntro: "Un ejemplo ficticio de acceso directo a los perfiles que John visita con frecuencia.",
    relationships: ["Esposa", "Hijo", "Hija", "Amigo de toda la vida", "Nuera", "Nieta", "Nieto"],
    treeRelationships: [["Abuela de John"], ["Abuelo de James", "Abuela de James"], ["John", "Esposa"], ["Hijo", "Nuera", "Hija"], ["Nieta", "Nieto"]],
    viewMary: "Ver los momentos de Mary", viewBobby: "Ver los momentos de Bobby",
    frameDescription: "Transforma fotos, videos y grabaciones de voz preciados en un Legacy Frame™ cuidadosamente preparado. Muestra momentos de las personas que más te importan.",
    alwaysConnected: "Siempre conectados.", alwaysClose: "Siempre cerca.",
    sharedTitles: ["El día que te conocí", "Lecciones que he aprendido", "Conocer a mamá", "Tradiciones familiares que continúo"],
    sharedStories: ["Mary y yo nos conocimos en una reunión del vecindario. En casa o en la feria, siempre hacía que todos a su alrededor se sintieran bienvenidos.", "Escucha antes de dar consejos. Las personas que amas suelen necesitar más tu tiempo que la respuesta perfecta.", "Llevé flores a nuestra primera cena y pasé la noche riendo con su familia alrededor de la mesa.", "Las cenas de los domingos nunca eran elegantes, pero todos tenían un lugar en la mesa y una historia que compartir."],
    sharedAlts: ["Un momento alegre juntos en una feria estatal", "Un mecánico mirando el capó abierto de un auto", "Una familia conversando en su sala", "Foto ilustrativa de varias generaciones de una familia compartiendo una comida"],
    personalTitles: ["Ábrelo el día de tu boda", "Cuando te conviertas en padre o madre", "En el cumpleaños de mi primer nieto"],
    firstButton: "❤️ Leer el primer mensaje de John", firstClose: "Cerrar mensaje", firstTitle: "El primer mensaje de John", firstGreeting: "A mi familia:",
    firstParagraph: "Si estás leyendo esto, espero que recuerdes las risas alrededor de nuestra mesa, las canciones que cantamos juntos y lo bienvenido que siempre fuiste en nuestro hogar.",
    firstSecond: "Sigan contando sus historias. Los pequeños momentos también merecen ser recordados.", firstSignoff: "Con cariño,",
    privateMoment: "Momento privado", privateExample: "Este mensaje de ejemplo ilustra un momento privado. El código de demostración no protege contenido real.",
    protected: "ACCESO PROTEGIDO", demo: "Esta es una demostración de un momento protegido.", sampleCode: "Introduce el código de ejemplo JOHN2026 para continuar.",
    codeLabel: "Código de acceso", showCode: "Mostrar código de acceso", hideCode: "Ocultar código de acceso", invalidCode: "El código de acceso introducido no es válido. Inténtalo de nuevo.",
    requiredCode: "Introduce el código de acceso de ejemplo.", cancel: "Cancelar", unlock: "Desbloquear momento",
  },
};
