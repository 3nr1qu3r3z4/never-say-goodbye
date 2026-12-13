import type { Language } from "@/lib/language";

type Step = { title: string; description: string; additionalDescription?: string; closingDescription?: string };
type OffersMessages = {
  heading: string; futureHeading: string; futureIntro: string; capsule: string; restricted: string;
  legacyWithLove: string; howItWorks: string; steps: Step[];
  meet: string; meetDescription: string; featured: string; example: string; portrait: string;
  johnDescription: string; viewProfile: string; featuredWeek: string; loading: string;
  upcoming: string; meaningful: string; sealed: [string, string, string]; sealedDescription: string;
  frameLink: string; frameAlt: string; frameHeading: string; frameDescription: string;
  alwaysConnected: string; alwaysClose: string; learnMore: string;
  calendarDescription: string; calendarLink: string; features: [string, string, string, string];
  unavailable: string; noProfiles: string; viewNamedProfile: (name: string) => string;
  videoUnavailable: string; videoFailed: string; videoLoadFailed: string;
  videoLabel: string; videoUnsupported: string; videoPlay: string;
  digitalRights: {
    label: string; heading: string; intro: string;
    questions: { question: string; answer: string; description: string }[];
    closing: [string, string];
  };
};

export const offersMessages: Record<Language, OffersMessages> = {
  en: {
    heading: "What NSG Offers", futureHeading: "❤️ A Message For The Future",
    futureIntro: "Imagine recording a message today that your child won't open until they turn 18.",
    capsule: "(NSG Time Capsule)", restricted: "Create a Moment for a recipient to open at a chosen future time. Access is currently limited to approved accounts.",
    legacyWithLove: "A legacy made with love", howItWorks: "How It Works",
    steps: [
      { title: "Record Your Story", description: "Capture the stories, wisdom, and little moments that make a life uniquely yours." },
      { title: "Leave Messages", description: "Share your voice and words with the people you love, whenever they may need them." },
      { title: "Protect Private Memories", description: "Keep personal memories thoughtfully preserved and shared on your terms." },
      { title: "Deliver Comfort", description: "Let a familiar voice and a heartfelt message bring closeness to meaningful days." },
      { title: "❤️ Connected, Even When You're Not", description: "Schedules, school, time zones, and responsibilities make conversations difficult.", additionalDescription: "Life gets busy.", closingDescription: "Family shouldn't have to wait." },
      { title: "🎂 Stop Making Notes", description: "Birthdays, anniversaries, and milestones are important, but shouldn't be another thing to remember.", additionalDescription: "Never Say Goodbye helps you remember the moments that matter." },
    ],
    meet: "❤️ Meet Our Moment Makers™", meetDescription: "Discover the stories, memories, and legacies being preserved by families in the Never Say Goodbye™ community.",
    featured: "Featured Moment Maker", example: "Example profile", portrait: "Portrait of John Michael Doe",
    johnDescription: "A veteran and lifelong musician, John finds joy in family dinners, old songs, and sharing the stories behind them.",
    viewProfile: "View Profile", featuredWeek: "Featured This Week", loading: "Loading this week's Moment Makers™…",
    upcoming: "For the days still to come", meaningful: "Leave something meaningful for the moments that matter most.",
    sealed: ["Birthday Messages", "Wedding Day Messages", "Messages for the Future"],
    sealedDescription: "A message from the heart, saved for just the right time.",
    frameLink: "Learn more about Legacy Frame™", frameAlt: "A framed portrait resting on a side table in a warm living room",
    frameHeading: "A Window Into Your Family's Story",
    frameDescription: "Display your favorite moments, photos, videos, and audio from the people who matter most.",
    alwaysConnected: "Always connected.", alwaysClose: "Always close.", learnMore: "Learn More",
    calendarDescription: "Keep track of shared birthdays, anniversaries, graduations, and family milestones.",
    calendarLink: "Explore Family Calendar™",
    features: [
      "Build meaningful connections with family, friends, mentors, and the people who matter most.",
      "Preserve family relationships across generations and keep your story connected.",
      "Create moments today for children, grandchildren, and family members whose stories are still unfolding.",
      "Create a Moment for a recipient to open at a chosen future time.",
    ],
    unavailable: "Featured profiles are temporarily unavailable.", noProfiles: "No profiles are featured this week.",
    viewNamedProfile: (name) => `View ${name}'s profile`,
    videoUnavailable: "The video is unavailable. Please try again.",
    videoFailed: "The video could not be played. Please try again.",
    videoLoadFailed: "The video could not be loaded. Please try again later.",
    videoLabel: "A Message For The Future promotional video",
    videoUnsupported: "Your browser does not support video playback.", videoPlay: "Play A Message For The Future",
    digitalRights: {
      label: "Digital Media Rights",
      heading: "Your Content. Your Legacy.",
      intro: "Before you trust NSG with your memories, stories, photos, videos, and family history, we believe you deserve clear answers.",
      questions: [
        { question: "Do I own my content?", answer: "Yes.", description: "The content you create and upload to NSG remains yours. Your stories, photos, videos, memories, and family contributions belong to you." },
        { question: "Does NSG sell my content?", answer: "No.", description: "NSG does not sell your photos, videos, stories, personal memories, or family content." },
        { question: "Does NSG use my content to train AI?", answer: "No.", description: "Your content is not used to train artificial intelligence models without your explicit permission." },
        { question: "Who controls access to my memories?", answer: "You do.", description: "You decide who can view, contribute to, and participate in the moments, memories, and connections you create." },
        { question: "Can I download or preserve my content?", answer: "Yes.", description: "NSG is built around preservation, not ownership transfer. Your memories should remain accessible to you and your family." },
        { question: "Why does NSG exist?", answer: "Because memories matter.", description: "Families deserve a place to preserve stories, celebrate lives, maintain connections, and pass meaningful moments from one generation to the next." },
      ],
      closing: ["Your content is your legacy.", "Our responsibility is helping you preserve it."],
    },
  },
  es: {
    heading: "Lo que ofrece NSG", futureHeading: "❤️ Un mensaje para el futuro",
    futureIntro: "Imagina grabar hoy un mensaje que tu hijo o hija no abrirá hasta cumplir 18 años.",
    capsule: "(Cápsula del tiempo de NSG)", restricted: "Crea un momento para que un destinatario lo abra en una fecha futura elegida. Por ahora, el acceso está limitado a cuentas aprobadas.",
    legacyWithLove: "Un legado creado con amor", howItWorks: "Cómo funciona",
    steps: [
      { title: "Graba tu historia", description: "Conserva las historias, la sabiduría y los pequeños momentos que hacen única tu vida." },
      { title: "Deja mensajes", description: "Comparte tu voz y tus palabras con las personas que amas, cuando puedan necesitarlas." },
      { title: "Protege los recuerdos privados", description: "Conserva tus recuerdos personales con cuidado y compártelos en tus propios términos." },
      { title: "Brinda consuelo", description: "Permite que una voz familiar y un mensaje sincero acerquen a tus seres queridos en días importantes." },
      { title: "❤️ Conectados, incluso a la distancia", description: "Los horarios, la escuela, las zonas horarias y las responsabilidades dificultan las conversaciones.", additionalDescription: "La vida se llena de ocupaciones.", closingDescription: "La familia no debería tener que esperar." },
      { title: "🎂 Deja de hacer recordatorios", description: "Los cumpleaños, aniversarios y momentos importantes merecen celebrarse, sin ser otra cosa que tengas que recordar.", additionalDescription: "Never Say Goodbye te ayuda a recordar los momentos que importan." },
    ],
    meet: "❤️ Conoce a nuestros Moment Makers™", meetDescription: "Descubre las historias, los recuerdos y los legados que conservan las familias de la comunidad Never Say Goodbye™.",
    featured: "Moment Maker destacado", example: "Perfil de ejemplo", portrait: "Retrato de John Michael Doe",
    johnDescription: "Veterano y músico de toda la vida, John disfruta de las cenas familiares, las canciones antiguas y las historias que hay detrás de ellas.",
    viewProfile: "Ver perfil", featuredWeek: "Destacados de esta semana", loading: "Cargando los Moment Makers™ de esta semana…",
    upcoming: "Para los días que están por venir", meaningful: "Deja algo significativo para los momentos que más importan.",
    sealed: ["Mensajes de cumpleaños", "Mensajes para el día de la boda", "Mensajes para el futuro"],
    sealedDescription: "Un mensaje de corazón, guardado para el momento adecuado.",
    frameLink: "Conoce más sobre Legacy Frame™", frameAlt: "Un retrato enmarcado sobre una mesa auxiliar en una acogedora sala",
    frameHeading: "Una ventana a la historia de tu familia",
    frameDescription: "Muestra tus momentos, fotos, videos y audios favoritos de las personas que más te importan.",
    alwaysConnected: "Siempre conectados.", alwaysClose: "Siempre cerca.", learnMore: "Conoce más",
    calendarDescription: "Lleva un registro de cumpleaños, aniversarios, graduaciones y momentos familiares importantes compartidos.",
    calendarLink: "Explorar Family Calendar™",
    features: [
      "Crea conexiones significativas con familiares, amistades, mentores y las personas más importantes.",
      "Conserva las relaciones familiares a través de las generaciones y mantén conectada tu historia.",
      "Crea hoy momentos para hijos, nietos y familiares cuyas historias aún se están desarrollando.",
      "Crea un momento para que un destinatario lo abra en una fecha futura elegida.",
    ],
    unavailable: "Los perfiles destacados no están disponibles temporalmente.", noProfiles: "No hay perfiles destacados esta semana.",
    viewNamedProfile: (name) => `Ver el perfil de ${name}`,
    videoUnavailable: "El video no está disponible. Inténtalo de nuevo.",
    videoFailed: "No se pudo reproducir el video. Inténtalo de nuevo.",
    videoLoadFailed: "No se pudo cargar el video. Inténtalo de nuevo más tarde.",
    videoLabel: "Video promocional Un mensaje para el futuro",
    videoUnsupported: "Tu navegador no admite la reproducción de videos.", videoPlay: "Reproducir Un mensaje para el futuro",
    digitalRights: {
      label: "Derechos de los medios digitales",
      heading: "Tu contenido. Tu legado.",
      intro: "Antes de que confíes a NSG tus recuerdos, historias, fotos, videos e historia familiar, creemos que mereces respuestas claras.",
      questions: [
        { question: "¿Mi contenido me pertenece?", answer: "Sí.", description: "El contenido que creas y subes a NSG sigue siendo tuyo. Tus historias, fotos, videos, recuerdos y contribuciones familiares te pertenecen." },
        { question: "¿NSG vende mi contenido?", answer: "No.", description: "NSG no vende tus fotos, videos, historias, recuerdos personales ni contenido familiar." },
        { question: "¿NSG utiliza mi contenido para entrenar inteligencia artificial?", answer: "No.", description: "Tu contenido no se utiliza para entrenar modelos de inteligencia artificial sin tu permiso explícito." },
        { question: "¿Quién controla el acceso a mis recuerdos?", answer: "Tú.", description: "Tú decides quién puede ver, contribuir y participar en los momentos, recuerdos y conexiones que creas." },
        { question: "¿Puedo descargar o conservar mi contenido?", answer: "Sí.", description: "NSG está diseñado para conservar, no para transferir la propiedad. Tus recuerdos deben seguir siendo accesibles para ti y tu familia." },
        { question: "¿Por qué existe NSG?", answer: "Porque los recuerdos importan.", description: "Las familias merecen un lugar para conservar historias, celebrar vidas, mantener conexiones y transmitir momentos significativos de una generación a otra." },
      ],
      closing: ["Tu contenido es tu legado.", "Nuestra responsabilidad es ayudarte a conservarlo."],
    },
  },
};
