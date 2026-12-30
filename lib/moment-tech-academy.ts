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
  photo: {
    href: "/create-moment",
    en: {
      title: "Add a photo",
      purpose: "A photo can accompany your Moment.",
      requirements: "Sign in; Personal Moment media depends on account access.",
      steps: ["Open Create a Moment and choose a Moment type.", "In Bring This Moment To Life, select Photo. Choose Add a photo and select an image; wait until it is ready.", "Save Draft or, when ready, review and publish or send if available."],
      troubleshooting: "If an older draft only shows a file name, choose the photo again.",
      link: "Open Create a Moment",
    },
    es: {
      title: "Añadir una foto",
      purpose: "Una foto puede acompañar tu momento.",
      requirements: "Inicia sesión; los archivos de Momentos personales dependen del acceso de la cuenta.",
      steps: ["Abre Crear un momento y elige un tipo de momento.", "En Dale vida a este momento, selecciona Foto. Elige Añadir una foto y selecciona una imagen; espera a que esté lista.", "Guarda el borrador o, cuando estés listo, revisa y publica o envía si está disponible."],
      troubleshooting: "Si un borrador antiguo solo muestra el nombre del archivo, vuelve a elegir la foto.",
      link: "Abrir Crear un momento",
    },
  },
  video: {
    href: "/create-moment",
    en: {
      title: "Upload a video",
      purpose: "You can add a video to a Shared Moment.",
      requirements: "Sign in; availability, plan limits and Personal Moment media access apply.",
      steps: ["Open Create a Moment and choose a Moment type; video is available for Shared Moments and other types when enabled for your account.", "In Bring This Moment To Life, select Video and choose Add a video.", "Choose an MP4, MOV or M4V file up to 100 MiB. Uploading begins when you select it; wait until it finishes.", "Save Draft or review and publish or send when available and ready."],
      troubleshooting: "If upload fails, check the file, size and displayed message. Record on your device first; the editor has no recorder.",
      link: "Open Create a Moment",
    },
    es: {
      title: "Subir un video",
      purpose: "Puedes añadir un video a un Momento compartido.",
      requirements: "Inicia sesión; se aplican la disponibilidad, los límites del plan y el acceso a archivos de Momentos personales.",
      steps: ["Abre Crear un momento y elige un tipo de momento; el video está disponible para Momentos compartidos y otros tipos cuando tu cuenta tiene acceso.", "En Dale vida a este momento, selecciona Video y elige Añadir un video.", "Elige un archivo MP4, MOV o M4V de hasta 100 MiB. La carga comienza al seleccionarlo; espera a que termine.", "Guarda un borrador o revisa y publica o envía cuando esté disponible y estés listo."],
      troubleshooting: "Si falla la carga, revisa el archivo, su tamaño y el mensaje. Graba primero en tu dispositivo; el editor no tiene grabadora.",
      link: "Abrir Crear un momento",
    },
  },
  audio: {
    href: "/create-moment",
    en: {
      title: "Add an audio recording",
      purpose: "A Shared Moment can include an audio file.",
      requirements: "Sign in; availability, plan limits and Personal Moment media access apply.",
      steps: ["Record audio on your device first. Open Create a Moment and choose an eligible Moment type.", "In Bring This Moment To Life, select Audio and choose Add audio.", "Choose an MP3, M4A or WAV file up to 100 MiB. Uploading begins when selected; wait until it finishes.", "Save Draft or review and publish or send when available and ready."],
      troubleshooting: "The editor uploads a file; it does not record audio. Check the file, size and any error message.",
      link: "Open Create a Moment",
    },
    es: {
      title: "Añadir una grabación de audio",
      purpose: "Un Momento compartido puede incluir un archivo de audio.",
      requirements: "Inicia sesión; se aplican la disponibilidad, los límites del plan y el acceso a archivos de Momentos personales.",
      steps: ["Graba el audio primero en tu dispositivo. Abre Crear un momento y elige un tipo de momento elegible.", "En Dale vida a este momento, selecciona Audio y elige Añadir audio.", "Elige un archivo MP3, M4A o WAV de hasta 100 MiB. La carga comienza al elegirlo; espera a que termine.", "Guarda un borrador o revisa y publica o envía cuando esté disponible y estés listo."],
      troubleshooting: "El editor carga archivos; no graba audio. Revisa el archivo, su tamaño y cualquier mensaje de error.",
      link: "Abrir Crear un momento",
    },
  },
  story: {
    href: "/create-moment",
    en: {
      title: "Write your story",
      purpose: "Add a title, story, and optional written message to a Moment.",
      requirements: "Sign in. Choose a Personal Moment recipient first if the editor asks.",
      steps: ["In Your Story, enter a Moment Title and write in Tell the story.", "For an additional message, select Written Message under Bring This Moment To Life and write in the box."],
      troubleshooting: "The editor uses the story and written-message fields; it does not offer a separate media-caption field.",
      link: "Open Create a Moment",
    },
    es: {
      title: "Escribir tu historia",
      purpose: "Añade un título, una historia y un mensaje escrito opcional a un momento.",
      requirements: "Inicia sesión. Si el editor lo pide, elige primero el destinatario del Momento personal.",
      steps: ["En Tu historia, introduce el Título del momento y escribe en Cuenta la historia.", "Para agregar otro mensaje, selecciona Mensaje escrito en Dale vida a este momento y escribe en el cuadro."],
      troubleshooting: "El editor usa los campos de historia y mensaje escrito; no ofrece un campo separado de subtítulos para archivos.",
      link: "Abrir Crear un momento",
    },
  },
  drafts: {
    href: "/drafts",
    en: {
      title: "Save and find a draft",
      purpose: "A draft lets you continue working later.",
      requirements: "Sign in; available media varies by Moment type and account.",
      steps: ["In the Moment editor, choose Save Draft and check the confirmation.", "Open Drafts from My Legacy and choose Continue Draft on the draft."],
      troubleshooting: "If older media shows only its file name, select the file again as instructed in the editor.",
      link: "Open Drafts",
    },
    es: {
      title: "Guardar y encontrar un borrador",
      purpose: "Un borrador te permite continuar más tarde.",
      requirements: "Inicia sesión; los archivos disponibles dependen del tipo de momento y de la cuenta.",
      steps: ["En el editor del momento, elige Guardar borrador y revisa la confirmación.", "Abre Borradores desde My Legacy y elige Continuar borrador."],
      troubleshooting: "Si un archivo antiguo muestra solo su nombre, vuelve a seleccionarlo como indica el editor.",
      link: "Abrir Borradores",
    },
  },
  editMoment: {
    href: "/moments",
    en: {
      title: "Edit a Shared Moment",
      purpose: "The author can edit a published Shared Moment's title, story and tags.",
      requirements: "Sign in as the author. The published Personal Moment page has no edit control.",
      steps: ["Open Shared Moments and find your Moment.", "Open its three-dot menu and choose Edit Moment, or open the Moment and choose Edit Moment.", "Change the title, story or tags and save."],
      troubleshooting: "To change an unfinished Moment, open it from Drafts. Published media and audience are not edited on this screen.",
      link: "Open Shared Moments",
    },
    es: {
      title: "Editar un Momento compartido",
      purpose: "Su autor puede editar el título, la historia y las etiquetas de un Momento compartido publicado.",
      requirements: "Inicia sesión como autor. La página de un Momento personal publicado no tiene control de edición.",
      steps: ["Abre Momentos compartidos y busca tu momento.", "Abre su menú de tres puntos y elige Editar momento, o abre el momento y elige Editar momento.", "Cambia el título, la historia o las etiquetas y guarda."],
      troubleshooting: "Para cambiar un momento sin terminar, ábrelo desde Borradores. Esta pantalla no edita los archivos ni el público de un momento publicado.",
      link: "Abrir Momentos compartidos",
    },
  },
  editPersonalMoment: {
    href: "/drafts",
    en: {
      title: "Edit a Personal Moment",
      purpose: "You can continue editing an unfinished Personal Moment from Drafts.",
      requirements: "Sign in. The published Personal Moment page has no edit control.",
      steps: ["Open Drafts and choose Continue Draft on your Personal Moment.", "Make your changes and save the draft, or send when available and ready."],
      troubleshooting: "If it has already been sent, its detail page does not offer an edit button.",
      link: "Open Drafts",
    },
    es: {
      title: "Editar un Momento personal",
      purpose: "Puedes continuar editando un Momento personal sin terminar desde Borradores.",
      requirements: "Inicia sesión. La página de un Momento personal publicado no tiene control de edición.",
      steps: ["Abre Borradores y elige Continuar borrador en tu Momento personal.", "Haz los cambios y guarda el borrador, o envíalo cuando esté disponible y estés listo."],
      troubleshooting: "Si ya se envió, su página de detalles no ofrece un botón para editarlo.",
      link: "Abrir Borradores",
    },
  },
  deleteMoment: {
    href: "/moments",
    en: {
      title: "Delete a Shared Moment",
      purpose: "An author can permanently delete their Shared Moment.",
      requirements: "Sign in as its author. Deletion is permanent.",
      steps: ["Open Shared Moments and find your own Moment.", "Open its three-dot menu and choose Delete Moment.", "Read the confirmation and choose Delete only if you want to proceed."],
      troubleshooting: "The delete control is not offered for another person's Moment. Other owned Moments may have controls under Membership & Usage content management.",
      link: "Open Shared Moments",
    },
    es: {
      title: "Eliminar un Momento compartido",
      purpose: "El autor puede eliminar permanentemente su Momento compartido.",
      requirements: "Inicia sesión como autor. La eliminación es permanente.",
      steps: ["Abre Momentos compartidos y busca tu propio momento.", "Abre su menú de tres puntos y elige Eliminar momento.", "Lee la confirmación y elige Eliminar solo si deseas continuar."],
      troubleshooting: "No se ofrece eliminar el momento de otra persona. Otros momentos propios pueden tener controles en la gestión de contenido de Membresía y uso.",
      link: "Abrir Momentos compartidos",
    },
  },
  deleteOwnMoment: {
    href: "/my-profile/membership/content",
    en: {
      title: "Delete your Moment",
      purpose: "Manage Content lists Moments you own and offers a delete control.",
      requirements: "Sign in as the owner. Deletion is permanent.",
      steps: ["Open Manage Content and find your Moment.", "Choose Delete and read the confirmation carefully.", "Choose Delete Permanently only if you want to proceed."],
      troubleshooting: "If the Moment is not listed or deletion fails, check the message or contact support.",
      link: "Open Manage Content",
    },
    es: {
      title: "Eliminar tu momento",
      purpose: "Administrar contenido muestra los momentos que posees y ofrece un control para eliminarlos.",
      requirements: "Inicia sesión como propietario. La eliminación es permanente.",
      steps: ["Abre Administrar contenido y busca tu momento.", "Elige Eliminar y lee la confirmación con cuidado.", "Elige Eliminar permanentemente solo si deseas continuar."],
      troubleshooting: "Si el momento no aparece o no se elimina, revisa el mensaje o contacta con soporte.",
      link: "Abrir Administrar contenido",
    },
  },
  audience: {
    href: "/create-moment/shared",
    en: {
      title: "Choose who can see a Shared Moment",
      purpose: "Choose an audience before publishing your Shared Moment.",
      requirements: "Sign in. Some accounts can publish Shared Moments only to Family Only. Family access depends on shared Family Tree membership.",
      steps: ["In the Shared Moment editor, find the audience choices.", "Choose Family Only for eligible family. Other displayed choices may be restricted for your account.", "Review your choice, then publish when ready. Legacy Controls and other access rules still apply."],
      troubleshooting: "The published Shared Moment edit screen does not change its audience. Check the audience before publishing.",
      link: "Open Shared Moment editor",
    },
    es: {
      title: "Elegir quién ve un Momento compartido",
      purpose: "Elige el público antes de publicar tu Momento compartido.",
      requirements: "Inicia sesión. Algunas cuentas solo pueden publicar Momentos compartidos para Solo familia. El acceso familiar depende de compartir un árbol familiar.",
      steps: ["En el editor de Momento compartido, busca las opciones de público.", "Elige Solo familia para familiares con acceso. Las demás opciones visibles pueden estar restringidas para tu cuenta.", "Revisa tu elección y publica cuando estés listo. Siguen aplicándose los Controles de legado y otras reglas de acceso."],
      troubleshooting: "La pantalla de edición de un Momento compartido publicado no cambia su público. Revísalo antes de publicar.",
      link: "Abrir editor de Momento compartido",
    },
  },
  connectedSharing: {
    href: "/create-moment/personal",
    en: {
      title: "Send to a Connected Life",
      purpose: "An available Personal Moment can be directed to an eligible connection or family member.",
      requirements: "Sign in. Personal Moment sending must be enabled, and the recipient must appear in the selector.",
      steps: ["Open a Personal Moment and select the person under Who is this Moment for?", "Add your title and story, then review and choose Send Moment when ready."],
      troubleshooting: "If sending is unavailable, save a draft. Shared Moment audience options may also be restricted to Family Only.",
      link: "Open Personal Moment editor",
    },
    es: {
      title: "Enviar a una Connected Life",
      purpose: "Un Momento personal disponible puede dirigirse a una conexión o familiar elegible.",
      requirements: "Inicia sesión. El envío de Momentos personales debe estar habilitado y la persona debe aparecer en el selector.",
      steps: ["Abre un Momento personal y selecciona a la persona en ¿Para quién es este momento?", "Añade el título y la historia, revisa y elige Enviar momento cuando estés listo."],
      troubleshooting: "Si el envío no está disponible, guarda un borrador. El público de los Momentos compartidos también puede estar restringido a Solo familia.",
      link: "Abrir editor de Momento personal",
    },
  },
  sharedMoments: {
    href: "/moments",
    en: {
      title: "Shared Moments",
      purpose: "Shared Moments shows your own Shared Moments and those available from your connections or family.",
      requirements: "Sign in. Audience and access rules apply.",
      steps: ["Open Shared Moments from My Legacy.", "Choose a Moment to read it, or use its three-dot menu for available actions."],
      troubleshooting: "If a Moment is missing, its audience or a contributor mute may affect what you see.",
      link: "Open Shared Moments",
    },
    es: {
      title: "Momentos compartidos",
      purpose: "Momentos compartidos muestra tus momentos compartidos y los disponibles de tus conexiones o familia.",
      requirements: "Inicia sesión. Se aplican las reglas de público y acceso.",
      steps: ["Abre Momentos compartidos desde My Legacy.", "Elige un momento para leerlo o usa su menú de tres puntos para ver las acciones disponibles."],
      troubleshooting: "Si falta un momento, el público o haber silenciado al colaborador pueden afectar lo que ves.",
      link: "Abrir Momentos compartidos",
    },
  },
  createSharedMoment: {
    href: "/create-moment/shared",
    en: {
      title: "Create a Shared Moment",
      purpose: "A Shared Moment lets you share a story with an allowed audience.",
      requirements: "Sign in. Some accounts can publish Shared Moments only to Family Only.",
      steps: ["Open Create a Moment and choose Shared Moment.", "Add a title, your story and any available media.", "Choose an allowed audience, review and choose Publish Moment when ready, or Save Draft to return later."],
      troubleshooting: "If publishing is rejected, check the message and audience choice.",
      link: "Open Shared Moment editor",
    },
    es: {
      title: "Crear un Momento compartido",
      purpose: "Un Momento compartido te permite compartir una historia con un público permitido.",
      requirements: "Inicia sesión. Algunas cuentas solo pueden publicar Momentos compartidos para Solo familia.",
      steps: ["Abre Crear un momento y elige Momento compartido.", "Añade un título, tu historia y los archivos disponibles.", "Elige un público permitido, revisa y selecciona Publicar momento cuando estés listo, o Guardar borrador para volver después."],
      troubleshooting: "Si se rechaza la publicación, revisa el mensaje y el público elegido.",
      link: "Abrir editor de Momento compartido",
    },
  },
  momentsForUs: {
    href: "/moments-for-us",
    en: {
      title: "Moments for Us",
      purpose: "Moments for Us brings together eligible shared memories and Honored Lives contributions.",
      requirements: "Sign in; this page and each memory depend on availability and access.",
      steps: ["Open Moments for Us from navigation when it is available.", "Use Sort By to arrange the memories, or open one to read it."],
      troubleshooting: "If the page or a memory is unavailable, check your access; muted contributors are hidden.",
      link: "Open Moments for Us",
    },
    es: {
      title: "Moments for Us",
      purpose: "Moments for Us reúne recuerdos compartidos y aportaciones de Honored Lives que puedes ver.",
      requirements: "Inicia sesión; la página y cada recuerdo dependen de la disponibilidad y el acceso.",
      steps: ["Abre Moments for Us desde la navegación cuando esté disponible.", "Usa Ordenar por para organizar los recuerdos o abre uno para leerlo."],
      troubleshooting: "Si la página o un recuerdo no está disponible, revisa tu acceso; los colaboradores silenciados se ocultan.",
      link: "Abrir Moments for Us",
    },
  },
  muteContributor: {
    href: "/moments",
    en: {
      title: "Mute a contributor",
      purpose: "Muting hides that person's content in Shared Moments and Moments for Us without changing your relationship.",
      requirements: "Sign in. Mute is offered on eligible contributions by another known contributor, not your own.",
      steps: ["Open the three-dot menu on an eligible contribution in Shared Moments or Moments for Us.", "Under Mute content from this person, choose 1 day, 1 week, 1 month or Indefinitely."],
      troubleshooting: "If the option is missing, the contribution may not have an eligible known contributor.",
      link: "Open Shared Moments",
    },
    es: {
      title: "Silenciar a un colaborador",
      purpose: "Silenciar oculta su contenido en Momentos compartidos y Moments for Us sin cambiar tu relación.",
      requirements: "Inicia sesión. La opción aparece en aportaciones elegibles de otra persona conocida, no en las tuyas.",
      steps: ["Abre el menú de tres puntos de una aportación elegible en Momentos compartidos o Moments for Us.", "En Silenciar contenido de esta persona, elige 1 día, 1 semana, 1 mes o Indefinidamente."],
      troubleshooting: "Si no aparece la opción, la aportación puede no tener un colaborador conocido elegible.",
      link: "Abrir Momentos compartidos",
    },
  },
  unmuteContributor: {
    href: "/moments",
    en: {
      title: "Show a contributor again",
      purpose: "Unmuting restores their eligible content in Shared Moments and Moments for Us.",
      requirements: "Sign in. The Muted people list appears when you have muted someone.",
      steps: ["Open Shared Moments or Moments for Us and choose Muted people.", "Find the person and choose Show content again."],
      troubleshooting: "If the list is absent, there may be no active mutes. Other audience and access restrictions still apply.",
      link: "Open Shared Moments",
    },
    es: {
      title: "Volver a mostrar a un colaborador",
      purpose: "Dejar de silenciar restaura su contenido permitido en Momentos compartidos y Moments for Us.",
      requirements: "Inicia sesión. La lista Personas silenciadas aparece cuando has silenciado a alguien.",
      steps: ["Abre Momentos compartidos o Moments for Us y elige Personas silenciadas.", "Busca a la persona y elige Volver a mostrar contenido."],
      troubleshooting: "Si no aparece la lista, puede que no haya silencios activos. Siguen aplicándose otras restricciones de público y acceso.",
      link: "Abrir Momentos compartidos",
    },
  },
  legacyContent: {
    href: "/dashboard",
    en: {
      title: "Preserve your legacy",
      purpose: "My Legacy brings your memories, connections and preservation tools together.",
      requirements: "Sign in. Each feature has its own access rules.",
      steps: ["Open My Legacy from Menu. Use Create a Moment to make a memory, or Drafts to continue one.", "Use the dashboard links to visit Legacy Tree, Honored Lives or Membership & Usage. Open Manage Content from Membership & Usage to manage owned Moments.", "Choose an audience or recipient in the relevant feature. Access depends on that choice and the applicable permissions."],
      troubleshooting: "If something is missing, check its feature, drafts and access settings.",
      link: "Open My Legacy",
    },
    es: {
      title: "Conservar tu legado",
      purpose: "My Legacy reúne tus recuerdos, conexiones y herramientas de conservación.",
      requirements: "Inicia sesión. Cada función tiene sus propias reglas de acceso.",
      steps: ["Abre My Legacy desde Menú. Usa Crear un momento para crear un recuerdo o Borradores para continuar uno.", "Usa los enlaces del panel para visitar Legacy Tree, Honored Lives o Membresía y uso. Desde allí abre Administrar contenido para gestionar tus momentos.", "Elige el público o destinatario en la función correspondiente. El acceso depende de esa elección y de los permisos aplicables."],
      troubleshooting: "Si falta algo, revisa su función, los borradores y los ajustes de acceso.",
      link: "Abrir My Legacy",
    },
  },
  legacyTree: {
    href: "/legacy-tree",
    en: {
      title: "Explore your Legacy Tree",
      purpose: "Legacy Tree shows family members and their relationships across generations.",
      requirements: "Sign in to see trees you belong to.",
      steps: ["Open Legacy Tree from My Legacy. If you have no tree, choose Create My Legacy Tree.", "If you belong to multiple trees, choose one from the tree links. Scroll across Family generations to see the people.", "Use Add Family Member to add someone. A Family Placeholder represents someone without an account; it does not notify them or create a Connected Lives connection."],
      troubleshooting: "Relationships that cannot be placed confidently appear under Relationships to review.",
      link: "Open Legacy Tree",
    },
    es: {
      title: "Explorar tu Legacy Tree",
      purpose: "Legacy Tree muestra familiares y sus relaciones entre generaciones.",
      requirements: "Inicia sesión para ver los árboles a los que perteneces.",
      steps: ["Abre Legacy Tree desde My Legacy. Si no tienes árbol, elige Crear mi Legacy Tree.", "Si perteneces a varios árboles, elige uno de los enlaces. Desplázate horizontalmente por las generaciones para ver a las personas.", "Usa Añadir familiar para agregar a alguien. Un familiar sin cuenta no recibe notificaciones ni crea una conexión de Connected Lives."],
      troubleshooting: "Las relaciones que no pueden ubicarse con confianza aparecen en Relaciones por revisar.",
      link: "Abrir Legacy Tree",
    },
  },
  treeAdd: {
    href: "/legacy-tree#family-members",
    en: {
      title: "Add a family member",
      purpose: "Add an account, a Family Placeholder or a Future Moment Maker to a tree.",
      requirements: "Sign in and create or join a Legacy Tree.",
      steps: ["Open Legacy Tree and choose Add Family Member.", "Choose the tree and the person they are related to, then select the relationship and enter their first and last names.", "Choose whether they have an account. Search and select an existing account, choose No for a placeholder, or choose Add a Future Moment Maker instead.", "For a placeholder, optionally add years and notes. Choose Add Family Member or Skip and Add."],
      troubleshooting: "Adding an account to the tree does not create a Connected Lives connection or share dates.",
      link: "Open Add Family Member",
    },
    es: {
      title: "Añadir un familiar",
      purpose: "Añade una cuenta, un familiar sin cuenta o un Future Moment Maker a un árbol.",
      requirements: "Inicia sesión y crea un Legacy Tree o únete a uno.",
      steps: ["Abre Legacy Tree y elige Añadir familiar.", "Elige el árbol y la persona con quien tiene parentesco; selecciona la relación e introduce nombre y apellido.", "Indica si tiene cuenta. Busca y selecciona una cuenta existente, elige No para un familiar sin cuenta o elige añadir un Future Moment Maker.", "Para un familiar sin cuenta puedes añadir años y notas. Elige Añadir familiar u Omitir y añadir."],
      troubleshooting: "Añadir una cuenta al árbol no crea una conexión de Connected Lives ni comparte fechas.",
      link: "Abrir Añadir familiar",
    },
  },
  treeEdit: {
    href: "/legacy-tree",
    en: {
      title: "Manage family details",
      purpose: "Available tree date and memorial controls depend on your permissions.",
      requirements: "Sign in and open a tree you belong to.",
      steps: ["On an eligible person's card, choose Edit Dates, or find Manage Family Dates and select the person.", "Edit the available dates or milestones and save. An account holder must grant permission before an admin can edit their shared birthday.", "For an Honored Life you contributed, open it from Honored Lives to edit its story and other available details."],
      troubleshooting: "The tree does not offer a general edit button for every person's name or relationship. Adding someone to a tree does not create a Connected Lives connection; manage connections separately.",
      link: "Open Legacy Tree",
    },
    es: {
      title: "Administrar datos familiares",
      purpose: "Los controles disponibles para fechas y homenajes dependen de tus permisos.",
      requirements: "Inicia sesión y abre un árbol al que pertenezcas.",
      steps: ["En la tarjeta de una persona elegible, elige Editar fechas, o busca Administrar fechas familiares y selecciona a la persona.", "Edita las fechas o acontecimientos disponibles y guarda. El titular de la cuenta debe autorizar que un administrador edite su cumpleaños compartido.", "Para un Honored Life que hayas creado, ábrelo desde Honored Lives para editar su historia y otros datos disponibles."],
      troubleshooting: "El árbol no ofrece un botón general para editar el nombre o la relación de todas las personas. Añadir a alguien al árbol no crea una conexión de Connected Lives; administra las conexiones por separado.",
      link: "Abrir Legacy Tree",
    },
  },
  familyConnections: {
    href: "/connected-lives",
    en: {
      title: "Manage a family connection",
      purpose: "Connected Lives lets you manage accepted connections separately from tree entries.",
      requirements: "Sign in. Both people can edit an accepted connection's relationship.",
      steps: ["Open Connected Lives and find the person in All Connections.", "Choose Edit relationship, select the relationship and choose Save relationship.", "To remove the connection, choose Remove Connection, read the confirmation and confirm only if you intend to remove it."],
      troubleshooting: "Removing a connection preserves existing memories and accounts, but Shared Moment access still depends on sharing permissions.",
      link: "Open Connected Lives",
    },
    es: {
      title: "Administrar una conexión familiar",
      purpose: "Connected Lives permite administrar conexiones aceptadas por separado de las entradas del árbol.",
      requirements: "Inicia sesión. Ambas personas pueden editar la relación de una conexión aceptada.",
      steps: ["Abre Connected Lives y busca a la persona en Todas las conexiones.", "Elige Editar relación, selecciona la relación y elige Guardar relación.", "Para quitar la conexión, elige Eliminar conexión, lee la confirmación y confirma solo si deseas quitarla."],
      troubleshooting: "Al quitar una conexión se conservan los recuerdos y las cuentas, pero el acceso a Momentos compartidos sigue dependiendo de los permisos.",
      link: "Abrir Connected Lives",
    },
  },
  honoredLife: {
    href: "/honored-lives",
    en: {
      title: "Create an Honored Life",
      purpose: "An Honored Life preserves a loved one's story in a Legacy Tree.",
      requirements: "Sign in as a tree owner or administrator. The creator and members of the selected tree can see it.",
      steps: ["Open Honored Lives from My Legacy and choose Create an Honored Life.", "Choose an eligible tree and an existing Family Placeholder or create a new placeholder.", "Enter a name and relationship. Optionally add dates, a short story and a profile photo, then choose Create Honored Life."],
      troubleshooting: "An existing placeholder can have only one Honored Life. Changing the tree or placeholder clears the story, passing date and photo.",
      link: "Open Honored Lives",
    },
    es: {
      title: "Crear un Honored Life",
      purpose: "Un Honored Life conserva la historia de un ser querido en un Legacy Tree.",
      requirements: "Inicia sesión como propietario o administrador del árbol. El creador y los miembros del árbol elegido pueden verlo.",
      steps: ["Abre Honored Lives desde My Legacy y elige Crear un Honored Life.", "Elige un árbol permitido y un familiar sin cuenta existente, o crea uno nuevo.", "Introduce nombre y relación. Puedes añadir fechas, una historia breve y una foto de perfil; luego elige Crear Honored Life."],
      troubleshooting: "Un familiar sin cuenta solo puede tener un Honored Life. Cambiar el árbol o el familiar borra la historia, la fecha de fallecimiento y la foto.",
      link: "Abrir Honored Lives",
    },
  },
  honoredManage: {
    href: "/honored-lives",
    en: {
      title: "Find or edit an Honored Life",
      purpose: "View your created Honored Lives or an available memorial in your tree.",
      requirements: "Only the contributor can edit the record; tree members can view it.",
      steps: ["Open Honored Lives and choose an entry under Your Honored Lives. Visible memorial details can also appear in your Legacy Tree or Moments for Us.", "If you are its contributor, edit the available story, photo or details and choose Save changes.", "The contributor can also choose whether to show the person on the tree. Tree positioning and family notes require current tree membership."],
      troubleshooting: "Hiding a person may require repositioning people related to them first. It does not remove their memories.",
      link: "Open Honored Lives",
    },
    es: {
      title: "Buscar o editar un Honored Life",
      purpose: "Consulta los Honored Lives que creaste o un homenaje disponible en tu árbol.",
      requirements: "Solo quien aportó el registro puede editarlo; los miembros del árbol pueden verlo.",
      steps: ["Abre Honored Lives y elige una entrada en Tus Honored Lives. Los detalles visibles de homenajes también pueden aparecer en tu Legacy Tree o Moments for Us.", "Si eres quien la aportó, edita la historia, foto o datos disponibles y elige Guardar cambios.", "También puedes elegir si mostrar a la persona en el árbol. Para cambiar su posición o notas familiares debes pertenecer actualmente al árbol."],
      troubleshooting: "Para ocultar a una persona quizá debas cambiar primero la posición de quienes se relacionan con ella. Ocultarla no elimina sus recuerdos.",
      link: "Abrir Honored Lives",
    },
  },
  capsuleCreate: {
    href: "/create-moment/cannot-open-until",
    en: {
      title: "Create a Cannot Open Until Moment",
      purpose: "A Cannot Open Until Moment is a time capsule for an intended recipient.",
      requirements: "Sign in. Timed delivery and recipient access are available for eligible memberships; media and plan limits apply.",
      steps: ["Open Create a Moment and choose Cannot Open Until. Under Who is this for?, select an available recipient.", "Add a title and story. Under Bring This Moment To Life, choose an optional photo, video, audio or written message. Video and audio uploads start when selected.", "Under Choose When It Opens, choose a specific date and time or a delay. A delay starts when you send and can be 1 minute to 365 days.", "Review the recipient and use Preview. Choose Save Draft to continue later or Send Moment when ready."],
      troubleshooting: "A recipient without an account may need a private claim link and owner approval. The editor uploads audio and video files; it does not record them.",
      link: "Open Cannot Open Until editor",
    },
    es: {
      title: "Crear un momento Cannot Open Until",
      purpose: "Un momento Cannot Open Until es una cápsula del tiempo para un destinatario previsto.",
      requirements: "Inicia sesión. La entrega programada y el acceso están disponibles para las membresías elegibles; se aplican los límites del plan y de archivos.",
      steps: ["Abre Crear un momento y elige Cannot Open Until. En ¿Para quién es?, selecciona un destinatario disponible.", "Añade título e historia. En Dale vida a este momento, elige una foto, video, audio o mensaje escrito opcional. La carga de video y audio comienza al seleccionarlos.", "En Elige cuándo se abre, selecciona una fecha y hora específicas o un plazo. El plazo comienza al enviar y puede ser de 1 minuto a 365 días.", "Revisa el destinatario y usa Vista previa. Elige Guardar borrador para continuar después o Enviar momento cuando estés listo."],
      troubleshooting: "Una persona sin cuenta puede necesitar un enlace privado de reclamación y la aprobación del propietario. El editor sube archivos de audio y video; no los graba.",
      link: "Abrir editor Cannot Open Until",
    },
  },
  capsuleManage: {
    href: "/my-profile/membership/content",
    en: {
      title: "Manage a Cannot Open Until Moment",
      purpose: "The owner can review scheduled, released and archived Cannot Open Until Moments.",
      requirements: "Sign in; management is available for eligible memberships.",
      steps: ["Open Manage Content, choose Manage Cannot Open Until Moments, then select the Moment under Review Required or Active schedules. Find unfinished work in Drafts.", "Before release, use the available controls to edit content, update the schedule, archive or release early. Release now is irreversible.", "After release, content is permanently read-only. The recipient cannot be changed and the Moment cannot be rescheduled."],
      troubleshooting: "An inactive older Moment needs a recipient and a date before its schedule can be activated.",
      link: "Open Manage Content",
    },
    es: {
      title: "Administrar un momento Cannot Open Until",
      purpose: "El propietario puede revisar sus momentos programados, liberados y archivados de Cannot Open Until.",
      requirements: "Inicia sesión; la administración está limitada a cuentas aprobadas.",
      steps: ["Abre Administrar contenido, elige Administrar momentos Cannot Open Until y selecciona el momento en Revisión requerida o Programaciones activas. Busca el trabajo sin terminar en Borradores.", "Antes de liberarlo, usa los controles disponibles para editar el contenido, actualizar la programación, archivar o liberar antes. Liberar ahora es irreversible.", "Después de la liberación, el contenido es permanentemente de solo lectura. No se puede cambiar el destinatario ni reprogramar el momento."],
      troubleshooting: "Un momento antiguo inactivo necesita destinatario y fecha antes de activar la programación.",
      link: "Abrir Administrar contenido",
    },
  },
  capsuleAccess: {
    href: "/moments",
    en: {
      title: "Receive a Cannot Open Until Moment",
      purpose: "An eligible intended recipient sees their deliveries in Received Moments.",
      requirements: "Sign in; account approval and recipient authorization may be required.",
      steps: ["Open Shared Moments and choose Received Moments. Select the Moment.", "Its content stays locked until release; the owner may release it earlier.", "If you received a private claim link, sign in and open it again, then request the claim. The owner must confirm your identity before approving access."],
      troubleshooting: "Ask the sender if the Moment is missing or your claim needs approval. A name alone is not proof of identity.",
      link: "Open Shared Moments",
    },
    es: {
      title: "Recibir un momento Cannot Open Until",
      purpose: "Un destinatario previsto y elegible ve sus entregas en Momentos recibidos.",
      requirements: "Inicia sesión; puede ser necesaria la aprobación de la cuenta y la autorización del destinatario.",
      steps: ["Abre Momentos compartidos y elige Momentos recibidos. Selecciona el momento.", "Su contenido permanece bloqueado hasta la liberación; el propietario puede liberarlo antes.", "Si recibiste un enlace privado de reclamación, inicia sesión y vuelve a abrirlo; luego solicita la reclamación. El propietario debe confirmar tu identidad antes de aprobar el acceso."],
      troubleshooting: "Consulta al remitente si falta el momento o tu reclamación necesita aprobación. Un nombre por sí solo no prueba la identidad.",
      link: "Abrir Momentos compartidos",
    },
  },
  legacyPrivacy: {
    href: "/legacy-controls",
    en: {
      title: "Review legacy privacy",
      purpose: "Legacy Controls lets you review profile visibility and other available controls.",
      requirements: "Sign in. Individual features also enforce their own audience and permission rules.",
      steps: ["Open Legacy Controls from My Legacy.", "Review the available discoverability, visibility and contribution choices. Save your changes.", "For a Shared Moment, choose its audience in the editor before publishing. A directed Cannot Open Until delivery uses its own recipient and release controls."],
      troubleshooting: "A visibility setting does not override a feature's recipient, audience or access requirements.",
      link: "Open Legacy Controls",
    },
    es: {
      title: "Revisar la privacidad del legado",
      purpose: "Legacy Controls permite revisar la visibilidad del perfil y otros controles disponibles.",
      requirements: "Inicia sesión. Cada función también aplica sus propias reglas de público y permisos.",
      steps: ["Abre Legacy Controls desde My Legacy.", "Revisa las opciones disponibles de búsqueda, visibilidad y aportaciones. Guarda los cambios.", "Para un Momento compartido, elige el público en el editor antes de publicar. Una entrega dirigida de Cannot Open Until usa sus propios controles de destinatario y liberación."],
      troubleshooting: "Un ajuste de visibilidad no anula los requisitos de destinatario, público o acceso de cada función.",
      link: "Abrir Legacy Controls",
    },
  },
  membershipExpiry: {
    href: "/my-profile/membership",
    en: {
      title: "When a membership ends",
      purpose: "Ending a paid membership does not automatically delete preserved memories.",
      requirements: "Access still depends on your membership level and permissions.",
      steps: ["For a cancelled monthly membership, benefits continue through the current billing period.", "Afterwards, existing content remains preserved. When plan limits are enforced, you cannot add content in a category above its limit.", "Open Membership & Usage to check your current plan and usage. Review billing or contact support if something looks wrong."],
      troubleshooting: "Preserved content and active paid benefits are different; available features and permissions still apply.",
      link: "Open Membership & Usage",
    },
    es: {
      title: "Cuando termina una membresía",
      purpose: "Al terminar una membresía de pago no se eliminan automáticamente los recuerdos conservados.",
      requirements: "El acceso sigue dependiendo del nivel de membresía y los permisos.",
      steps: ["Al cancelar una membresía mensual, los beneficios continúan hasta el final del período de facturación actual.", "Después, el contenido existente permanece conservado. Cuando se aplican límites, no puedes añadir contenido en una categoría que supere su límite.", "Abre Membresía y uso para consultar tu plan y uso actuales. Revisa la facturación o contacta con soporte si algo no parece correcto."],
      troubleshooting: "El contenido conservado y los beneficios activos de pago son distintos; siguen aplicándose la disponibilidad y los permisos.",
      link: "Abrir Membresía y uso",
    },
  },
  connectionsOverview: {
    href: "/connected-lives",
    en: {
      title: "Explore Connected Lives",
      purpose: "Connected Lives brings together accepted relationships, requests and email invitations.",
      requirements: "Sign in. A connection does not automatically grant access to every family memory.",
      steps: ["Open Connected Lives from My Legacy.", "Search or filter All Connections to find an accepted connection; choose Find a Moment Maker to look for someone new.", "Open Edit relationship to see choices such as Family, Parent, Child or Close Friend. Both people can edit the label."],
      troubleshooting: "If someone is missing, check pending requests or email invitations. Privacy and discoverability affect who appears.",
      link: "Open Connected Lives",
    },
    es: {
      title: "Explorar Connected Lives",
      purpose: "Connected Lives reúne relaciones aceptadas, solicitudes e invitaciones por correo.",
      requirements: "Inicia sesión. Una conexión no da acceso automático a todos los recuerdos familiares.",
      steps: ["Abre Connected Lives desde My Legacy.", "Busca o filtra Todas las conexiones para encontrar una conexión aceptada; elige Encontrar un Moment Maker para buscar a otra persona.", "Abre Editar relación para ver opciones como Familia, Madre o padre, Hijo o hija o Amistad cercana. Ambas personas pueden editar la etiqueta."],
      troubleshooting: "Si falta alguien, revisa las solicitudes pendientes o invitaciones por correo. La privacidad afecta quién aparece.",
      link: "Abrir Connected Lives",
    },
  },
  connectionRequest: {
    href: "/connected-lives",
    en: {
      title: "Send a connection request",
      purpose: "You can request a Connected Lives connection with an available Moment Maker.",
      requirements: "Sign in. The other person must accept the request.",
      steps: ["Open Connected Lives and choose Find a Moment Maker.", "Find and open the person's available profile, then choose Add to Connected Lives.", "Check Requests Sent on Connected Lives while you wait for their response."],
      troubleshooting: "If the person cannot be found or cannot receive a request, their profile or access settings may restrict it.",
      link: "Open Connected Lives",
    },
    es: {
      title: "Enviar una solicitud de conexión",
      purpose: "Puedes solicitar una conexión de Connected Lives con un Moment Maker disponible.",
      requirements: "Inicia sesión. La otra persona debe aceptar la solicitud.",
      steps: ["Abre Connected Lives y elige Encontrar un Moment Maker.", "Busca y abre el perfil disponible de la persona; luego elige Añadir a Connected Lives.", "Consulta Solicitudes enviadas en Connected Lives mientras esperas la respuesta."],
      troubleshooting: "Si no encuentras a la persona o no puede recibir la solicitud, su perfil o ajustes de acceso pueden restringirla.",
      link: "Abrir Connected Lives",
    },
  },
  connectionResponse: {
    href: "/connected-lives",
    en: {
      title: "Respond to a connection request",
      purpose: "You decide whether to accept a request from another Moment Maker.",
      requirements: "Sign in to the account that received the request.",
      steps: ["Open Connected Lives and find Pending Connection Requests.", "Choose Accept, select how you know the person, and choose Confirm; or choose Decline.", "After acceptance, find the connection under All Connections."],
      troubleshooting: "If the request is no longer available, refresh the page or ask the sender.",
      link: "Open Connected Lives",
    },
    es: {
      title: "Responder a una solicitud de conexión",
      purpose: "Tú decides si aceptas la solicitud de otro Moment Maker.",
      requirements: "Inicia sesión en la cuenta que recibió la solicitud.",
      steps: ["Abre Connected Lives y busca Solicitudes de conexión pendientes.", "Elige Aceptar, indica qué relación tienes con la persona y elige Confirmar; o elige Rechazar.", "Después de aceptar, busca la conexión en Todas las conexiones."],
      troubleshooting: "Si la solicitud ya no está disponible, actualiza la página o consulta a quien la envió.",
      link: "Abrir Connected Lives",
    },
  },
  inviteFamily: {
    href: "/connected-lives",
    en: {
      title: "Invite someone by email",
      purpose: "An email invitation asks someone to connect on Never Say Goodbye.",
      requirements: "Sign in and use their email address. Accepting creates a Connected Lives relationship, not an automatic tree membership.",
      steps: ["Open Connected Lives and find Invite a Moment Maker.", "Enter their email address and, if you wish, a personal message of up to 500 characters.", "Choose Send Invitation. Check Email Invitations for its status and whether the email was sent."],
      troubleshooting: "If sending fails, the invitation is saved and can be resent from Email Invitations.",
      link: "Open Connected Lives",
    },
    es: {
      title: "Invitar por correo",
      purpose: "Una invitación por correo pide a alguien que conecte en Never Say Goodbye.",
      requirements: "Inicia sesión y usa su correo. Al aceptar se crea una relación de Connected Lives, no una membresía automática del árbol.",
      steps: ["Abre Connected Lives y busca Invita a un Moment Maker.", "Introduce su correo y, si deseas, un mensaje personal de hasta 500 caracteres.", "Elige Enviar invitación. Consulta Invitaciones por correo para ver su estado y si se envió el correo."],
      troubleshooting: "Si falla el envío, la invitación se guarda y puedes reenviarla desde Invitaciones por correo.",
      link: "Abrir Connected Lives",
    },
  },
  manageInvitations: {
    href: "/connected-lives",
    en: {
      title: "Manage email invitations",
      purpose: "Email Invitations shows the status of invitations you sent.",
      requirements: "Sign in as the sender.",
      steps: ["Open Connected Lives and find Email Invitations.", "Check the status and email delivery indicator. For an eligible pending, signed-up or expired invitation, use Resend Invitation or Cancel Invitation.", "Clear all removes completed invitation history only; pending, signed-up and expired invitations remain."],
      troubleshooting: "Clearing history does not remove existing connections. A failed email can be resent.",
      link: "Open Connected Lives",
    },
    es: {
      title: "Administrar invitaciones por correo",
      purpose: "Invitaciones por correo muestra el estado de las invitaciones que enviaste.",
      requirements: "Inicia sesión como remitente.",
      steps: ["Abre Connected Lives y busca Invitaciones por correo.", "Revisa el estado y el indicador de envío. En una invitación elegible pendiente, registrada o vencida, usa Reenviar invitación o Cancelar invitación.", "Limpiar todo solo quita el historial de invitaciones finalizadas; las pendientes, registradas y vencidas permanecen."],
      troubleshooting: "Limpiar el historial no elimina las conexiones existentes. Puedes reenviar un correo fallido.",
      link: "Abrir Connected Lives",
    },
  },
  respondInvitation: {
    href: "/connected-lives",
    en: {
      title: "Respond to an email invitation",
      purpose: "An invitation lets you choose whether to connect with its sender.",
      requirements: "Use the email address to which the invitation was sent.",
      steps: ["Open the invitation link in your email, then sign in or sign up with the invited email address.", "Review the invitation and choose Accept Invitation or Decline Invitation.", "If you accept, the Connected Lives relationship is created. You can choose or update its relationship label later."],
      troubleshooting: "If the link expired, ask the sender to resend it. If you are signed in with another email, sign out and reopen the invitation.",
      link: "Open Connected Lives",
    },
    es: {
      title: "Responder a una invitación por correo",
      purpose: "Una invitación te permite elegir si quieres conectar con quien la envió.",
      requirements: "Usa el correo al que se envió la invitación.",
      steps: ["Abre el enlace de invitación del correo e inicia sesión o regístrate con el correo invitado.", "Revisa la invitación y elige Aceptar invitación o Rechazar invitación.", "Si aceptas, se crea la relación de Connected Lives. Puedes elegir o actualizar la etiqueta de relación después."],
      troubleshooting: "Si el enlace venció, pide al remitente que lo reenvíe. Si iniciaste sesión con otro correo, ciérrala y vuelve a abrir la invitación.",
      link: "Abrir Connected Lives",
    },
  },
  familyCalendar: {
    href: "/family-calendar",
    en: {
      title: "Explore Family Calendar",
      purpose: "Family Calendar shows your own tree's available family dates and events.",
      requirements: "Sign in and create your own Legacy Tree to see its calendar.",
      steps: ["Open Family Calendar from My Legacy.", "Check Upcoming Family Moments, or choose Month, Week or Agenda and use Previous, Today or Next.", "Choose an upcoming event to see its available family updates."],
      troubleshooting: "A milestone without an exact day is listed separately instead of on a calendar day.",
      link: "Open Family Calendar",
    },
    es: {
      title: "Explorar Family Calendar",
      purpose: "Family Calendar muestra las fechas y eventos familiares disponibles de tu propio árbol.",
      requirements: "Inicia sesión y crea tu propio Legacy Tree para ver su calendario.",
      steps: ["Abre Family Calendar desde My Legacy.", "Consulta Próximos momentos familiares o elige Mes, Semana o Agenda y usa Anterior, Hoy o Siguiente.", "Elige un evento próximo para ver sus actualizaciones familiares disponibles."],
      troubleshooting: "Un acontecimiento sin día exacto aparece por separado, no en un día del calendario.",
      link: "Abrir Family Calendar",
    },
  },
  calendarEvent: {
    href: "/family-calendar",
    en: {
      title: "Add a family event",
      purpose: "Add an occasion such as a reunion or anniversary to your family calendar.",
      requirements: "Sign in and create your own Legacy Tree. The event is visible to members of that tree.",
      steps: ["Open Family Calendar and choose Add Event.", "Enter an Event Name and Date. Select Repeat yearly if appropriate.", "Choose Add Event to save it."],
      troubleshooting: "Manual events currently have no edit or delete control in Family Calendar. Review the details before saving.",
      link: "Open Family Calendar",
    },
    es: {
      title: "Añadir un evento familiar",
      purpose: "Añade una ocasión, como una reunión o aniversario, a tu calendario familiar.",
      requirements: "Inicia sesión y crea tu propio Legacy Tree. El evento es visible para los miembros de ese árbol.",
      steps: ["Abre Family Calendar y elige Añadir evento.", "Introduce el Nombre del evento y la Fecha. Selecciona Repetir cada año si corresponde.", "Elige Añadir evento para guardarlo."],
      troubleshooting: "Los eventos manuales aún no tienen control para editar o eliminar en Family Calendar. Revisa los datos antes de guardar.",
      link: "Abrir Family Calendar",
    },
  },
  calendarBirthday: {
    href: "/legacy-tree",
    en: {
      title: "Add or share a birthday",
      purpose: "Family dates and milestones can appear in the tree owner's Family Calendar.",
      requirements: "Sign in and open your Legacy Tree. Other people's dates require the applicable permission.",
      steps: ["In Legacy Tree, find Family Milestones and Manage Family Dates. Select a family member.", "For your own birthday, enter Full Birthday under My Family Dates & Sharing. Choose whether to share it and whether family can see the year, then save.", "For an eligible person, use the available date editor or Add a milestone; save your changes."],
      troubleshooting: "A birth year alone cannot appear on a calendar day. Tree admins can edit another account's shared birthday only when the required sharing and editing permissions are granted.",
      link: "Open Legacy Tree",
    },
    es: {
      title: "Añadir o compartir un cumpleaños",
      purpose: "Las fechas y acontecimientos familiares pueden aparecer en el Family Calendar del propietario del árbol.",
      requirements: "Inicia sesión y abre tu Legacy Tree. Las fechas de otras personas requieren los permisos correspondientes.",
      steps: ["En Legacy Tree, busca Acontecimientos familiares y Administrar fechas familiares. Selecciona un familiar.", "Para tu cumpleaños, introduce Cumpleaños completo en Mis fechas familiares y uso compartido. Elige si lo compartes y si la familia puede ver el año; después guarda.", "Para una persona elegible, usa el editor de fechas disponible o Añadir un acontecimiento; guarda los cambios."],
      troubleshooting: "El año de nacimiento por sí solo no aparece en un día del calendario. Un administrador solo puede editar el cumpleaños compartido de otra cuenta con los permisos necesarios.",
      link: "Abrir Legacy Tree",
    },
  },
  calendarAnniversary: {
    href: "/legacy-tree",
    en: {
      title: "Add an anniversary or milestone",
      purpose: "Record eligible family milestones or shared relationship dates in Legacy Tree.",
      requirements: "Editing options depend on tree role and consent. A shared connection anniversary requires both people to be connected, belong to the same tree and share their anniversaries.",
      steps: ["Open Legacy Tree and find Manage Family Dates.", "Select an eligible person to add a milestone, or an available Shared Relationship to enter its Anniversary Date.", "Enter the available details and save. For a shared relationship milestone, both people must also share relationship milestones."],
      troubleshooting: "If a relationship is missing, check tree membership, connection status, both people's sharing choices and your tree owner or admin access.",
      link: "Open Legacy Tree",
    },
    es: {
      title: "Añadir un aniversario o acontecimiento",
      purpose: "Registra acontecimientos familiares permitidos o fechas compartidas de relaciones en Legacy Tree.",
      requirements: "Las opciones dependen del rol y consentimiento. Para un aniversario compartido, ambas personas deben estar conectadas, pertenecer al mismo árbol y compartir sus aniversarios.",
      steps: ["Abre Legacy Tree y busca Administrar fechas familiares.", "Selecciona una persona elegible para añadir un acontecimiento o una Relación compartida disponible para introducir su Fecha del aniversario.", "Introduce los datos disponibles y guarda. Para un acontecimiento de relación compartido, ambas personas también deben compartir acontecimientos de relación."],
      troubleshooting: "Si falta una relación, revisa la membresía del árbol, la conexión, las opciones de ambas personas y tu acceso de propietario o administrador.",
      link: "Abrir Legacy Tree",
    },
  },
  calendarSharing: {
    href: "/legacy-tree",
    en: {
      title: "Share family dates",
      purpose: "Choose which of your dates are shared with members of your tree.",
      requirements: "Sign in and open a tree you belong to. Shared relationship dates require both people's choices.",
      steps: ["In Legacy Tree, find Manage Family Dates and select yourself.", "Under My Family Dates & Sharing, review Share Birthday and its year visibility, Share Anniversary and Share Relationship Milestones.", "Choose Save My Dates. Tree owners and admins can manage eligible shared dates only with the required permissions."],
      troubleshooting: "Both people must be connected, belong to the same tree and share the relevant date for a shared relationship date to appear.",
      link: "Open Legacy Tree",
    },
    es: {
      title: "Compartir fechas familiares",
      purpose: "Elige cuáles de tus fechas se comparten con los miembros de tu árbol.",
      requirements: "Inicia sesión y abre un árbol al que pertenezcas. Las fechas compartidas de relaciones requieren las opciones de ambas personas.",
      steps: ["En Legacy Tree, busca Administrar fechas familiares y selecciónate.", "En Mis fechas familiares y uso compartido, revisa Compartir cumpleaños y la visibilidad del año, Compartir aniversario y Compartir acontecimientos de relación.", "Elige Guardar mis fechas. Los propietarios y administradores solo pueden gestionar fechas compartidas elegibles con los permisos necesarios."],
      troubleshooting: "Ambas personas deben estar conectadas, pertenecer al mismo árbol y compartir la fecha correspondiente para que aparezca.",
      link: "Abrir Legacy Tree",
    },
  },
  calendarManage: {
    href: "/legacy-tree",
    en: {
      title: "Edit family dates",
      purpose: "Some calendar dates come from editable Legacy Tree records or milestones.",
      requirements: "Sign in. The available controls depend on the date's source and your permissions.",
      steps: ["Open Legacy Tree, find Manage Family Dates and select the person.", "Use the available date editor, or open Manage Existing Dates and choose Edit milestone or Remove Milestone.", "Save changes, or confirm removal only if you intend to remove the milestone."],
      troubleshooting: "Manual events added in Family Calendar currently have no edit or delete control there. Not every calendar entry is a tree milestone.",
      link: "Open Legacy Tree",
    },
    es: {
      title: "Editar fechas familiares",
      purpose: "Algunas fechas del calendario provienen de registros o acontecimientos editables de Legacy Tree.",
      requirements: "Inicia sesión. Los controles disponibles dependen del origen de la fecha y de tus permisos.",
      steps: ["Abre Legacy Tree, busca Administrar fechas familiares y selecciona a la persona.", "Usa el editor de fechas disponible o abre Administrar fechas existentes y elige Editar acontecimiento o Eliminar acontecimiento.", "Guarda los cambios o confirma la eliminación solo si deseas quitar el acontecimiento."],
      troubleshooting: "Los eventos manuales añadidos en Family Calendar aún no tienen controles para editarlos o eliminarlos allí. No toda entrada del calendario es un acontecimiento del árbol.",
      link: "Abrir Legacy Tree",
    },
  },
  calendarReminders: {
    href: "/family-calendar",
    en: {
      title: "Family Calendar reminders",
      purpose: "You can save timing preferences for future calendar reminders.",
      requirements: "Sign in. Calendar reminder notifications are not sent yet.",
      steps: ["Open Family Calendar and choose Reminders.", "Choose Day Of, 1 Day Before, 1 Week Before or 1 Month Before, then choose Save Reminder Settings.", "For today's available calendar events, open Family Feed and look under Today's Family Calendar."],
      troubleshooting: "Saved reminder timings do not currently send reminders. Check Family Calendar for upcoming occasions instead.",
      link: "Open Family Calendar",
    },
    es: {
      title: "Recordatorios de Family Calendar",
      purpose: "Puedes guardar preferencias de tiempo para futuros recordatorios del calendario.",
      requirements: "Inicia sesión. Las notificaciones de recordatorio del calendario aún no se envían.",
      steps: ["Abre Family Calendar y elige Recordatorios.", "Elige El mismo día, 1 día antes, 1 semana antes o 1 mes antes y luego Guardar configuración de recordatorios.", "Para los eventos disponibles de hoy, abre Family Feed y consulta Family Calendar de hoy."],
      troubleshooting: "Los horarios guardados aún no envían recordatorios. Consulta Family Calendar para ver próximas ocasiones.",
      link: "Abrir Family Calendar",
    },
  },
  notificationPreferences: {
    href: "/email-preferences",
    en: {
      title: "Notification preferences",
      purpose: "Email Preferences saves your choices for connection and shared-content activity.",
      requirements: "Sign in. These activity emails are not enabled yet; calendar reminders have separate settings.",
      steps: ["Open My Profile and choose Email Preferences.", "Select the activity you want and choose Save Preferences.", "For in-app activity, open Family Feed or check Lives Notifications in Connected Lives."],
      troubleshooting: "Saving these choices does not currently turn on activity emails. Invitations and security or inactivity notices are separate.",
      link: "Open Email Preferences",
    },
    es: {
      title: "Preferencias de notificaciones",
      purpose: "Preferencias de correo guarda tus opciones para actividad de conexiones y contenido compartido.",
      requirements: "Inicia sesión. Estos correos de actividad aún no están activados; los recordatorios del calendario tienen ajustes separados.",
      steps: ["Abre Mi perfil y elige Preferencias de correo electrónico.", "Selecciona la actividad que deseas y elige Guardar preferencias.", "Para la actividad dentro de la aplicación, abre Family Feed o consulta Notificaciones de Connected Lives."],
      troubleshooting: "Guardar estas opciones no activa actualmente los correos de actividad. Las invitaciones y avisos de seguridad o inactividad son independientes.",
      link: "Abrir Preferencias de correo",
    },
  },
  familyActivity: {
    href: "/connected-lives",
    en: {
      title: "Find family notifications",
      purpose: "Family Feed shows available in-app family activity, while Connected Lives lists relationship notifications.",
      requirements: "Sign in. Activity depends on access and what is currently available.",
      steps: ["Open Family Feed and check New Family Activity and Today's Family Calendar.", "For relationship requests and responses, open Connected Lives and find Lives Notifications or Pending Connection Requests.", "Open an available item to review it."],
      troubleshooting: "If an item is missing, check the relevant feature and permissions. Calendar reminder timings and activity email preferences do not currently send those notifications.",
      link: "Open Connected Lives",
    },
    es: {
      title: "Encontrar notificaciones familiares",
      purpose: "Family Feed muestra actividad familiar disponible en la aplicación; Connected Lives muestra notificaciones de relaciones.",
      requirements: "Inicia sesión. La actividad depende del acceso y de la disponibilidad actual.",
      steps: ["Abre Family Feed y revisa Nueva actividad familiar y Family Calendar de hoy.", "Para solicitudes y respuestas de relaciones, abre Connected Lives y busca Notificaciones de Connected Lives o Solicitudes de conexión pendientes.", "Abre un elemento disponible para revisarlo."],
      troubleshooting: "Si falta algo, revisa la función y sus permisos. Los horarios de recordatorios y las preferencias de correo de actividad aún no envían esas notificaciones.",
      link: "Abrir Connected Lives",
    },
  },
  familyPrivacy: {
    href: "/legacy-controls",
    en: {
      title: "Family sharing and privacy",
      purpose: "Family sharing depends on the feature, audience and permissions you choose.",
      requirements: "Sign in. A Connected Lives relationship alone does not make someone a tree member.",
      steps: ["Open Legacy Controls from My Legacy to review profile visibility and available contribution settings; save any changes.", "For a Shared Moment, choose its audience before publishing. Family Only is for eligible members of a shared family tree; some accounts are limited to that audience.", "Public Shared Moments may be visible beyond family when the account and content settings allow it. Directed deliveries use their own recipients and access rules."],
      troubleshooting: "Check the audience, tree membership and feature permissions if someone cannot see content.",
      link: "Open Legacy Controls",
    },
    es: {
      title: "Privacidad y contenido familiar",
      purpose: "Lo que comparte la familia depende de la función, el público y los permisos elegidos.",
      requirements: "Inicia sesión. Una relación de Connected Lives por sí sola no convierte a alguien en miembro del árbol.",
      steps: ["Abre Legacy Controls desde My Legacy para revisar la visibilidad del perfil y las opciones de aportaciones; guarda los cambios.", "Para un Momento compartido, elige el público antes de publicar. Solo familia es para miembros elegibles de un árbol familiar compartido; algunas cuentas están limitadas a ese público.", "Los Momentos compartidos públicos pueden verse fuera de la familia cuando la cuenta y el contenido lo permiten. Las entregas dirigidas tienen sus propios destinatarios y reglas de acceso."],
      troubleshooting: "Si alguien no puede ver el contenido, revisa el público, la membresía del árbol y los permisos de la función.",
      link: "Abrir Legacy Controls",
    },
  },
  accountDeletion: {
    href: "/my-profile/membership",
    en: {
      title: "Delete your account",
      purpose: "Account deletion is permanent and cannot be undone.",
      requirements: "Sign in. The Delete Account control is only shown when account deletion is enabled.",
      steps: ["Open Membership & Usage and look for Danger Zone and Delete Account. If it is missing, contact support.", "Read the warnings carefully. Undelivered Cannot Open Until Moments are deleted; content already received by others may remain available to them.", "Only if you want to proceed, choose Continue, type DELETE MY ACCOUNT, continue, and enter your current password before submitting."],
      troubleshooting: "A submitted request disables your account before cleanup finishes. If the result cannot be confirmed, do not submit again; contact support.",
      link: "Open Membership & Usage",
    },
    es: {
      title: "Eliminar tu cuenta",
      purpose: "La eliminación de la cuenta es permanente y no se puede deshacer.",
      requirements: "Inicia sesión. El control Eliminar cuenta solo aparece cuando la eliminación está habilitada.",
      steps: ["Abre Membresía y uso y busca Zona de peligro y Eliminar cuenta. Si no aparece, contacta con soporte.", "Lee las advertencias. Los Momentos Cannot Open Until no entregados se eliminan; el contenido ya recibido por otras personas puede seguir disponible para ellas.", "Solo si deseas continuar, elige Continuar, escribe DELETE MY ACCOUNT, continúa e introduce tu contraseña actual antes de enviar."],
      troubleshooting: "Una solicitud enviada desactiva la cuenta antes de que termine la eliminación. Si no se puede confirmar el resultado, no vuelvas a enviarla; contacta con soporte.",
      link: "Abrir Membresía y uso",
    },
  },
  accountDeactivation: {
    href: "/contact-support",
    en: {
      title: "Account deactivation",
      purpose: "The current member settings do not show a separate self-service deactivation control.",
      requirements: "Deactivation and permanent deletion are different.",
      steps: ["Open Contact & Support for help with account access or deactivation.", "Describe what you need without sending your password. Do not select Delete Account unless you intend permanent deletion."],
      troubleshooting: "Ask support about your particular account and any billing questions.",
      link: "Open Contact & Support",
    },
    es: {
      title: "Desactivación de la cuenta",
      purpose: "La configuración actual no muestra un control independiente de autoservicio para desactivar la cuenta.",
      requirements: "La desactivación y la eliminación permanente son distintas.",
      steps: ["Abre Contacto y asistencia para pedir ayuda con el acceso o la desactivación.", "Describe lo que necesitas sin enviar tu contraseña. No elijas Eliminar cuenta si no deseas eliminarla permanentemente."],
      troubleshooting: "Consulta a soporte sobre tu cuenta y cualquier duda de facturación.",
      link: "Abrir Contacto y asistencia",
    },
  },
  usernameRecovery: {
    href: "/forgot-username",
    en: {
      title: "Recover your username",
      purpose: "Username recovery can send your username to your account email.",
      requirements: "You need access to the email address associated with the account.",
      steps: ["On the sign-in page, choose Forgot Username, or open the recovery link below.", "Enter your account email and choose Send Instructions. If a matching account exists, check the inbox and spam folder.", "Return to Sign In and use your username or email with your password."],
      troubleshooting: "If you cannot access your email or need more help, contact support. Never send your password.",
      link: "Open username recovery",
    },
    es: {
      title: "Recuperar tu nombre de usuario",
      purpose: "La recuperación puede enviar tu nombre de usuario al correo de la cuenta.",
      requirements: "Necesitas acceso al correo asociado a la cuenta.",
      steps: ["En la página de inicio de sesión, elige ¿Olvidaste tu nombre de usuario? o abre el enlace de recuperación.", "Introduce el correo de tu cuenta y elige Enviar instrucciones. Si existe una cuenta con ese correo, revisa la bandeja de entrada y el correo no deseado.", "Vuelve a iniciar sesión con tu usuario o correo y tu contraseña."],
      troubleshooting: "Si no tienes acceso a tu correo o necesitas más ayuda, contacta con soporte. Nunca envíes tu contraseña.",
      link: "Abrir recuperación de usuario",
    },
  },
  accountRecovery: {
    href: "/forgot-password",
    en: {
      title: "Recover account access",
      purpose: "Use the sign-in recovery options if you cannot access your account.",
      requirements: "Recovery instructions go to the account email when available.",
      steps: ["On Sign In, choose Forgot Password or Forgot Username, depending on what you need.", "Enter your account email and follow the instructions you receive. Check your spam folder too.", "If you no longer have access to that email or recovery fails, open Contact & Support."],
      troubleshooting: "Do not send your password or a recovery link to support.",
      link: "Open password recovery",
    },
    es: {
      title: "Recuperar el acceso a la cuenta",
      purpose: "Usa las opciones de recuperación si no puedes acceder a tu cuenta.",
      requirements: "Las instrucciones se envían al correo de la cuenta cuando están disponibles.",
      steps: ["En Iniciar sesión, elige Olvidé mi contraseña u Olvidaste tu nombre de usuario, según lo que necesites.", "Introduce el correo de la cuenta y sigue las instrucciones recibidas. Revisa también el correo no deseado.", "Si ya no tienes acceso al correo o falla la recuperación, abre Contacto y asistencia."],
      troubleshooting: "No envíes tu contraseña ni un enlace de recuperación a soporte.",
      link: "Abrir recuperación de contraseña",
    },
  },
  accountRestrictions: {
    href: "/contact-support",
    en: {
      title: "Account access restrictions",
      purpose: "Account or feature access can depend on permissions and account status.",
      requirements: "The assistant cannot inspect or change your account status.",
      steps: ["Check the message shown where access is unavailable.", "For sign-in trouble, try the appropriate recovery option. For an account restriction or an unclear message, open Contact & Support.", "Describe the message and steps without sending your password or private memories."],
      troubleshooting: "Support can help with questions about your particular account.",
      link: "Open Contact & Support",
    },
    es: {
      title: "Restricciones de acceso a la cuenta",
      purpose: "El acceso a la cuenta o a una función puede depender de permisos y del estado de la cuenta.",
      requirements: "El asistente no puede consultar ni cambiar el estado de tu cuenta.",
      steps: ["Revisa el mensaje que aparece donde no tienes acceso.", "Si no puedes iniciar sesión, prueba la opción de recuperación correspondiente. Si hay una restricción o el mensaje no está claro, abre Contacto y asistencia.", "Describe el mensaje y los pasos sin enviar tu contraseña ni recuerdos privados."],
      troubleshooting: "Soporte puede ayudarte con preguntas sobre tu cuenta.",
      link: "Abrir Contacto y asistencia",
    },
  },
  accountEmail: {
    href: "/email-preferences",
    en: {
      title: "Change your account email",
      purpose: "When available, you can request a secure change to your account email.",
      requirements: "Sign in. The change-email form is shown only when the feature is enabled.",
      steps: ["Open Email Preferences and look for Change account email. If it is unavailable, contact support.", "Enter the new address and your current password, then choose Send verification link.", "Open the link sent to the new address while signed in, and confirm the change. The link expires after 30 minutes; sign in again after confirmation."],
      troubleshooting: "Your current address is notified. If the link expires, request another. Never send your password or verification link to support.",
      link: "Open Email Preferences",
    },
    es: {
      title: "Cambiar el correo de tu cuenta",
      purpose: "Cuando esté disponible, puedes solicitar un cambio seguro del correo de tu cuenta.",
      requirements: "Inicia sesión. El formulario solo aparece cuando la función está habilitada.",
      steps: ["Abre Preferencias de correo y busca Cambiar correo de la cuenta. Si no está disponible, contacta con soporte.", "Introduce la dirección nueva y tu contraseña actual; elige Enviar enlace de verificación.", "Abre el enlace enviado al correo nuevo mientras tienes sesión iniciada y confirma el cambio. Caduca en 30 minutos; inicia sesión de nuevo al confirmar."],
      troubleshooting: "Se avisa a tu dirección actual. Si vence el enlace, solicita otro. Nunca envíes tu contraseña ni el enlace de verificación a soporte.",
      link: "Abrir Preferencias de correo",
    },
  },
  moreMoments: {
    href: "/pricing#more-moments",
    en: {
      title: "About More Moments",
      purpose: "More Moments adds video capacity to an eligible purchasing account.",
      requirements: "Availability and eligibility depend on your account and whether purchasing is enabled.",
      steps: ["Open the More Moments section to review the video capacity options.", "Free Legacy and Legacy Plus have different offers when eligible. Family Legacy and Legacy Forever do not have a More Moments offer.", "Check the page for current availability; Legacy Forever members do not need an upgrade prompt."],
      troubleshooting: "A listed offer is not necessarily available to purchase. Contact support if your membership or usage looks incorrect.",
      link: "View More Moments information",
    },
    es: {
      title: "Acerca de More Moments",
      purpose: "More Moments añade capacidad de video a una cuenta compradora elegible.",
      requirements: "La disponibilidad y elegibilidad dependen de la cuenta y de si las compras están habilitadas.",
      steps: ["Abre la sección More Moments para consultar las opciones de capacidad de video.", "Free Legacy y Legacy Plus tienen ofertas distintas cuando son elegibles. Family Legacy y Legacy Forever no tienen oferta de More Moments.", "Consulta la disponibilidad actual en la página; los miembros de Legacy Forever no necesitan una invitación a mejorar el plan."],
      troubleshooting: "Una oferta mostrada no siempre está disponible para comprar. Contacta con soporte si tu membresía o uso no parecen correctos.",
      link: "Ver información de More Moments",
    },
  },
  contactSupport: {
    href: "/contact-support",
    en: {
      title: "Contact support",
      purpose: "Contact & Support provides an email link for account, technical, billing and privacy help.",
      requirements: "You can use the support page even if you cannot sign in.",
      steps: ["Open Contact & Support and use the email link under Contact Us.", "Describe the issue, steps and device. Include your account email and a screenshot only if appropriate.", "Do not send passwords, recovery links or private memories. Response times can vary."],
      troubleshooting: "If an email app does not open, copy the address shown on the support page into your email app.",
      link: "Open Contact & Support",
    },
    es: {
      title: "Contactar con soporte",
      purpose: "Contacto y asistencia ofrece un enlace de correo para ayuda con la cuenta, problemas técnicos, facturación y privacidad.",
      requirements: "Puedes usar la página de soporte aunque no puedas iniciar sesión.",
      steps: ["Abre Contacto y asistencia y usa el enlace de correo en Contáctanos.", "Describe el problema, los pasos y el dispositivo. Incluye el correo de tu cuenta y una captura solo si corresponde.", "No envíes contraseñas, enlaces de recuperación ni recuerdos privados. El tiempo de respuesta puede variar."],
      troubleshooting: "Si no se abre una aplicación de correo, copia la dirección que aparece en la página de soporte.",
      link: "Abrir Contacto y asistencia",
    },
  },
  mediaHelp: {
    href: "/contact-support",
    en: {
      title: "Troubleshoot media",
      purpose: "A media problem can depend on the file, the feature or your access.",
      requirements: "Do not send private media to support unless you choose to share it.",
      steps: ["Read any error shown and check that the feature accepts your file type and size.", "Check your connection and account access, then try the available upload again.", "If it still fails, contact support with the error, device and steps; do not include passwords or private media."],
      troubleshooting: "For Moment video and audio, the editor shows upload progress; wait for it to finish before continuing.",
      link: "Open Contact & Support",
    },
    es: {
      title: "Resolver problemas con archivos",
      purpose: "Un problema con archivos puede depender del archivo, la función o tu acceso.",
      requirements: "No envíes archivos privados a soporte salvo que elijas compartirlos.",
      steps: ["Lee el error mostrado y comprueba que la función acepte el tipo y tamaño del archivo.", "Revisa tu conexión y acceso a la cuenta; vuelve a intentar la carga disponible.", "Si sigue fallando, contacta con soporte e indica el error, dispositivo y pasos; no incluyas contraseñas ni archivos privados."],
      troubleshooting: "Para video y audio de Momentos, el editor muestra el progreso de carga; espera a que termine antes de continuar.",
      link: "Abrir Contacto y asistencia",
    },
  },
  helpResources: {
    href: "/help",
    en: {
      title: "Find help in NSG",
      purpose: "Help has guides for NSG features and a link to Contact & Support.",
      requirements: "Some features and controls depend on your account and permissions.",
      steps: ["Open Menu and choose Help.", "Choose a topic and open a question to read its answer and available steps.", "Use the topic link to visit the feature, or Contact & Support if you need more help."],
      troubleshooting: "If a feature is missing, check its availability and your permissions; support can help.",
      link: "Open Help",
    },
    es: {
      title: "Encontrar ayuda en NSG",
      purpose: "Ayuda contiene guías de funciones de NSG y un enlace a Contacto y asistencia.",
      requirements: "Algunas funciones y controles dependen de tu cuenta y permisos.",
      steps: ["Abre Menú y elige Ayuda.", "Elige un tema y abre una pregunta para leer la respuesta y los pasos disponibles.", "Usa el enlace del tema para visitar la función o Contacto y asistencia si necesitas más ayuda."],
      troubleshooting: "Si falta una función, revisa su disponibilidad y tus permisos; soporte puede ayudarte.",
      link: "Abrir Ayuda",
    },
  },
} satisfies Record<string, Lesson>;

