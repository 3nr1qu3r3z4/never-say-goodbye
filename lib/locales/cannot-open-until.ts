import type { Language } from "@/lib/language";

type Messages = {
  ownerTitle: string; ownerDescription: string; ownerDetailTitle: string; ownerDetailDescription: string; ownerMoments: string; manage: string; intro: string; create: string; inbox: string;
  review: string; reviewEmpty: string; active: string; activeEmpty: string; released: string; scheduled: string;
  archived: string; recipient: (name: string) => string; awaiting: string; recipientUnavailable: string; claimPending: string;
  claimTitle: string; claimDescription: string; claimGuest: string; signIn: string; signUp: string;
  claimIntro: string; sending: string; requestClaim: string; claimSignIn: string; restricted: string; invalidClaim: string; claimSent: string;
  inboxTitle: string; inboxDescription: string; sharedMoments: string; inboxIntro: string; from: (name: string) => string;
  inboxReleased: string; inactivityReleased: string; locked: string; opens: string; localTimeUnavailable: string; inboxEmpty: string;
  receivedMoment: string; receivedDescription: string; receivedMoments: string; lockedTitle: string; lockedDescription: string;
  photoFor: (title: string) => string; videoFor: (title: string) => string; audioFor: (title: string) => string;
  videoUnsupported: string; audioUnsupported: string; tags: string; timeArrived: string; checkAvailability: string;
  opensIn: (days: number, hours: number, minutes: number, seconds: number) => string; countdownExplanation: string; checkEarly: string;
  deploymentTitle: string; deploymentDescription: string; realAccounts: string; rollout: string; enabled: string; disabled: string;
  rolloutExplanation: string; migrationRecords: string; installed: string; missing: string; migrationExplanation: string; manageMoments: string;
  recipientInbox: string; installMigrations: string;
};

