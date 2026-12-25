type LessonText = {
  title: string;
  purpose: string;
  requirements: string;
  steps: readonly string[];
  troubleshooting: string;
  link: string;
};

type Lesson = {
  href: string;
  en: LessonText;
  es: LessonText;
};

export const academyLessons = {
  gettingStarted: {
    href: "/dashboard",
    en: {
      title: "Getting started",
      purpose: "My Legacy is your starting place for your memories and connections.",
      requirements: "You need a signed-in account.",
      steps: ["Open My Legacy and explore the available links.", "Visit My Profile to add details, or choose Create a Moment to start a memory."],
      troubleshooting: "If you cannot find a feature, open Menu or visit Help.",
      link: "Open My Legacy",
    },
    es: {
      title: "Primeros pasos",
      purpose: "My Legacy es el punto de partida para tus recuerdos y conexiones.",
      requirements: "Necesitas iniciar sesión.",
      steps: ["Abre My Legacy y explora los enlaces disponibles.", "Visita Mi perfil para añadir detalles o elige Crear un momento para comenzar un recuerdo."],
      troubleshooting: "Si no encuentras una función, abre Menú o visita Ayuda.",
      link: "Abrir My Legacy",
    },
  },
  registration: {
    href: "/help#getting-started",
    en: {
      title: "Create an account",
      purpose: "Registration creates a Moment Maker account.",
      requirements: "You are currently signed in; sign out before creating another account.",
      steps: ["After signing out, choose Sign In, then Become A Moment Maker.", "Enter your name, username, email and matching password; choose your display and privacy settings, accept the agreements, and submit."],
      troubleshooting: "If registration fails, check the form message. Usernames need 3–40 letters, numbers or underscores; passwords need at least 8 characters.",
      link: "Open getting-started help",
    },
    es: {
      title: "Crear una cuenta",
      purpose: "El registro crea una cuenta de Moment Maker.",
      requirements: "Ya has iniciado sesión; ciérrala antes de crear otra cuenta.",
      steps: ["Después de cerrar sesión, elige Iniciar sesión y luego Conviértete en Moment Maker.", "Introduce tu nombre, usuario, correo y contraseña dos veces; elige cómo aparecerá tu perfil y su privacidad, acepta los acuerdos y envía el formulario."],
      troubleshooting: "Si falla el registro, revisa el mensaje del formulario. El usuario requiere de 3 a 40 letras, números o guiones bajos; la contraseña requiere al menos 8 caracteres.",
      link: "Abrir ayuda de primeros pasos",
    },
  },
  signIn: {
    href: "/forgot-password",
    en: {
      title: "Sign in",
      purpose: "Signing in opens your account.",
      requirements: "You are already signed in while using this assistant.",
      steps: ["When signed out, choose Sign In at the top of the page.", "Enter your email address or username and password, then submit."],
      troubleshooting: "If you forgot your password, use Forgot Password on the sign-in page.",
      link: "Open password recovery",
    },
    es: {
      title: "Iniciar sesión",
      purpose: "Iniciar sesión abre tu cuenta.",
      requirements: "Ya has iniciado sesión mientras usas este asistente.",
      steps: ["Cuando hayas cerrado sesión, elige Iniciar sesión en la parte superior.", "Introduce tu correo o nombre de usuario y contraseña; después envía el formulario."],
      troubleshooting: "Si olvidaste tu contraseña, usa Olvidé mi contraseña en la página de inicio de sesión.",
      link: "Abrir recuperación de contraseña",
    },
  },
  signOut: {
    href: "/help#getting-started",
    en: {
      title: "Sign out",
      purpose: "Signing out ends your current session.",
      requirements: "This control is available when you are signed in.",
      steps: ["Choose Sign Out in the navigation at the top of the page."],
      troubleshooting: "If you do not see it, return to My Legacy and look at the top navigation.",
      link: "Open getting-started help",
    },
    es: {
      title: "Cerrar sesión",
      purpose: "Cerrar sesión termina tu sesión actual.",
      requirements: "Este control aparece cuando has iniciado sesión.",
      steps: ["Elige Cerrar sesión en la navegación de la parte superior."],
      troubleshooting: "Si no lo ves, vuelve a My Legacy y mira la navegación superior.",
      link: "Abrir ayuda de primeros pasos",
    },
  },
  emailVerification: {
    href: "/contact-support",
    en: {
      title: "Email verification",
      purpose: "The current account-registration flow does not have a separate email-verification step.",
      requirements: "Email changes, when available, may have their own confirmation process.",
      steps: ["Enter the correct email address when registering.", "For an account-email change, check Email Preferences for the available controls."],
      troubleshooting: "If you need help with your email address, contact support.",
      link: "Contact support",
    },
    es: {
      title: "Verificación del correo",
      purpose: "El registro actual no tiene un paso separado para verificar el correo.",
      requirements: "Los cambios de correo, cuando están disponibles, pueden tener su propio proceso de confirmación.",
      steps: ["Introduce el correo correcto al registrarte.", "Para cambiar el correo de la cuenta, consulta los controles disponibles en Preferencias de correo."],
      troubleshooting: "Si necesitas ayuda con tu correo, contacta con soporte.",
      link: "Contactar con soporte",
    },
  },
  password: {
    href: "/forgot-password",
    en: {
      title: "Recover your password",
      purpose: "Password recovery sends instructions to your account email when available.",
      requirements: "You need access to the email address on your account.",
      steps: ["Open Forgot Password and enter your account email.", "If an email arrives, follow its link to choose and confirm a new password."],
      troubleshooting: "Check spam and the address entered. Reset links expire after 30 minutes; request another if needed. If the form reports an error, contact support.",
      link: "Open password recovery",
    },
    es: {
      title: "Recuperar tu contraseña",
      purpose: "La recuperación envía instrucciones al correo de tu cuenta cuando está disponible.",
      requirements: "Necesitas acceso al correo de tu cuenta.",
      steps: ["Abre Olvidé mi contraseña e introduce el correo de tu cuenta.", "Si recibes un correo, sigue su enlace para elegir y confirmar una contraseña nueva."],
      troubleshooting: "Revisa correo no deseado y la dirección escrita. El enlace vence a los 30 minutos; solicita otro si hace falta. Si el formulario muestra un error, contacta con soporte.",
      link: "Abrir recuperación de contraseña",
    },
  },
  dashboard: {
    href: "/dashboard",
    en: {
      title: "My Legacy dashboard",
      purpose: "My Legacy brings your member links and memories together.",
      requirements: "You need to be signed in.",
      steps: ["Open Menu and choose My Legacy.", "Choose a link on the dashboard to visit a feature."],
      troubleshooting: "If a link is unavailable, check Menu or visit Help.",
      link: "Open My Legacy",
    },
    es: {
      title: "Panel My Legacy",
      purpose: "My Legacy reúne tus enlaces de miembro y recuerdos.",
      requirements: "Necesitas iniciar sesión.",
      steps: ["Abre Menú y elige My Legacy.", "Elige un enlace del panel para visitar una función."],
      troubleshooting: "Si un enlace no está disponible, revisa Menú o visita Ayuda.",
      link: "Abrir My Legacy",
    },
  },
  profile: {
    href: "/my-profile",
    en: {
      title: "Your profile",
      purpose: "Your profile lets you introduce yourself and manage your presentation.",
      requirements: "You need to be signed in.",
      steps: ["Open Menu and choose My Profile.", "Edit the fields you want, then choose Save Profile. A profile photo is saved separately."],
      troubleshooting: "If saving fails, check the message and required fields, then try again.",
      link: "Open My Profile",
    },
    es: {
      title: "Tu perfil",
      purpose: "Tu perfil te permite presentarte y administrar cómo apareces.",
      requirements: "Necesitas iniciar sesión.",
      steps: ["Abre Menú y elige Mi perfil.", "Edita los campos que quieras y elige Guardar perfil. La foto de perfil se guarda por separado."],
      troubleshooting: "Si no se guarda, revisa el mensaje y los campos requeridos; inténtalo de nuevo.",
      link: "Abrir Mi perfil",
    },
  },
  profileSetup: {
    href: "/my-profile/setup",
    en: {
      title: "Set up your profile",
      purpose: "Profile Setup lets you review your display name and discoverability.",
      requirements: "You need to be signed in. Your privacy choices remain yours.",
      steps: ["Open My Profile and choose Edit Profile Setup.", "Review your name, discoverability and any optional details, then choose Save Profile Setup."],
      troubleshooting: "If saving fails, check the message and required fields, then try again.",
      link: "Open Profile Setup",
    },
    es: {
      title: "Configurar tu perfil",
      purpose: "La configuración del perfil te permite revisar tu nombre visible y cómo pueden encontrarte.",
      requirements: "Necesitas iniciar sesión. Tus decisiones de privacidad siguen siendo tuyas.",
      steps: ["Abre Mi perfil y elige Editar configuración del perfil.", "Revisa tu nombre, cómo pueden encontrarte y los datos opcionales; después elige Guardar configuración del perfil."],
      troubleshooting: "Si no se guarda, revisa el mensaje y los campos requeridos; inténtalo de nuevo.",
      link: "Abrir configuración del perfil",
    },
  },
  name: {
    href: "/my-profile",
    en: {
      title: "Change your display name",
      purpose: "Your display name is the name shown on your profile.",
      requirements: "You need to be signed in.",
      steps: ["Open My Profile and find Display Name.", "Enter the name you want shown and choose Save Profile."],
      troubleshooting: "The display name must contain 1–120 characters. Check the form message if it does not save.",
      link: "Open My Profile",
    },
    es: {
      title: "Cambiar tu nombre visible",
      purpose: "Tu nombre visible es el nombre que aparece en tu perfil.",
      requirements: "Necesitas iniciar sesión.",
      steps: ["Abre Mi perfil y busca Nombre visible.", "Escribe el nombre que quieres mostrar y elige Guardar perfil."],
      troubleshooting: "El nombre visible debe tener de 1 a 120 caracteres. Si no se guarda, revisa el mensaje del formulario.",
      link: "Abrir Mi perfil",
    },
  },
  language: {
    href: "/my-profile",
    en: {
      title: "Change language",
      purpose: "You can use NSG in English or Spanish.",
      requirements: "The language choices appear in the top navigation.",
      steps: ["Choose English or Español at the top of the page.", "You can also select your language in My Profile and save the setting."],
      troubleshooting: "If a save error appears, try again.",
      link: "Open My Profile",
    },
    es: {
      title: "Cambiar el idioma",
      purpose: "Puedes usar NSG en inglés o español.",
      requirements: "Las opciones de idioma aparecen en la navegación superior.",
      steps: ["Elige English o Español en la parte superior de la página.", "También puedes seleccionar el idioma en Mi perfil y guardar la configuración."],
      troubleshooting: "Si aparece un error al guardar, inténtalo de nuevo.",
      link: "Abrir Mi perfil",
    },
  },
  navigation: {
    href: "/dashboard",
    en: {
      title: "Find your way around",
      purpose: "Menu brings together links to your available features.",
      requirements: "Member links require a signed-in account; some features depend on access.",
      steps: ["Open Menu in the top navigation.", "Choose My Legacy, Create a Moment, My Profile, Help or another available destination."],
      troubleshooting: "If an option is missing, it may not be enabled for your account. Visit Help for more guidance.",
      link: "Open My Legacy",
    },
    es: {
      title: "Cómo navegar",
      purpose: "Menú reúne enlaces a las funciones disponibles.",
      requirements: "Los enlaces de miembro requieren iniciar sesión; algunas funciones dependen del acceso.",
      steps: ["Abre Menú en la navegación superior.", "Elige My Legacy, Crear un momento, Mi perfil, Ayuda u otro destino disponible."],
      troubleshooting: "Si falta una opción, puede que no esté habilitada para tu cuenta. Visita Ayuda para obtener orientación.",
      link: "Abrir My Legacy",
    },
  },
  moments: {
    href: "/dashboard",
    en: {
      title: "Find your Moments",
      purpose: "My Legacy provides links to your Moments and drafts.",
      requirements: "You need to be signed in.",
      steps: ["Open My Legacy and choose the kind of Moment you want to view.", "Choose Personal Moments for those available to you, or Drafts for unfinished work."],
      troubleshooting: "If a Moment is missing, check Drafts and the relevant Moment list.",
      link: "Open My Legacy",
    },
    es: {
      title: "Encontrar tus momentos",
      purpose: "My Legacy ofrece enlaces a tus momentos y borradores.",
      requirements: "Necesitas iniciar sesión.",
      steps: ["Abre My Legacy y elige el tipo de momento que quieres ver.", "Elige Momentos personales para ver los disponibles para ti o Borradores para el trabajo sin terminar."],
      troubleshooting: "Si falta un momento, revisa Borradores y la lista correspondiente.",
      link: "Abrir My Legacy",
    },
  },
  personal: {
    href: "/create-moment/personal",
    en: {
      title: "Create a Personal Moment",
      purpose: "A Personal Moment lets you prepare a personal message or memory.",
      requirements: "You need to be signed in. Sending and media depend on account access.",
      steps: ["Open Create a Moment and choose Personal Moment.", "If a recipient selector appears, choose a recipient. Add your title and story, then save a draft or send if available."],
      troubleshooting: "If sending is unavailable, you can still save a draft and return to it from Drafts.",
      link: "Open Personal Moment editor",
    },
    es: {
      title: "Crear un momento personal",
      purpose: "Un momento personal te permite preparar un mensaje o recuerdo personal.",
      requirements: "Necesitas iniciar sesión. El envío y los archivos dependen del acceso de la cuenta.",
      steps: ["Abre Crear un momento y elige Momento personal.", "Si aparece el selector de destinatario, elige uno. Añade título e historia y guarda un borrador o envía si está disponible."],
      troubleshooting: "Si no puedes enviar, aún puedes guardar un borrador y volver a él desde Borradores.",
      link: "Abrir editor de Momento personal",
    },
  },
  settings: {
    href: "/my-profile",
    en: {
      title: "Account settings",
      purpose: "My Profile links to profile, language, membership and email settings.",
      requirements: "You need to be signed in; some controls depend on availability.",
      steps: ["Open My Profile.", "Choose the setting you want, make your changes, and use its save button."],
      troubleshooting: "If a control is unavailable or a save fails, check its message or contact support.",
      link: "Open My Profile",
    },
    es: {
      title: "Configuración de la cuenta",
      purpose: "Mi perfil enlaza a la configuración del perfil, idioma, membresía y correo.",
      requirements: "Necesitas iniciar sesión; algunos controles dependen de su disponibilidad.",
      steps: ["Abre Mi perfil.", "Elige la configuración que quieras, haz los cambios y usa su botón para guardar."],
      troubleshooting: "Si un control no está disponible o no se guarda, revisa su mensaje o contacta con soporte.",
      link: "Abrir Mi perfil",
    },
  },
  membership: {
    href: "/my-profile/membership",
    en: {
      title: "Membership and usage",
      purpose: "The membership page shows your current plan and usage.",
      requirements: "You need to be signed in.",
      steps: ["Open Menu and choose Membership, or open it from My Profile.", "Look for Current Plan and Usage Summary."],
      troubleshooting: "If the information does not look right, contact support.",
      link: "Open Membership & Usage",
    },
    es: {
      title: "Membresía y uso",
      purpose: "La página de membresía muestra tu plan actual y uso.",
      requirements: "Necesitas iniciar sesión.",
      steps: ["Abre Menú y elige Membresía, o ábrela desde Mi perfil.", "Busca Plan actual y Resumen de uso."],
      troubleshooting: "Si la información no parece correcta, contacta con soporte.",
      link: "Abrir Membresía y uso",
    },
  },
  forever: {
    href: "/my-profile/membership",
    en: {
      title: "Legacy Forever",
      purpose: "Legacy Forever is an NSG membership with full access and no enforced plan-based limits.",
      requirements: "Feature availability and access permissions still apply.",
      steps: ["Open Membership & Usage to see your current plan and usage."],
      troubleshooting: "If your membership information does not look right, contact support.",
      link: "Open Membership & Usage",
    },
    es: {
      title: "Legacy Forever",
      purpose: "Legacy Forever es una membresía de NSG con acceso completo y sin límites aplicados basados en el plan.",
      requirements: "Siguen aplicándose la disponibilidad y los permisos de acceso de las funciones.",
      steps: ["Abre Membresía y uso para ver tu plan actual y uso."],
      troubleshooting: "Si la información de tu membresía no parece correcta, contacta con soporte.",
      link: "Abrir Membresía y uso",
    },
  },
} satisfies Record<string, Lesson>;

