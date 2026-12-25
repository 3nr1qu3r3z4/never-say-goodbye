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
