import type { Language } from "@/lib/language";

type Block = { text: string } | { heading: string } | { items: string[] };
type Section = { title: string; blocks: Block[] };
export type PolicyPageContent = { title: string; updated?: string; sections: Section[]; closing: string };
type PolicyPages = { privacy: PolicyPageContent; terms: PolicyPageContent; support: PolicyPageContent };

export const supportEmail = "neversaygoodbye.life@yahoo.com";

export const policyPages: Record<Language, PolicyPages> = {
  en: {
    privacy: {
      title: "Privacy Policy", updated: "Last Updated: December 2026",
      sections: [
        { title: "Your Memories Belong to You", blocks: [
          { text: "At Never Say Goodbye (NSG), we believe family memories, personal stories, photographs, videos, and messages deserve to be treated with care and respect." },
          { text: "This Privacy Policy explains what information we collect, how it is used, and the choices available to you." },
        ] },
        { title: "Information We Collect", blocks: [
          { heading: "Information You Provide" },
          { text: "When creating and using an NSG account, you may provide:" },
          { items: ["Name", "Email address", "Profile information", "Photos", "Videos", "Messages", "Stories", "Family relationships", "Calendar events", "Legacy information", "Other content you choose to share"] },
          { heading: "Information Collected Automatically" },
          { text: "To help maintain and improve NSG, we may collect:" },
          { items: ["Device information", "Browser information", "General analytics", "Site activity information", "Usage statistics"] },
          { text: "This information helps us improve performance, reliability, and security." },
        ] },
        { title: "How We Use Information", blocks: [
          { text: "Information may be used to:" },
          { items: ["Provide NSG services", "Maintain user accounts", "Deliver family content", "Preserve memories and legacy content", "Improve platform reliability", "Protect user accounts", "Respond to support requests", "Develop new features"] },
          { text: "We do not sell personal memories, personal messages, photographs, videos, or family content." },
        ] },
        { title: "Data Retention", blocks: [
          { text: "Never Say Goodbye retains information for as long as necessary to provide services, maintain account functionality, preserve content according to user settings, comply with legal obligations, resolve disputes, and enforce platform policies." },
          { text: "Retention periods may vary depending on the type of content, account activity, legal requirements, security considerations, and user actions." },
          { text: "When content is no longer required for these purposes, it may be deleted, anonymized, or securely removed from NSG systems." },
        ] },
        { title: "Third-Party Service Providers", blocks: [
          { text: "NSG may use trusted third-party providers to help operate and improve the platform." },
          { text: "These providers may assist with services such as:" },
          { items: ["Website hosting", "Database hosting", "Payment processing", "Analytics", "Security and fraud prevention", "Email delivery", "Customer support tools"] },
          { text: "These providers are permitted to access information only as necessary to perform services on behalf of NSG and are expected to maintain appropriate safeguards for user information." },
        ] },
        { title: "Content Visibility", blocks: [
          { text: "You control who may access your content." },
          { text: "Visibility settings may allow content to be shared with:" },
          { items: ["Only you", "Selected individuals", "Family members", "Other audiences specifically chosen by you"] },
        ] },
        { title: "Account Deletion", blocks: [
          { text: "Users may request deletion of their account directly through NSG." },
          { text: "When an account is deleted:" },
          { items: ["Personal account access is removed.", "Applicable personal data is removed according to NSG policies and legal requirements.", "Certain information may be retained when required by law, security obligations, fraud prevention requirements, or business record retention requirements."] },
        ] },
        { title: "Account Deletion Timeline", blocks: [
          { text: "When an account deletion request is submitted, account access may be disabled before permanent removal is completed." },
          { text: "Permanent deletion is generally completed within 30 days of a validated deletion request, although certain information may be retained longer when required for legal compliance, security investigations, fraud prevention, financial record retention, or other legitimate business obligations." },
          { text: "Where applicable, NSG may provide confirmation that deletion has been completed." },
        ] },
        { title: "Recipient-Owned Content", blocks: [
          { text: "Certain content intentionally shared or delivered to other users may remain accessible to those recipients after the sender's account has been deleted." },
          { text: "Examples may include gifted memories, delivered messages, family contributions, commemorative content, Honored Lives contributions, Cannot Open Until deliveries, or other recipient-accessible content that has already been provided to another user." },
          { text: "This content remains subject to platform policies, recipient permissions, and applicable legal requirements." },
          { text: "NSG does not sell personal memories, personal messages, photographs, videos, or family content." },
        ] },
        { title: "Withdrawing Consent", blocks: [
          { text: "Users may withdraw consent for the ongoing processing of their information by discontinuing use of the platform and requesting account deletion when applicable." },
          { text: "Users may also update account settings, remove content they have created, modify privacy settings, or contact support regarding privacy-related concerns." },
          { text: `Questions regarding privacy rights or data practices may be submitted through the Contact & Support page or by contacting: ${supportEmail}` },
        ] },
        { title: "Security", blocks: [{ text: "We take reasonable measures to help protect user information and account data. However, no internet-based system can guarantee absolute security." }] },
        { title: "Children's Privacy", blocks: [{ text: "NSG is designed to help families preserve memories across generations. Parents and guardians remain responsible for supervising any activity involving minors." }] },
        { title: "Updates", blocks: [{ text: "This Privacy Policy may be updated from time to time. Material changes will be reflected by updating the date shown above." }] },
        { title: "Contact", blocks: [{ text: "Questions regarding privacy may be directed through the NSG Contact & Support page." }] },
      ],
      closing: "Built for Family. Not for Followers.",
    },
    terms: {
      title: "Terms of Service", updated: "Last Updated: December 2026",
      sections: [
        { title: "Welcome to Never Say Goodbye", blocks: [
          { text: "Never Say Goodbye (NSG) is a Family Media™ platform designed to help individuals and families preserve memories, maintain connections, and build meaningful legacies." },
          { text: "By creating or using an account, you agree to these Terms of Service." },
        ] },
        { title: "Your Account", blocks: [
          { text: "You are responsible for:" },
          { items: ["Maintaining account security", "Protecting login credentials", "Keeping account information accurate", "Activities performed through your account"] },
        ] },
        { title: "Your Content", blocks: [
          { text: "You retain ownership of content you create and upload to NSG." },
          { text: "This includes:" },
          { items: ["Photos", "Videos", "Messages", "Stories", "Calendar entries", "Honored Lives content", "Family memories", "Legacy information"] },
          { text: "You grant NSG permission to store, display, and process content as necessary to provide platform services." },
        ] },
        { title: "Respectful Use", blocks: [
          { text: "Users may not:" },
          { items: ["Violate laws", "Harass others", "Upload malicious software", "Attempt unauthorized access", "Interfere with platform operations", "Misrepresent identity", "Abuse platform features"] },
        ] },
        { title: "Memberships", blocks: [
          { text: "Certain features may require paid memberships." },
          { text: "Membership benefits, pricing, and eligibility may change over time." },
          { text: "Existing memberships remain subject to their applicable terms at the time granted or purchased." },
        ] },
        { title: "Legacy Features", blocks: [
          { text: "Certain legacy-related services, successor designations, family relationships, future-delivery content, and memorial features may include additional feature-specific requirements." },
          { text: "NSG reserves the right to modify, improve, or retire features as the platform evolves." },
        ] },
        { title: "Availability", blocks: [{ text: "We strive to keep NSG available and reliable. However, uninterrupted operation cannot be guaranteed." }] },
        { title: "Account Suspension", blocks: [{ text: "Accounts may be restricted or removed when these Terms are violated or when necessary to protect the platform or its users." }] },
        { title: "Account Deletion", blocks: [
          { text: "Users may initiate account deletion through available account management tools." },
          { text: "Deletion requests remain subject to applicable legal, security, and record-retention requirements." },
        ] },
        { title: "Changes", blocks: [
          { text: "NSG may periodically update these Terms of Service." },
          { text: "Continued use of the platform after changes become effective constitutes acceptance of the revised Terms." },
        ] },
        { title: "Contact", blocks: [{ text: "Questions regarding these Terms may be submitted through the Contact & Support page." }] },
      ],
      closing: "Built for Family. Not for Followers.",
    },
    support: {
      title: "Contact & Support",
      sections: [
        { title: "We're Here to Help", blocks: [
          { text: "If you have questions, need assistance, encounter a problem, or simply want to share feedback, we'd love to hear from you." },
          { text: "Never Say Goodbye was created for families, and we believe support should feel personal, respectful, and helpful." },
        ] },
        { title: "Common Reasons People Contact Us", blocks: [
          { heading: "Account Assistance" }, { text: "Help with:" },
          { items: ["Login issues", "Account access", "Membership questions", "Profile settings", "Theme preferences", "Account deletion requests"] },
          { heading: "Technical Support" }, { text: "Help with:" },
          { items: ["Upload problems", "Missing content", "Site performance issues", "Calendar questions", "Legacy feature questions", "Honored Lives questions"] },
        ] },
        { title: "Feedback & Suggestions", blocks: [
          { text: "Many improvements to NSG begin with community feedback." },
          { text: "If you have ideas that could help families stay connected, preserve memories, or improve the NSG experience, we'd love to hear them." },
        ] },
        { title: "Before Contacting Support", blocks: [
          { text: "Please include:" },
          { items: ["Your account email address", "A description of the issue", "Steps that led to the problem", "Screenshots if available", "Your device type"] },
          { text: "This helps us respond more quickly." },
          { text: "Please do not send your password." },
        ] },
        { title: "Response Times", blocks: [{ text: "We make every effort to respond as quickly as possible. Response times may vary depending on support volume and the nature of the request." }] },
        { title: "Contact Us", blocks: [
          { text: `For general support, technical support, billing inquiries, account assistance, complaints, privacy inquiries, and Terms questions, email ${supportEmail}.` },
          { text: "Thank you for being part of the Never Say Goodbye community." },
        ] },
      ],
      closing: "Built for Family. Not for Followers.",
    },
  },
  es: {
    privacy: {
      title: "Política de privacidad", updated: "Última actualización: diciembre de 2026",
      sections: [
        { title: "Tus recuerdos te pertenecen", blocks: [
          { text: "En Never Say Goodbye (NSG), creemos que los recuerdos familiares, las historias personales, las fotografías, los videos y los mensajes merecen ser tratados con cuidado y respeto." },
          { text: "Esta política de privacidad explica qué información recopilamos, cómo la usamos y qué opciones tienes." },
        ] },
        { title: "Información que recopilamos", blocks: [
          { heading: "Información que proporcionas" }, { text: "Al crear y usar una cuenta de NSG, puedes proporcionar:" },
          { items: ["Nombre", "Dirección de correo electrónico", "Información del perfil", "Fotos", "Videos", "Mensajes", "Historias", "Relaciones familiares", "Eventos del calendario", "Información de legado", "Otro contenido que decidas compartir"] },
          { heading: "Información recopilada automáticamente" }, { text: "Para ayudar a mantener y mejorar NSG, podemos recopilar:" },
          { items: ["Información del dispositivo", "Información del navegador", "Análisis generales", "Información sobre la actividad en el sitio", "Estadísticas de uso"] },
          { text: "Esta información nos ayuda a mejorar el rendimiento, la confiabilidad y la seguridad." },
        ] },
        { title: "Cómo usamos la información", blocks: [
          { text: "La información puede usarse para:" },
          { items: ["Prestar los servicios de NSG", "Mantener las cuentas de usuario", "Entregar contenido familiar", "Conservar recuerdos y contenido de legado", "Mejorar la confiabilidad de la plataforma", "Proteger las cuentas", "Responder solicitudes de asistencia", "Desarrollar nuevas funciones"] },
          { text: "No vendemos recuerdos personales, mensajes personales, fotografías, videos ni contenido familiar." },
        ] },
        { title: "Conservación de datos", blocks: [
          { text: "Never Say Goodbye conserva la información durante el tiempo necesario para prestar los servicios, mantener el funcionamiento de las cuentas, conservar el contenido de acuerdo con la configuración del usuario, cumplir las obligaciones legales, resolver disputas y hacer cumplir las políticas de la plataforma." },
          { text: "Los períodos de conservación pueden variar según el tipo de contenido, la actividad de la cuenta, los requisitos legales, las consideraciones de seguridad y las acciones del usuario." },
          { text: "Cuando el contenido ya no sea necesario para estos fines, podrá eliminarse, anonimizarse o retirarse de forma segura de los sistemas de NSG." },
        ] },
        { title: "Proveedores de servicios externos", blocks: [
          { text: "NSG puede utilizar proveedores externos de confianza para ayudar a operar y mejorar la plataforma." },
          { text: "Estos proveedores pueden ayudar con servicios como:" },
          { items: ["Alojamiento del sitio web", "Alojamiento de bases de datos", "Procesamiento de pagos", "Análisis", "Seguridad y prevención del fraude", "Envío de correos electrónicos", "Herramientas de atención al cliente"] },
          { text: "Estos proveedores solo pueden acceder a la información en la medida necesaria para prestar servicios en nombre de NSG y se espera que mantengan las medidas de protección adecuadas para la información de los usuarios." },
        ] },
        { title: "Visibilidad del contenido", blocks: [
          { text: "Tú controlas quién puede acceder a tu contenido." },
          { text: "La configuración de visibilidad puede permitir que el contenido se comparta con:" },
          { items: ["Solo tú", "Personas seleccionadas", "Familiares", "Otros públicos que elijas específicamente"] },
        ] },
        { title: "Eliminación de la cuenta", blocks: [
          { text: "Los usuarios pueden solicitar la eliminación de su cuenta directamente a través de NSG." },
          { text: "Cuando se elimina una cuenta:" },
          { items: ["Se elimina el acceso a la cuenta personal.", "Los datos personales correspondientes se eliminan de acuerdo con las políticas de NSG y los requisitos legales.", "Cierta información puede conservarse cuando lo exijan la ley, las obligaciones de seguridad, la prevención del fraude o los requisitos de conservación de registros comerciales."] },
        ] },
        { title: "Plazo de eliminación de la cuenta", blocks: [
          { text: "Cuando se presenta una solicitud de eliminación de cuenta, el acceso a la cuenta puede desactivarse antes de que se complete la eliminación permanente." },
          { text: "Por lo general, la eliminación permanente se completa en un plazo de 30 días a partir de una solicitud de eliminación validada, aunque cierta información puede conservarse durante más tiempo cuando sea necesario para cumplir requisitos legales, realizar investigaciones de seguridad, prevenir el fraude, conservar registros financieros o cumplir otras obligaciones comerciales legítimas." },
          { text: "Cuando corresponda, NSG puede confirmar que la eliminación se ha completado." },
        ] },
        { title: "Contenido perteneciente a los destinatarios", blocks: [
          { text: "Cierto contenido compartido o entregado intencionalmente a otros usuarios puede seguir siendo accesible para esos destinatarios después de que se haya eliminado la cuenta del remitente." },
          { text: "Algunos ejemplos son los recuerdos regalados, los mensajes entregados, las contribuciones familiares, el contenido conmemorativo, las contribuciones a Honored Lives, las entregas de Cannot Open Until u otro contenido accesible para destinatarios que ya se haya proporcionado a otro usuario." },
          { text: "Este contenido sigue sujeto a las políticas de la plataforma, los permisos de los destinatarios y los requisitos legales aplicables." },
          { text: "NSG no vende recuerdos personales, mensajes personales, fotografías, videos ni contenido familiar." },
        ] },
        { title: "Retirar el consentimiento", blocks: [
          { text: "Los usuarios pueden retirar su consentimiento para el procesamiento continuo de su información dejando de usar la plataforma y solicitando la eliminación de su cuenta cuando corresponda." },
          { text: "Los usuarios también pueden actualizar la configuración de su cuenta, eliminar el contenido que hayan creado, modificar su configuración de privacidad o comunicarse con asistencia sobre inquietudes relacionadas con la privacidad." },
          { text: `Las preguntas sobre los derechos de privacidad o las prácticas de datos pueden enviarse a través de la página de Contacto y asistencia o al correo: ${supportEmail}` },
        ] },
        { title: "Seguridad", blocks: [{ text: "Tomamos medidas razonables para ayudar a proteger la información de los usuarios y los datos de las cuentas. Sin embargo, ningún sistema basado en internet puede garantizar una seguridad absoluta." }] },
        { title: "Privacidad de menores", blocks: [{ text: "NSG está diseñado para ayudar a las familias a conservar recuerdos a través de las generaciones. Los padres y tutores siguen siendo responsables de supervisar toda actividad que involucre a menores." }] },
        { title: "Actualizaciones", blocks: [{ text: "Esta política de privacidad puede actualizarse periódicamente. Los cambios importantes se reflejarán mediante la actualización de la fecha indicada arriba." }] },
        { title: "Contacto", blocks: [{ text: "Las preguntas sobre privacidad pueden dirigirse a través de la página de Contacto y asistencia de NSG." }] },
      ],
      closing: "Creado para la familia. No para los seguidores.",
    },
    terms: {
      title: "Términos de servicio", updated: "Última actualización: diciembre de 2026",
      sections: [
        { title: "Bienvenido a Never Say Goodbye", blocks: [
          { text: "Never Say Goodbye (NSG) es una plataforma Family Media™ diseñada para ayudar a las personas y familias a conservar recuerdos, mantener conexiones y construir legados significativos." },
          { text: "Al crear o usar una cuenta, aceptas estos términos de servicio." },
        ] },
        { title: "Tu cuenta", blocks: [
          { text: "Eres responsable de:" },
          { items: ["Mantener la seguridad de la cuenta", "Proteger las credenciales de acceso", "Mantener actualizada la información de la cuenta", "Las actividades realizadas a través de tu cuenta"] },
        ] },
        { title: "Tu contenido", blocks: [
          { text: "Conservas la propiedad del contenido que creas y subes a NSG." }, { text: "Esto incluye:" },
          { items: ["Fotos", "Videos", "Mensajes", "Historias", "Entradas del calendario", "Contenido de Honored Lives", "Recuerdos familiares", "Información de legado"] },
          { text: "Concedes a NSG permiso para almacenar, mostrar y procesar el contenido según sea necesario para prestar los servicios de la plataforma." },
        ] },
        { title: "Uso respetuoso", blocks: [
          { text: "Los usuarios no pueden:" },
          { items: ["Violar las leyes", "Acosar a otras personas", "Subir software malicioso", "Intentar obtener acceso no autorizado", "Interferir con el funcionamiento de la plataforma", "Falsear su identidad", "Abusar de las funciones de la plataforma"] },
        ] },
        { title: "Membresías", blocks: [
          { text: "Algunas funciones pueden requerir membresías de pago." },
          { text: "Los beneficios, precios y requisitos de las membresías pueden cambiar con el tiempo." },
          { text: "Las membresías existentes siguen sujetas a los términos aplicables en el momento en que se concedieron o compraron." },
        ] },
        { title: "Funciones de legado", blocks: [
          { text: "Algunos servicios de legado, designaciones de sucesores, relaciones familiares, contenido de entrega futura y funciones conmemorativas pueden incluir requisitos adicionales específicos." },
          { text: "NSG se reserva el derecho de modificar, mejorar o retirar funciones a medida que evoluciona la plataforma." },
        ] },
        { title: "Disponibilidad", blocks: [{ text: "Nos esforzamos por mantener NSG disponible y confiable. Sin embargo, no se puede garantizar un funcionamiento ininterrumpido." }] },
        { title: "Suspensión de cuentas", blocks: [{ text: "Las cuentas pueden restringirse o eliminarse cuando se infrinjan estos términos o cuando sea necesario para proteger la plataforma o a sus usuarios." }] },
        { title: "Eliminación de la cuenta", blocks: [
          { text: "Los usuarios pueden iniciar la eliminación de su cuenta mediante las herramientas de administración disponibles." },
          { text: "Las solicitudes de eliminación siguen sujetas a los requisitos legales, de seguridad y de conservación de registros aplicables." },
        ] },
        { title: "Cambios", blocks: [
          { text: "NSG puede actualizar periódicamente estos términos de servicio." },
          { text: "El uso continuado de la plataforma después de que entren en vigor los cambios constituye la aceptación de los términos revisados." },
        ] },
        { title: "Contacto", blocks: [{ text: "Las preguntas sobre estos términos pueden enviarse a través de la página de Contacto y asistencia." }] },
      ],
      closing: "Creado para la familia. No para los seguidores.",
    },
    support: {
      title: "Contacto y asistencia",
      sections: [
        { title: "Estamos aquí para ayudarte", blocks: [
          { text: "Si tienes preguntas, necesitas ayuda, encuentras un problema o simplemente quieres compartir tus comentarios, nos encantará saber de ti." },
          { text: "Never Say Goodbye fue creado para las familias y creemos que la asistencia debe ser personal, respetuosa y útil." },
        ] },
        { title: "Motivos habituales para contactarnos", blocks: [
          { heading: "Ayuda con la cuenta" }, { text: "Ayuda con:" },
          { items: ["Problemas para iniciar sesión", "Acceso a la cuenta", "Preguntas sobre membresías", "Configuración del perfil", "Preferencias de tema", "Solicitudes de eliminación de cuenta"] },
          { heading: "Asistencia técnica" }, { text: "Ayuda con:" },
          { items: ["Problemas de carga", "Contenido que falta", "Problemas de rendimiento del sitio", "Preguntas sobre el calendario", "Preguntas sobre funciones de legado", "Preguntas sobre Honored Lives"] },
        ] },
        { title: "Comentarios y sugerencias", blocks: [
          { text: "Muchas mejoras de NSG comienzan con los comentarios de la comunidad." },
          { text: "Si tienes ideas que puedan ayudar a las familias a mantenerse conectadas, conservar recuerdos o mejorar la experiencia de NSG, nos encantará escucharlas." },
        ] },
        { title: "Antes de contactar a asistencia", blocks: [
          { text: "Incluye lo siguiente:" },
          { items: ["El correo electrónico de tu cuenta", "Una descripción del problema", "Los pasos que llevaron al problema", "Capturas de pantalla, si están disponibles", "El tipo de dispositivo"] },
          { text: "Esto nos ayuda a responder con mayor rapidez." },
          { text: "No envíes tu contraseña." },
        ] },
        { title: "Tiempo de respuesta", blocks: [{ text: "Hacemos todo lo posible por responder lo antes posible. Los tiempos de respuesta pueden variar según el volumen de solicitudes y la naturaleza de cada caso." }] },
        { title: "Contáctanos", blocks: [
          { text: `Para asistencia general o técnica, consultas de facturación, ayuda con la cuenta, quejas y preguntas sobre privacidad o términos, escribe a ${supportEmail}.` },
          { text: "Gracias por ser parte de la comunidad Never Say Goodbye." },
        ] },
      ],
      closing: "Creado para la familia. No para los seguidores.",
    },
  },
};