export type AcademyLessonId = keyof typeof academyLessons;

export function findAcademyLesson(question: string, pathname: string): AcademyLessonId | null {
  const text = question.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const mentionsPassword = /\b(password|passcode|contrasena|clave)\b/.test(text);
  if (mentionsPassword && /\b(forgot|forget|reset|recover\w*|change|olvid\w*|restablec\w*|recuper\w*|cambi\w*)\b/.test(text)) return "password";
  if (/\b(verif\w*|confirm\w*)\b/.test(text) && /\b(email|e-mail|correo)\b/.test(text)) return "emailVerification";
  if (/\b(log\s*out|sign\s*out|logout|cerrar sesion|cierro sesion|salir de (mi |la )?cuenta)\b/.test(text)) return "signOut";
  if (/\b(log\s*in|sign\s*in|login|iniciar sesion|inicio sesion|entrar a (mi |la )?cuenta)\b/.test(text)) return "signIn";
  if (mentionsPassword) return "password";
  if (/\b(sign\s*up|register\w*|registration|registr\w*|registro|crear (una |mi )?cuenta|create (an? |my )?account)\b/.test(text)) return "registration";
  if (/\blegacy forever\b/.test(text)) return "forever";
  if (/\b(membership|member\s*ship|subscription|plan actual|membresia|suscripcion)\b/.test(text)) return "membership";
  if (/\b(language|idioma|espanol|spanish|ingles|english)\b/.test(text)) return "language";
  if (/\b(display name|my name|nombre visible|mi nombre|nombre de perfil)\b/.test(text)) return "name";
  if (/\b(personal moments?|momentos? personal(?:es)?)\b/.test(text)) return "personal";
  if (/\b(my moments|mis momentos|where are my memories|donde (estan|encuentro) mis recuerdos)\b/.test(text)) return "moments";
  if (/\b(profile setup|set up (my |a )?profile|setup (my |a )?profile|configurar (mi |el )?perfil|configuracion (de |del )?perfil)\b/.test(text)) return "profileSetup";
  if (/\b(account settings|email preferences|settings|configuracion|ajustes|preferencias de correo)\b/.test(text)) return "settings";
  if (/\b(my profile|profile|mi perfil|perfil)\b/.test(text)) return "profile";
  if (/\b(dashboard|my legacy|mi panel|panel principal)\b/.test(text)) return "dashboard";
  if (/\b(navigat\w*|menu|naveg\w*|funciones disponibles|encontrar funciones)\b/.test(text) ||
      /\b(what|which|where|find|available|que|cuales|donde|encontrar|disponibles)\b.*\b(features|funciones)\b/.test(text) ||
      /\b(features|funciones)\b.*\b(available|offered|disponibles)\b/.test(text)) return "navigation";
  if (/\b(get(ting)? started|where (do|should) i start|begin|primeros pasos|por donde (empiezo|comienzo)|como (empiezo|comienzo))\b/.test(text)) return "gettingStarted";

  if (/^(how (do i|can i) (do this|save|start)|what can i do here|help( me)?( here)?|como (hago esto|guardo|empiezo aqui)|que puedo hacer aqui|ayuda( aqui)?)\s*[?.!]*$/.test(text.trim().replace(/^[¿¡]+/, ""))) {
    if (pathname.startsWith("/my-profile/membership")) return "membership";
    if (pathname.startsWith("/my-profile/setup")) return "profileSetup";
    if (pathname.startsWith("/my-profile")) return "profile";
    if (pathname.startsWith("/create-moment/personal")) return "personal";
    if (pathname.startsWith("/personal-moments")) return "moments";
    if (pathname === "/dashboard") return "dashboard";
  }
  return null;
}