export type AcademyLessonId = keyof typeof academyLessons;

export function findAcademyLesson(question: string, pathname: string): AcademyLessonId | null {
  const text = question.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\b(contact\w*|email|reach|contactar|contacto|escrib\w*)\b.*\b(support|assistance|soporte|asistencia)\b|\b(contact support|contacto y asistencia)\b/.test(text)) return "contactSupport";
  const account = /\b(account|cuenta)\b/.test(text);
  if (/\b(?:delet\w*|remov\w*|clos\w*) (?:my |the |an? |your )?account\b|\baccount (?:delet\w*|remov\w*|clos\w*)\b|\b(?:elimin\w*|borr\w*|cerrar) (?:mi |la |una )?cuenta\b|\b(?:eliminacion|borrado|cierre) de (?:mi |la )?cuenta\b/.test(text)) return "accountDeletion";
  if (account && /\b(deactivat\w*|desactiv\w*|reactivat\w*|reactiv\w*)\b/.test(text)) return "accountDeactivation";
  if (/\b(username|user name|nombre de usuario|usuario)\b/.test(text) &&
      /\b(forgot|forget|recover\w*|find|olvid\w*|recuper\w*|encontr\w*)\b/.test(text)) return "usernameRecovery";
  if (/\b(email|e-mail|correo)\b/.test(text) &&
      /\b(chang\w*|updat\w*|cambi\w*|actualiz\w*)\b/.test(text) &&
      !/\b(preference\w*|preferencia\w*|notification\w*|notificacion\w*)\b/.test(text)) return "accountEmail";
  if (account && (/\b(recover\w*|recovery|regain|recuper\w*)\b/.test(text) ||
      (/\b(can'?t|cannot|unable|no puedo)\b/.test(text) && /\b(access|log in|sign in|acceder|entrar|iniciar sesion)\b/.test(text))) &&
      !/\b(password|passcode|contrasena|clave|username|nombre de usuario|usuario)\b/.test(text)) return "accountRecovery";
  if (account && /\b(restrict\w*|suspend\w*|lock\w*|blocked|banned|restric\w*|bloquead\w*)\b/.test(text)) return "accountRestrictions";
  const mentionsPassword = /\b(password|passcode|contrasena|clave)\b/.test(text);
  if (mentionsPassword && /\b(forgot|forget|reset|recover\w*|change|olvid\w*|restablec\w*|recuper\w*|cambi\w*)\b/.test(text)) return "password";
  if (/\b(verif\w*|confirm\w*)\b/.test(text) && /\b(email|e-mail|correo)\b/.test(text)) return "emailVerification";
  if (/\b(log\s*out|sign\s*out|logout|cerrar sesion|cierro sesion|salir de (mi |la )?cuenta)\b/.test(text)) return "signOut";
  if (/\b(log\s*in|sign\s*in|login|iniciar sesion|inicio sesion|entrar a (mi |la )?cuenta)\b/.test(text)) return "signIn";
  if (mentionsPassword) return "password";
  if (/\b(sign\s*up|register\w*|registration|registr\w*|registro|crear (una |mi )?cuenta|create (an? |my )?account)\b/.test(text)) return "registration";
  if (/\b(honored lives|honored life|vida\w* honrad\w*|homenaje\w*|memorial\w*)\b/.test(text)) {
    return /\b(edit\w*|chang\w*|manag\w*|find|where|see|view|visibility|cambi\w*|administr\w*|busc\w*|encontr\w*|donde|ver|visibilidad)\b/.test(text) ||
      (/\b(add\w*|anad\w*|agreg\w*)\b/.test(text) && /\b(memory|memories|tribute\w*|story|photo|recuerdo\w*|tributo\w*|historia|foto\w*)\b/.test(text))
      ? "honoredManage" : "honoredLife";
  }
  const capsule = /\b(cannot open until|time capsule\w*|capsula\w* del tiempo)\b/.test(text);
  if (capsule && !(/\bcannot open until\b/.test(text) && /\bvideo\w*\b/.test(text))) {
    if (/\b(receiv\w*|inbox|claim\w*|who can (open|access|view)|recib\w*|bandeja|reclam\w*|quien (puede )?(abrir|ver|acceder))\b/.test(text)) return "capsuleAccess";
    if (/\b(manag\w*|edit\w*|find|where|list|archiv\w*|delete|release (now|early)|administr\w*|gestion\w*|encontr\w*|donde|elimin\w*|liberar (ahora|antes))\b/.test(text)) return "capsuleManage";
    return "capsuleCreate";
  }
  if (/\bmore moments\b/.test(text)) return "moreMoments";
  if (!capsule && /\b(video\w*|photo\w*|picture\w*|audio|media|upload\w*|archivo\w*|foto\w*|imagen\w*|carga\w*)\b/.test(text) &&
      /\b(fail\w*|problem\w*|error\w*|trouble\w*|not working|won'?t|cannot|can'?t|fall\w*|problema\w*|no funciona|no puedo)\b/.test(text)) return "mediaHelp";
  if (/\b(help center|help page|help guides?|centro de ayuda|pagina de ayuda|guias? de ayuda)\b/.test(text) ||
      /\b(where|find|donde|encontr\w*)\b.*\b(help|ayuda)\b/.test(text) ||
      (/\b(feature|features|funcion|funciones)\b/.test(text) &&
       /\b(unavailable|missing|not available|no (?:esta )?disponible|no aparece|falta\w*)\b/.test(text))) return "helpResources";
  const invitation = /\b(invit\w*|invita\w*)\b/.test(text);
  if (invitation) {
    if (/\b(accept\w*|declin\w*|receiv\w*|respond\w*|acept\w*|rechaz\w*|recib\w*|respond\w*|recibi)\b/.test(text)) return "respondInvitation";
    if (/\b(pending|status|resend\w*|cancel\w*|manag\w*|sent|history|pendiente\w*|estado|reenvi\w*|administr\w*|gestion\w*|enviadas|historial)\b/.test(text)) return "manageInvitations";
    return "inviteFamily";
  }
  if (/\b(connection requests?|solicitud(?:es)? de conexion)\b/.test(text)) {
    if (/\b(accept\w*|declin\w*|respond\w*|receiv\w*|pending|acept\w*|rechaz\w*|recib\w*|pendiente\w*)\b/.test(text) &&
        !/\b(sent|enviad\w*)\b/.test(text)) return "connectionResponse";
    return "connectionRequest";
  }
  const reminder = /\b(remind\w*|recordatorio\w*|avisos?)\b/.test(text);
  const calendar = /\b(calendar\w*|calendario\w*|birthday\w*|cumpleanos|anniversar\w*|aniversario\w*|family (?:events?|occasions?)|eventos? familiar(?:es)?|special occasions?|ocasiones? (?:especial(?:es)?|familiar(?:es)?))\b/.test(text);
  if (calendar && /\b(notification\w*|notificacion\w*)\b/.test(text)) return "calendarReminders";
  if (reminder && (calendar || /\b(family|familia|familiares)\b/.test(text) ||
      /^(?:how do (?:the |my )?reminders? work|how (?:do|can) i (?:set|manage|enable|turn on) (?:my )?reminders?|reminders?|como funcionan (?:los |mis )?recordatorios?|recordatorios?)[?.!\s]*$/.test(text.trim().replace(/^[¿¡]+/, "")))) return "calendarReminders";
  if (calendar) {
    if (/\b(privacy|sharing|share|permissions?|who can (?:see|view)|privacidad|compart\w*|permisos?|quien (?:puede )?ver)\b/.test(text)) return "calendarSharing";
    if (/\b(edit\w*|chang\w*|delet\w*|remov\w*|cambi\w*|elimin\w*|borr\w*)\b/.test(text)) return "calendarManage";
    if (/\b(birthday\w*|cumpleanos)\b/.test(text)) return "calendarBirthday";
    if (/\b(anniversar\w*|aniversario\w*|milestone\w*|acontecimiento\w*)\b/.test(text)) return "calendarAnniversary";
    if (/\b(add\w*|creat\w*|anad\w*|agreg\w*|cre\w*)\b/.test(text)) return "calendarEvent";
    return "familyCalendar";
  }
  if (/\b(email preferences|preferencias de correo|notification\w*|notificacion\w*)\b/.test(text)) {
    if (/\b(preference\w*|settings|setting|preferencia\w*|ajustes|configuracion|email preferences|preferencias de correo)\b/.test(text)) return "notificationPreferences";
    return "familyActivity";
  }
  if (/\b(family feed|actividad familiar)\b/.test(text)) return "familyActivity";
  if (/\b(privacy settings|account privacy|profile privacy|profile visibility|who can (?:see|view) my profile|configuracion de privacidad|ajustes de privacidad|privacidad (?:de (?:mi |la )?)?(?:cuenta|perfil)|visibilidad (?:de (?:mi |el )?)?perfil|quien puede ver mi perfil)\b/.test(text) &&
      !/\b(moment\w*|momento\w*|family|familia|tree|arbol)\b/.test(text)) return "legacyPrivacy";
  if (/\b(family|familia|familiar(?:es)?)\b/.test(text) &&
      /\b(privacy|private|visibility|permissions?|who can (see|view)|privacidad|privad\w*|visibilidad|permisos?|quien (puede )?ver)\b/.test(text)) return "familyPrivacy";
  if (/\b(connected lives|family connections?|conexion(?:es)? familiar(?:es)?)\b/.test(text) &&
      /\b(edit\w*|chang\w*|manag\w*|updat\w*|remov\w*|cambi\w*|administr\w*|gestion\w*|elimin\w*)\b/.test(text)) return "familyConnections";
  if (/\b(connected lives|conexiones familiares|family relationships?|relaciones familiares|relationship (?:labels?|types?)|tipos? de relacion)\b/.test(text) &&
      !/\b(share|sharing|send|compart\w*|envi\w*|moment\w*|momento\w*)\b/.test(text)) return "connectionsOverview";
  const tree = /\b(legacy tree|family tree|family placeholder\w*|arbol (?:genealogico|familiar|de (?:mi )?legado)|familiar(?:es)? sin cuenta)\b/.test(text);
  if (tree || /\b(add|anad\w*|agreg\w*) (a |un |una )?(family member|familiar)\b/.test(text)) {
    if (/\b(add\w*|anad\w*|agreg\w*|placeholder\w*|sin cuenta)\b/.test(text)) return "treeAdd";
    if (/\b(edit\w*|chang\w*|manag\w*|updat\w*|date\w*|connection\w*|cambi\w*|administr\w*|gestion\w*|fecha\w*|conexi\w*)\b/.test(text)) return "treeEdit";
    return "legacyTree";
  }
  if (/\b(membership|subscription|plan|membresia|suscripcion)\b/.test(text) &&
      /\b(expir\w*|end\w*|cancel\w*|downgrad\w*|laps\w*|termin\w*|venc\w*|caduc\w*)\b/.test(text)) return "membershipExpiry";
  if (/\b(legacy controls|controles de legado)\b/.test(text) ||
      (/\b(legacy|legado)\b/.test(text) && /\b(privacy|private|visibility|who can (see|view|access)|privacidad|privad\w*|visibilidad|quien (puede )?(ver|acceder))\b/.test(text))) return "legacyPrivacy";
  if (/\b(my legacy|mi legado)\b/.test(text) &&
      /\b(content|preserv\w*|memor\w*|manage|create|contenido|conserv\w*|recuerdo\w*|administr\w*|cre\w*)\b/.test(text)) return "legacyContent";
  if (/\blegacy forever\b/.test(text)) return "forever";
  if (/\b(membership|member\s*ship|subscription|plan actual|membresia|suscripcion)\b/.test(text)) return "membership";
  if (/\b(language|idioma|espanol|spanish|ingles|english)\b/.test(text)) return "language";
  if (/\b(display name|my name|nombre visible|mi nombre|nombre de perfil)\b/.test(text)) return "name";
  const otherFeature = /\b(profile|perfil|family tree|legacy tree|arbol genealogico|calendar|calendario|honored lives)\b/.test(text);
  const cannotOpenUntil = /\bcannot open until\b/.test(text) ||
    pathname.startsWith("/cannot-open-until") || pathname.startsWith("/create-moment/cannot-open-until");
  if (!otherFeature && !cannotOpenUntil) {
    if (/\b(unmute\w*|desilenci\w*|dej\w* de silenciar|volver a mostrar|show (their |this person's )?content again)\b/.test(text)) return "unmuteContributor";
    if (/\b(mute\w*|silenci\w*)\b/.test(text)) return "muteContributor";
    if (/\b(draft\w*|borrador\w*)\b/.test(text)) return "drafts";
    if (/\b(delete|deleting|remove|elimin\w*|borr\w*)\b/.test(text) && /\b(moment\w*|momento\w*|memory|recuerdo\w*)\b/.test(text)) {
      return /\b(shared|compartid\w*)\b/.test(text) ? "deleteMoment" : "deleteOwnMoment";
    }
    if (/\b(edit\w*|chang\w*|modify|cambi\w*|modific\w*)\b/.test(text) && /\b(moment\w*|momento\w*|memory|recuerdo\w*)\b/.test(text)) {
      return /\b(personal)\b/.test(text) ? "editPersonalMoment" : "editMoment";
    }
    if (/\bmoments for us\b/.test(text)) return "momentsForUs";
    if (/\b(where|find|see|donde|encontr\w*|veo|ver)\b.*\b(moment\w*|momento\w*|memories|recuerdos?)\b/.test(text)) {
      return /\b(shared moments?|momentos? compartidos?)\b/.test(text) ? "sharedMoments" : "moments";
    }
    if (/\b(personal moments?|momentos? personal(?:es)?)\b/.test(text) && /\b(share|send|compart\w*|envi\w*)\b/.test(text)) return "connectedSharing";
    if (/\b(privacy|private|audience|visibility|privacidad|privado|publico|audiencia)\b/.test(text) ||
        (/\b(share|sharing|send|compart\w*|envi\w*)\b/.test(text) && /\b(family|familia)\b/.test(text))) return "audience";
    if (/\b(share|sharing|send|compart\w*|envi\w*)\b/.test(text) && /\b(connected lives?|connection\w*|conexi\w*)\b/.test(text)) {
      return /\b(shared moment|momento compartido)\b/.test(text) ? "audience" : "connectedSharing";
    }
    const momentAction = /\b(add\w*|upload\w*|record\w*|attach\w*|create\w*|share\w*|moment\w*|anad\w*|agreg\w*|sub\w*|grab\w*|adjunt\w*|cre\w*|compart\w*|momento\w*)\b/.test(text);
    if (momentAction && /\b(photo\w*|picture\w*|image\w*|foto\w*|imagen\w*)\b/.test(text)) return "photo";
    if (momentAction && /\b(video\w*)\b/.test(text)) return "video";
    if (momentAction && /\b(audio|recording|voice|grabacion|grabaciones|voz)\b/.test(text)) return "audio";
    if (/\b(caption\w*|description\w*|story|written message|subtitulo\w*|descripcion\w*|historia|mensaje escrito)\b/.test(text) &&
        (momentAction || /\b(write|writing|escrib\w*)\b/.test(text))) return "story";
    if (/\b(create|make|publish|share|cre(?:ar|o|amos|a|an)|public(?:ar|o|amos|a|an)|compart(?:ir|o|imos|es|en|a|an))\b/.test(text) && /\b(shared moments?|momentos? compartidos?)\b/.test(text)) return "createSharedMoment";
    if (/\b(shared moments?|momentos? compartidos?)\b/.test(text)) return "sharedMoments";
  }
  if (/\b(where|find|see|donde|encontr\w*|ver)\b.*\b(personal moments?|momentos? personal(?:es)?)\b/.test(text)) return "moments";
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
    if (pathname.startsWith("/family-calendar")) return "familyCalendar";
    if (pathname.startsWith("/connected-lives")) return "connectionsOverview";
    if (pathname.startsWith("/email-preferences")) return "notificationPreferences";
    if (pathname.startsWith("/legacy-tree")) return "legacyTree";
    if (pathname.startsWith("/honored-lives")) return "honoredManage";
    if (pathname.startsWith("/cannot-open-until/inbox")) return "capsuleAccess";
    if (pathname.startsWith("/cannot-open-until")) return "capsuleManage";
    if (pathname.startsWith("/create-moment/cannot-open-until")) return "capsuleCreate";
    if (pathname.startsWith("/legacy-controls")) return "legacyPrivacy";
    if (pathname.startsWith("/my-profile/membership")) return "membership";
    if (pathname.startsWith("/my-profile/setup")) return "profileSetup";
    if (pathname.startsWith("/my-profile")) return "profile";
    if (pathname.startsWith("/create-moment/personal")) return "personal";
    if (pathname.startsWith("/create-moment/shared")) return "createSharedMoment";
    if (pathname === "/moments") return "sharedMoments";
    if (pathname === "/moments-for-us") return "momentsForUs";
    if (pathname === "/drafts") return "drafts";
    if (pathname.startsWith("/personal-moments")) return "moments";
    if (pathname === "/dashboard") return "dashboard";
  }
  return null;
}
