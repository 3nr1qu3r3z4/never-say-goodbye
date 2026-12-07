import type { Language } from "@/lib/language";

type AboutSection = {
  title: string;
  paragraphs?: string[];
  features?: { title: string; description: string }[];
};

type AboutMessages = {
  heading: [string, string];
  introduction: string[];
  sections: AboutSection[];
};

export const aboutMessages: Record<Language, AboutMessages> = {
  en: {
    heading: ["Built for Family.", "Not for Followers."],
    introduction: [
      "The First Family Media Platform™",
      "Never Say Goodbye was created because some moments are too important to disappear into a timeline.",
      "We believe stories, voices, photos, and memories deserve a permanent place in the lives of the people they matter to most.",
      "Not followers.",
      "Family.",
    ],
    sections: [
      { title: "Why We Exist", paragraphs: [
        "Every life is made up of moments.", "Some are extraordinary.", "Most are wonderfully ordinary.",
        "A familiar laugh.\nA recorded voice.\nA family story.\nA photo tucked away for years.",
        "These moments help define who we are and how we remember the people we love.",
        "Never Say Goodbye exists to help preserve those moments and keep them connected across generations.",
      ] },
      { title: "What Makes Never Say Goodbye Different?", paragraphs: [
        "Social media is built around followers, attention, and algorithms.",
        "Never Say Goodbye is built around family, friendships, and meaningful connections.",
        "We call that Family Media™.",
        "A place where moments are preserved, stories remain connected, and future generations can experience the lives that helped shape their own.",
      ] },
      { title: "What We Provide", features: [
        { title: "❤️ Connected Lives™", description: "Meaningful connections between family members, close friends, mentors, and the people who matter most." },
        { title: "🌳 Legacy Tree™", description: "Build and preserve family relationships across generations, including Future Moment Makers™ and Family Placeholders." },
        { title: "✨ Future Moment Makers™", description: "Create moments today for people whose stories are still unfolding." },
        { title: "⏳ Cannot Open Until™", description: "Create a Moment for a recipient to open at a chosen future time. Access is currently limited to approved accounts." },
        { title: "🖼 Legacy Frame™", description: "Bring moments into the home through a dedicated display designed for family memories." },
      ] },
      { title: "What We Believe", paragraphs: [
        "The most valuable moments are rarely the ones the world sees.",
        "They are the moments shared between people who matter to one another.",
        "Every person should have control over how their story is preserved, remembered, and shared.",
      ] },
      { title: "Privacy & Ownership", paragraphs: [
        "Your memories belong to you.",
        "You control what is shared, who may view it, and how it is preserved.",
        "Never Say Goodbye is built around choice, ownership, and respect for personal stories.",
      ] },
      { title: "Looking Ahead", paragraphs: [
        "We will continue building thoughtfully.",
        "Every feature should strengthen connections, preserve memories, and help families remain connected across generations.",
        "Technology changes.", "Families endure.", "Moments matter.",
      ] },
      { title: "Closing Statement", paragraphs: ["Build it today.", "Leave it forever."] },
    ],
  },
  es: {
    heading: ["Creado para la familia.", "No para los seguidores."],
    introduction: [
      "La primera plataforma de medios familiares™",
      "Never Say Goodbye nació porque algunos momentos son demasiado importantes para desaparecer en una cronología.",
      "Creemos que las historias, las voces, las fotos y los recuerdos merecen un lugar permanente en la vida de las personas a quienes más importan.",
      "No seguidores.",
      "Familia.",
    ],
    sections: [
      { title: "Por qué existimos", paragraphs: [
        "Toda vida está hecha de momentos.", "Algunos son extraordinarios.", "La mayoría son maravillosamente ordinarios.",
        "Una risa familiar.\nUna voz grabada.\nUna historia de familia.\nUna foto guardada durante años.",
        "Estos momentos ayudan a definir quiénes somos y cómo recordamos a quienes amamos.",
        "Never Say Goodbye existe para ayudar a conservar esos momentos y mantenerlos unidos a través de las generaciones.",
      ] },
      { title: "¿Qué hace diferente a Never Say Goodbye?", paragraphs: [
        "Las redes sociales giran en torno a seguidores, atención y algoritmos.",
        "Never Say Goodbye gira en torno a la familia, las amistades y las conexiones significativas.",
        "Lo llamamos Family Media™.",
        "Un lugar donde se conservan los momentos, las historias permanecen conectadas y las futuras generaciones pueden conocer las vidas que ayudaron a dar forma a las suyas.",
      ] },
      { title: "Lo que ofrecemos", features: [
        { title: "❤️ Connected Lives™", description: "Conexiones significativas entre familiares, amistades cercanas, mentores y las personas más importantes." },
        { title: "🌳 Legacy Tree™", description: "Crea y conserva las relaciones familiares a través de las generaciones, incluidos Future Moment Makers™ y perfiles familiares provisionales." },
        { title: "✨ Future Moment Makers™", description: "Crea hoy momentos para personas cuyas historias aún se están desarrollando." },
        { title: "⏳ Cannot Open Until™", description: "Crea un momento para que un destinatario lo abra en una fecha futura elegida." },
        { title: "🖼 Legacy Frame™", description: "Lleva los momentos al hogar con una pantalla dedicada a los recuerdos familiares." },
      ] },
      { title: "En qué creemos", paragraphs: [
        "Los momentos más valiosos rara vez son los que ve el mundo.",
        "Son los momentos compartidos entre personas que se importan mutuamente.",
        "Cada persona debe poder decidir cómo se conserva, recuerda y comparte su historia.",
      ] },
      { title: "Privacidad y propiedad", paragraphs: [
        "Tus recuerdos te pertenecen.",
        "Tú decides qué se comparte, quién puede verlo y cómo se conserva.",
        "Never Say Goodbye se basa en la elección, la propiedad y el respeto por las historias personales.",
      ] },
      { title: "Mirando al futuro", paragraphs: [
        "Seguiremos construyendo con cuidado.",
        "Cada función debe fortalecer los vínculos, conservar los recuerdos y ayudar a las familias a permanecer conectadas a través de las generaciones.",
        "La tecnología cambia.", "Las familias perduran.", "Los momentos importan.",
      ] },
      { title: "Mensaje final", paragraphs: ["Constrúyelo hoy.", "Déjalo para siempre."] },
    ],
  },
};