export const cannotOpenUntilMessages: Record<Language, Messages> = {
  en: {
    ownerTitle: "Cannot Open Until™", ownerDescription: "Manage your preserved Cannot Open Until™ Moments.",
    ownerDetailTitle: "Cannot Open Until™ Moment", ownerDetailDescription: "Manage a preserved Cannot Open Until™ Moment.", ownerMoments: "Cannot Open Until™ Moments",
    manage: "Manage Content", intro: "Manage your preserved Moments. Existing Moments remain inactive until you choose a recipient and activate a date.",
    create: "Create a Moment", inbox: "Received Moments", review: "Review Required", reviewEmpty: "No Moments need review.",
    active: "Active schedules", activeEmpty: "No active schedules yet.", released: "Released · Read-only", scheduled: "Scheduled",
    archived: " · Archived", recipient: (name) => `Recipient: ${name}`, awaiting: " · Awaiting claim or re-authorization",
    recipientUnavailable: "Recipient unavailable — owner review required", claimPending: "Claim awaiting your review",
    claimTitle: "Claim a Cannot Open Until™ Moment", claimDescription: "Request a Cannot Open Until™ Moment.",
    claimGuest: "Sign in or create an account, then open the private claim link again.", signIn: "Sign in", signUp: "Create account",
    claimIntro: "Request this Moment using your account. The sender must confirm your identity before you can view it.",
    sending: "Sending…", requestClaim: "Request claim", claimSignIn: "Sign in to request this claim.",
    restricted: "Cannot Open Until™ is currently limited to approved accounts.", invalidClaim: "This claim link is invalid or expired.",
    claimSent: "Your request was sent. The Moment owner must confirm your identity before access is granted.",
    inboxTitle: "Received Cannot Open Until™ Moments", inboxDescription: "View Cannot Open Until™ Moments shared with you.",
    sharedMoments: "Shared Moments", inboxIntro: "Moments shared with you appear here. Their contents remain private until they are released.",
    from: (name) => `From ${name}`, inboxReleased: "Released", inactivityReleased: "Released due to account inactivity", locked: "Locked", opens: "Opens", localTimeUnavailable: "Local time unavailable",
    inboxEmpty: "No Cannot Open Until™ Moments are available to you.",
    receivedMoment: "Received Cannot Open Until™ Moment", receivedDescription: "View a Cannot Open Until™ Moment shared with you.",
    receivedMoments: "Received Moments", lockedTitle: "Locked until release", lockedDescription: "This Moment will be available when it is released. The sender may also release it earlier.",
    photoFor: (title) => `Photo for ${title}`, videoFor: (title) => `Video for ${title}`, audioFor: (title) => `Audio for ${title}`,
    videoUnsupported: "Your browser does not support video playback.", audioUnsupported: "Your browser does not support audio playback.", tags: "Tags",
    timeArrived: "The open time has arrived.", checkAvailability: "Check availability",
    opensIn: (days, hours, minutes, seconds) => `Opens in ${days}d ${hours}h ${minutes}m ${seconds}s`,
    countdownExplanation: "Countdown uses this device's clock. Access is checked by the server.", checkEarly: "Check for early release",
    deploymentTitle: "Cannot Open Until™ Deployment Status", deploymentDescription: "Review Cannot Open Until™ deployment status.",
    realAccounts: "This environment uses real accounts and saves real Moments.", rollout: "Public rollout", enabled: "enabled", disabled: "disabled",
    rolloutExplanation: "Recipients and claimants must also be approved accounts while it is disabled.", migrationRecords: "Database migration records",
    installed: "Installed", missing: "Missing", migrationExplanation: "Status reflects the migration records in the database used by this application.",
    manageMoments: "Manage Moments", recipientInbox: "Recipient inbox", installMigrations: "Install the missing migrations before using Cannot Open Until™.",
  },
  es: {
    ownerTitle: "Cannot Open Until™", ownerDescription: "Administra tus momentos conservados Cannot Open Until™.",
    ownerDetailTitle: "Momento Cannot Open Until™", ownerDetailDescription: "Administra un momento conservado Cannot Open Until™.", ownerMoments: "Momentos Cannot Open Until™",
    manage: "Administrar contenido", intro: "Administra tus momentos conservados. Los momentos existentes permanecerán inactivos hasta que elijas un destinatario y actives una fecha.",
    create: "Crear un momento", inbox: "Momentos recibidos", review: "Revisión requerida", reviewEmpty: "No hay momentos que requieran revisión.",
    active: "Programaciones activas", activeEmpty: "Aún no hay programaciones activas.", released: "Liberado · Solo lectura", scheduled: "Programado",
    archived: " · Archivado", recipient: (name) => `Destinatario: ${name}`, awaiting: " · Pendiente de reclamación o nueva autorización",
    recipientUnavailable: "Destinatario no disponible — se requiere la revisión del propietario", claimPending: "Reclamación pendiente de tu revisión",
    claimTitle: "Reclamar un momento Cannot Open Until™", claimDescription: "Solicita un momento Cannot Open Until™.",
    claimGuest: "Inicia sesión o crea una cuenta y después vuelve a abrir el enlace privado de reclamación.", signIn: "Iniciar sesión", signUp: "Crear cuenta",
    claimIntro: "Solicita este momento con tu cuenta. El remitente debe confirmar tu identidad antes de que puedas verlo.",
    sending: "Enviando…", requestClaim: "Solicitar reclamación", claimSignIn: "Inicia sesión para solicitar esta reclamación.",
    restricted: "Cannot Open Until™ está limitado actualmente a cuentas aprobadas.", invalidClaim: "Este enlace de reclamación no es válido o ha caducado.",
    claimSent: "Se envió tu solicitud. El propietario del momento debe confirmar tu identidad antes de concederte acceso.",
    inboxTitle: "Momentos Cannot Open Until™ recibidos", inboxDescription: "Consulta los momentos Cannot Open Until™ compartidos contigo.",
    sharedMoments: "Momentos compartidos", inboxIntro: "Los momentos compartidos contigo aparecen aquí. Su contenido permanece privado hasta que se libera.",
    from: (name) => `De ${name}`, inboxReleased: "Liberado", inactivityReleased: "Liberado por inactividad de la cuenta", locked: "Bloqueado", opens: "Se abre", localTimeUnavailable: "Hora local no disponible",
    inboxEmpty: "No tienes momentos Cannot Open Until™ disponibles.",
    receivedMoment: "Momento Cannot Open Until™ recibido", receivedDescription: "Consulta un momento Cannot Open Until™ compartido contigo.",
    receivedMoments: "Momentos recibidos", lockedTitle: "Bloqueado hasta su liberación", lockedDescription: "Este momento estará disponible cuando se libere. El remitente también puede liberarlo antes.",
    photoFor: (title) => `Foto de ${title}`, videoFor: (title) => `Video de ${title}`, audioFor: (title) => `Audio de ${title}`,
    videoUnsupported: "Tu navegador no admite la reproducción de video.", audioUnsupported: "Tu navegador no admite la reproducción de audio.", tags: "Etiquetas",
    timeArrived: "Ha llegado la hora de apertura.", checkAvailability: "Comprobar disponibilidad",
    opensIn: (days, hours, minutes, seconds) => `Se abre en ${days} d ${hours} h ${minutes} min ${seconds} s`,
    countdownExplanation: "La cuenta regresiva usa el reloj de este dispositivo. El servidor comprueba el acceso.", checkEarly: "Comprobar si se liberó antes",
    deploymentTitle: "Estado de implementación de Cannot Open Until™", deploymentDescription: "Consulta el estado de implementación de Cannot Open Until™.",
    realAccounts: "Este entorno utiliza cuentas reales y guarda momentos reales.", rollout: "Lanzamiento público", enabled: "activado", disabled: "desactivado",
    rolloutExplanation: "Mientras esté desactivado, los destinatarios y quienes reclamen también deben tener cuentas aprobadas.", migrationRecords: "Registros de migración de la base de datos",
    installed: "Instalada", missing: "Faltante", migrationExplanation: "El estado refleja los registros de migración de la base de datos utilizada por esta aplicación.",
    manageMoments: "Administrar momentos", recipientInbox: "Bandeja de destinatarios", installMigrations: "Instala las migraciones faltantes antes de usar Cannot Open Until™.",
  },
};
