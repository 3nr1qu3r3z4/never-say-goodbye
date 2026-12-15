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
        { title: "❤️ Connected Lives™", description: "The people who shape our lives are worth holding close. Connected Lives helps you connect with family, close friends, mentors, and others who matter, honoring the relationships that make your story your own." },
        { title: "🌳 Legacy Tree™", description: "Every family has a story that stretches across generations. Legacy Tree helps you bring those connections together, preserve family relationships, and include Family Placeholders and Future Moment Makers™ as your family story grows." },
        { title: "✨ Future Moment Makers™", description: "Some of the stories we cherish most are still unfolding. Future Moment Makers lets you begin a collection of memories for someone special, gathering moments today that can become part of their story in the years ahead." },
        { title: "⏳ Cannot Open Until™", description: "Some Moments are meant for the future. Cannot Open Until allows members to create messages, videos, and memories intended for future delivery. Whether planned for a birthday, graduation, wedding, special milestone, or another meaningful occasion, these moments can remain protected until the intended time arrives." },
        { title: "📸 Moments For Us™", description: "Moments For Us creates a feed you will want to scroll through. Seeing family uploads helps keep you connected." },
        { title: "📅 Family Calendar™", description: "Important dates matter. Family Calendar helps families remember those important occasions. Birthdays, anniversaries, graduations, reunions, memorials, and other meaningful dates in one shared location. Notifications remind you of those important milestones and events." },
        { title: "🕊 Honored Lives™", description: "Loved ones deserve to be remembered forever. Honored Lives provides a dedicated place to celebrate, document, and preserve the stories of loved ones who have passed away. Families can share memories, milestones, photographs, and reflections in a respectful and lasting memorial space." },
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
      { title: "Our Mission", paragraphs: [
        "Our mission is simple:",
        "Help families stay connected, preserve meaningful memories, celebrate important lives, and create legacies that can be carried forward for generations.",
        "Because memories matter.",
        "Because families matter.",
        "And because some goodbyes never have to be the end.",
      ] },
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
        { title: "❤️ Connected Lives™", description: "Vale la pena mantener cerca a las personas que dan forma a nuestras vidas. Connected Lives te ayuda a conectar con familiares, amistades cercanas, mentores y otras personas importantes, honrando las relaciones que hacen única tu historia." },
        { title: "🌳 Legacy Tree™", description: "Cada familia tiene una historia que se extiende a través de las generaciones. Legacy Tree te ayuda a reunir esos vínculos, conservar las relaciones familiares e incluir perfiles familiares provisionales y Future Moment Makers™ mientras crece la historia de tu familia." },
        { title: "✨ Future Moment Makers™", description: "Algunas de las historias que más apreciamos aún se están desarrollando. Future Moment Makers te permite comenzar una colección de recuerdos para alguien especial, reuniendo hoy momentos que podrán formar parte de su historia en los años venideros." },
        { title: "⏳ Cannot Open Until™", description: "Algunos momentos están destinados al futuro. Cannot Open Until permite a los miembros crear mensajes, videos y recuerdos para entregarlos más adelante. Ya sea para un cumpleaños, una graduación, una boda, un acontecimiento especial u otra ocasión significativa, estos momentos pueden permanecer protegidos hasta que llegue el momento elegido." },
        { title: "📸 Moments For Us™", description: "Moments For Us crea un espacio que querrás recorrer. Ver lo que comparte tu familia te ayuda a mantenerte en contacto." },
        { title: "📅 Family Calendar™", description: "Las fechas importantes cuentan. Family Calendar ayuda a las familias a recordar esas ocasiones especiales. Cumpleaños, aniversarios, graduaciones, reuniones, homenajes y otras fechas significativas en un mismo lugar compartido. Las notificaciones te recuerdan esos acontecimientos y eventos importantes." },
        { title: "🕊 Honored Lives™", description: "Nuestros seres queridos merecen ser recordados para siempre. Honored Lives ofrece un lugar dedicado a celebrar, documentar y conservar las historias de quienes han fallecido. Las familias pueden compartir recuerdos, acontecimientos, fotografías y reflexiones en un espacio conmemorativo respetuoso y duradero." },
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
      { title: "Nuestra misión", paragraphs: [
        "Nuestra misión es sencilla:",
        "Ayudar a las familias a mantenerse conectadas, conservar recuerdos significativos, celebrar vidas importantes y crear legados que puedan transmitirse de generación en generación.",
        "Porque los recuerdos importan.",
        "Porque las familias importan.",
        "Y porque algunas despedidas nunca tienen que ser el final.",
      ] },
    ],
  },
};
