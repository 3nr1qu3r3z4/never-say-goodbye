export const spanishGuides = [
  {
    id: "getting-started", title: "Primeros pasos", screenshot: "Configuración de cuenta y perfil", link: "Crear una cuenta",
    questions: [
      { question: "¿Cómo creo una cuenta?", steps: [
        "Elige Create Your Legacy, introduce los datos de tu cuenta y elige un nombre de perfil.",
        "Elige la visibilidad de tu perfil, selecciona Free Legacy, acepta los acuerdos requeridos y crea tu cuenta.",
      ] },
      { question: "¿Cómo completo mi perfil y elijo su visibilidad?", steps: [
        "Desde My Legacy, abre My Profile y elige View Profile. Actualiza tus datos en My Profile y elige Save Profile.",
        "Para añadir o cambiar tu foto, elige Upload Profile Photo en My Profile. Arrastra y ajusta el zoom para recortar el cuadrado; después elige Save Photo.",
        "Abre My Profile → Legacy Controls™ para cambiar la visibilidad del perfil y la información que compartes. Guarda los cambios.",
      ] },
      { question: "¿Cuál es la diferencia entre visible en búsquedas y oculto?", answer: "Los perfiles Searchable Only y Public pueden aparecer en Search; el perfil y contenido mostrados siguen dependiendo de la configuración de visibilidad. Los perfiles Private están ocultos en Search. Puedes cambiar esta opción más adelante en Legacy Controls™." },
      { question: "¿Cómo elijo mi página de inicio?", answer: "En Legacy Controls™, elige Moments for Us™, My Legacy™ o Family Tree™ en Default Start Page y guarda los cambios. La elección se aplica al iniciar sesión y no cambia el acceso al contenido. Si Moments for Us™ no está disponible, se abre My Legacy™ hasta que esté disponible." },
    ],
  },
  {
    id: "connected-lives", title: "Connected Lives™", screenshot: "Encontrar y conectar con alguien", link: "Abrir Connected Lives™",
    questions: [
      { question: "¿Qué son Connected Lives™?", answer: "Connected Lives™ son conexiones aceptadas con familiares, amistades y otras personas importantes para ti. Conectarse no añade automáticamente a alguien a un Legacy Tree™." },
      { question: "¿Cómo envío o acepto una solicitud?", steps: [
        "Desde My Legacy, abre Connected Lives™ y elige Find A Moment Maker. Busca por nombre, abre un perfil y elige Add To Connected Lives™.",
        "Para responder a una solicitud, abre Connected Lives™ y busca Pending Connection Requests en la parte superior. Elige una relación antes de aceptar o rechaza la solicitud.",
      ] },
      { question: "¿Por qué no encuentro a alguien?", answer: "Comprueba su nombre de perfil y pregunta si su perfil es Searchable Only o Public. Los perfiles Private no aparecen en Search. Una persona debe tener una cuenta para recibir una solicitud de conexión." },
    ],
  },
  {
    id: "legacy-tree", title: "Legacy Tree™", screenshot: "Añadir un familiar a un árbol", link: "Abrir Legacy Tree™",
    questions: [
      { question: "¿Cómo creo un árbol y añado familiares?", steps: [
        "Abre Legacy Tree™ desde My Legacy. Si no perteneces a un árbol, elige Create My Legacy Tree.",
        "Elige Add Family Member. Si perteneces a varios árboles, elige uno y después selecciona el familiar con quien se relaciona esta persona.",
        "Elige la relación, introduce su nombre y apellido e indica si ya tiene una cuenta. Busca y selecciona un Moment Maker visible en búsquedas, crea un Family Placeholder™ o elige Future Moment Maker™.",
        "Para una cuenta existente o un Future Moment Maker™, elige Add Family Member. Para un marcador, añade años y notas opcionales y elige Add Family Member, o elige Skip and Add.",
      ] },
      { question: "¿Cómo se muestran las relaciones familiares?", answer: "Las relaciones reconocidas, como madre o padre, hijo o hija, o cónyuge, sitúan a las personas en generaciones relativas al familiar seleccionado. Las relaciones que no pueden ubicarse aparecen en Relationships to review. Añadir a alguien a un árbol no crea una conexión de Connected Lives™." },
      { question: "¿Están disponibles los Family Placeholders?", answer: "Sí. Puedes añadir un Family Placeholder™ con nombre y relación, además de años y notas opcionales. Los marcadores no son cuentas: no pueden iniciar sesión ni recibir notificaciones. Más adelante podrían añadirse otras funciones." },
      { question: "¿Cómo exporto un árbol familiar en PDF?", answer: "Los miembros del árbol pueden elegir Print Tree y, opcionalmente, incluir etiquetas de relación antes de crear el PDF. El título usa el apellido del propietario solo cuando aparece en su nombre de perfil. Los años de nacimiento solo aparecen cuando se conoce el año de fallecimiento." },
      { question: "¿Cómo aparecen los acontecimientos familiares en el calendario?", answer: "Añade acontecimientos en un Legacy Tree™. Al guardarlos se comparten con ese árbol y aparecen automáticamente en el Family Calendar™ de su propietario. Los titulares de cuentas administran sus propios acontecimientos y pueden permitir que propietarios y administradores del árbol los administren; estos también pueden administrar los de marcadores y Honored Lives™. Las fechas sin día conocido aparecen por separado, sin inventar un día. Se respetan las opciones existentes para compartir fechas familiares." },
    ],
  },
  {
    id: "honored-lives", title: "Honored Lives™", screenshot: "Crear un Honored Life", link: "Abrir Honored Lives™",
    questions: [
      { question: "¿Qué es un Honored Life™ y cómo lo creo?", steps: [
        "Un Honored Life conserva la historia de un ser querido dentro de un Legacy Tree™ y es visible para los miembros de ese árbol.",
        "El propietario o administrador de un árbol puede abrir Honored Lives™, elegir un árbol y un marcador existente o crear uno nuevo, y añadir nombre, relación, fechas opcionales, historia breve y foto.",
      ] },
      { question: "¿Puedo añadir videos o invitar a la familia a contribuir?", answer: "Actualmente, un Honored Life admite una foto de perfil opcional y una historia breve, pero no la carga de videos ni permisos de contribución. Los familiares pueden verlo cuando pertenecen al árbol. Shared Moments son una forma independiente de compartir recuerdos y videos con una audiencia autorizada." },
    ],
  },
  {
    id: "creating-moments", title: "Crear momentos", screenshot: "Crear y ver un Shared Moment", link: "Crear un momento",
    questions: [
      { question: "¿Cómo creo y publico un Shared Moment?", steps: [
        "Desde My Legacy, elige Create Moment → Shared Moment. Añade un título y una historia, mensaje escrito, foto, video o audio; puedes combinarlos.",
        "Para añadir archivos, selecciona Photo, Video o Audio y elige un archivo por cada tipo seleccionado. Espera a que se prepare o cargue, elige la audiencia y selecciona Publish Moment. También puedes guardar un borrador.",
      ] },
      { question: "¿Cómo edito o elimino un momento publicado?", steps: [
        "Abre Shared Moments desde My Legacy o desde un perfil de Moment Maker visible y selecciona el título o vista previa de un momento, o elige View Moment en su menú de tres puntos.",
        "Para editar tu propio Shared Moment, elige Edit Moment y actualiza el título, la historia o las etiquetas. La audiencia y los archivos no cambian.",
        "Para editar un Future Moment, abre su registro de Future Moment Maker™ y elige Edit Moment. Puedes actualizar el título, la historia y las etiquetas mientras el registro espera ser reclamado; después de reclamarlo, el contenido es de solo lectura.",
        "Para eliminar tu propio Shared Moment, abre su menú de tres puntos, elige Delete Moment y confirma. La eliminación es permanente.",
        "Para archivar, restaurar o eliminar permanentemente un momento completo, abre My Profile → Membership & Usage → Manage Content. Archivar oculta la historia y los archivos y los excluye del uso; restaurar los devuelve. La eliminación no se puede deshacer.",
      ] },
      { question: "¿Se pueden abrir y compartir todos los tipos de momentos?", answer: "Los Shared Moments pueden abrirse por su audiencia autorizada. Los momentos Cannot Open Until™ pueden abrirse por su destinatario en la fecha elegida; actualmente el acceso está limitado a cuentas aprobadas. El desbloqueo de Protected Moments y el acceso de destinatarios a momentos independientes de Future Moment Maker™ aún no están disponibles." },
    ],
  },
  {
    id: "photos-videos", title: "Historias, fotos, videos y audio", screenshot: "Añadir una historia, foto, video o audio", link: "Crear un Shared Moment",
    questions: [
      { question: "¿Qué fotos, videos y archivos de audio puedo cargar?", answer: "Las fotos de Shared Moments admiten JPG, JPEG, PNG, WEBP, HEIC y HEIF, hasta 20 MB antes de la optimización. Un Shared Moment puede contener un video MP4, MOV o M4V y un archivo de audio MP3, M4A o WAV, cada uno de hasta 100 MiB (104,857,600 bytes; aproximadamente 100 MB). La reproducción depende del navegador y del códec del archivo." },
      { question: "¿Por qué puede fallar una carga o reproducción?", answer: "Comprueba el formato, el tamaño del archivo y la conexión a internet e inténtalo de nuevo. Un video o audio compatible puede usar un códec que tu navegador no reproduce. Las selecciones antiguas que solo tenían nombre de archivo no se cargaron; vuelve a seleccionar el archivo original en un borrador. Los momentos publicados anteriormente solo con nombre de archivo deben volver a crearse." },
      { question: "¿Por qué un familiar no puede ver mis archivos?", answer: "Los archivos siguen la audiencia del Shared Moment. Connections Only requiere una conexión aceptada; Family Only requiere pertenecer al mismo Legacy Tree™. Private es solo para el autor. La visualización pública también depende de la configuración de visibilidad del perfil del autor y de sus Shared Moments públicos. Las fotos, videos y audio heredan estas mismas comprobaciones." },
    ],
  },
  {
    id: "moments-in-the-making", title: "Moments in the Making ❤️", screenshot: "Actividad reciente en My Legacy", link: "Abrir My Legacy",
    questions: [
      { question: "¿Qué es Moments in the Making?", answer: "Esta tarjeta de My Legacy muestra hasta cinco elementos recientes: Shared Moments accesibles de tus Connected Lives™ aceptados y personas de un Legacy Tree™ compartido, y Family Shout-Outs de tus árboles. Identifica fotos, videos, audio y mensajes escritos cargados cuando están presentes." },
      { question: "¿Cómo veo una actividad y por qué podría faltar alguna?", answer: "Elige View Moment o View Shout-Out en un elemento. Solo aparecen los elementos que estás autorizado a ver actualmente; la configuración de audiencia, la relación o pertenencia al árbol, la eliminación o el límite de cinco elementos pueden afectar lo que ves. No se incluyen borradores ni otros tipos de momentos." },
      { question: "¿Cómo funcionan los Family Shout-Outs?", answer: "Abre Family Feed™ desde cualquier parte de la experiencia con sesión iniciada, excepto perfiles públicos, páginas promocionales y ejemplos. Selecciona un Legacy Tree™ y comparte una nota breve de hasta 300 caracteres. Los miembros actuales de ese árbol pueden leer y compartir mensajes. Aún no se envían correos de shout-outs." },
      { question: "¿Cómo funcionan los Family Updates?", answer: "Elige un Upcoming Family Moment para ver las actualizaciones de su evento y publicar una nueva. Los miembros actuales de ese Legacy Tree™ también pueden encontrar y abrir actualizaciones en Family Feed™, incluidas las de otros árboles a los que pertenecen. Las actualizaciones permanecen con la fecha de ese evento y no se repiten en ocasiones posteriores." },
    ],
  },
];
