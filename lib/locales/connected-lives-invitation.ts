import type { Language } from "@/lib/language";

type Messages = {
  inviteTitle: string;
  inviteDescription: string;
  emailLabel: string;
  personalMessageLabel: string;
  personalMessageHint: string;
  sendInvitation: string;
  sendingInvitation: string;
  invitationSent: string;
  activeInvitationExists: string;
  alreadyConnected: string;
  inviteEmailInvalid: string;
  inviteSelf: string;
  inviteMessageTooLong: string;
  inviteRateLimited: string;
  inviteSendFailed: string;
  invitationsTitle: string;
  noInvitations: string;
  noVisibleInvitations: string;
  invitationView: string;
  clearAll: string;
  clearingHistory: string;
  clearHistoryHint: string;
  historyCleared: string;
  clearHistoryFailed: string;
  statusPending: string;
  statusSignedUp: string;
  statusAccepted: string;
  statusDeclined: string;
  statusExpired: string;
  statusCancelled: string;
  emailSent: string;
  emailSending: string;
  emailFailed: string;
  resendInvitation: string;
  resendingInvitation: string;
  cancelInvitation: string;
  cancellingInvitation: string;
  invitationUpdated: string;
  invitationUnavailable: string;
  invitationLinkLoading: string;
  invitationLinkInvalid: string;
  invitationExpired: string;
  invitationCancelled: string;
  invitationAlreadyHandled: string;
  invitedHeading: (name: string) => string;
  invitationExplanation: string;
  personalMessage: string;
  acceptInvitation: string;
  declineInvitation: string;
  invitationAccepting: string;
  invitationDeclining: string;
  invitationAccepted: string;
  invitationDeclined: string;
  invitationWrongEmail: (email: string) => string;
  invitationAccountMismatch: string;
  invitationSignupEmail: string;
  invitationResendNeeded: string;
};

export const connectedLivesInvitationMessages: Record<Language, Messages> = {
  en: {
    inviteTitle: "Invite a Moment Maker",
    inviteDescription: "Invite someone by email to connect with you on Never Say Goodbye.",
    emailLabel: "Email address",
    personalMessageLabel: "Personal message (optional)",
    personalMessageHint: "Up to 500 characters.",
    sendInvitation: "Send Invitation",
    sendingInvitation: "Sending…",
    invitationSent: "Invitation sent.",
    activeInvitationExists: "An active invitation already exists for this email. You can resend it below.",
    alreadyConnected: "You are already connected with this Moment Maker.",
    inviteEmailInvalid: "Enter a valid email address.",
    inviteSelf: "You cannot invite your own email address.",
    inviteMessageTooLong: "Keep the personal message to 500 characters or fewer.",
    inviteRateLimited: "You have reached the invitation sending limit. Please try again later.",
    inviteSendFailed: "The invitation could not be emailed. It is saved and can be resent below.",
    invitationsTitle: "Email Invitations",
    noInvitations: "You have not sent any email invitations.",
    noVisibleInvitations: "No email invitations to display.",
    invitationView: "Invitation view",
    clearAll: "Clear all",
    clearingHistory: "Clearing…",
    clearHistoryHint: "Clears accepted, declined, and cancelled invitations from your history only. Pending, signed-up, and expired invitations remain.",
    historyCleared: "Completed invitations cleared from your history. Existing connections are unchanged.",
    clearHistoryFailed: "Your invitation history could not be cleared. Please try again.",
    statusPending: "Pending",
    statusSignedUp: "Signed Up",
    statusAccepted: "Accepted",
    statusDeclined: "Declined",
    statusExpired: "Expired",
    statusCancelled: "Cancelled",
    emailSent: "Email sent",
    emailSending: "Email sending",
    emailFailed: "Email not sent",
    resendInvitation: "Resend Invitation",
    resendingInvitation: "Resending…",
    cancelInvitation: "Cancel Invitation",
    cancellingInvitation: "Cancelling…",
    invitationUpdated: "Invitation updated.",
    invitationUnavailable: "This invitation is no longer available.",
    invitationLinkLoading: "Opening your invitation…",
    invitationLinkInvalid: "This invitation link is invalid or has expired.",
    invitationExpired: "This invitation has expired. Ask the sender to resend it.",
    invitationCancelled: "This invitation was cancelled by the sender.",
    invitationAlreadyHandled: "This invitation has already been accepted or declined.",
    invitedHeading: (name) => `${name} invited you to connect on Never Say Goodbye.`,
    invitationExplanation: "Accepting creates a Connected Lives relationship. You can choose or update the relationship type later.",
    personalMessage: "Personal message",
    acceptInvitation: "Accept Invitation",
    declineInvitation: "Decline Invitation",
    invitationAccepting: "Accepting…",
    invitationDeclining: "Declining…",
    invitationAccepted: "Invitation accepted.",
    invitationDeclined: "Invitation declined.",
    invitationWrongEmail: (email) => `This invitation was sent to ${email}. Sign in or sign up with that email address.`,
    invitationAccountMismatch: "You are signed in with a different email address. Sign out, then open the invitation again.",
    invitationSignupEmail: "Use the email address this invitation was sent to.",
    invitationResendNeeded: "Your invitation expired before you could finish. Ask the sender to resend it.",
  },
  es: {
    inviteTitle: "Invita a un Moment Maker",
    inviteDescription: "Invita a alguien por correo electrónico para conectar en Never Say Goodbye.",
    emailLabel: "Correo electrónico",
    personalMessageLabel: "Mensaje personal (opcional)",
    personalMessageHint: "Hasta 500 caracteres.",
    sendInvitation: "Enviar invitación",
    sendingInvitation: "Enviando…",
    invitationSent: "Se envió la invitación.",
    activeInvitationExists: "Ya existe una invitación activa para este correo. Puedes reenviarla abajo.",
    alreadyConnected: "Ya tienes una conexión con este Moment Maker.",
    inviteEmailInvalid: "Introduce un correo electrónico válido.",
    inviteSelf: "No puedes invitar a tu propia dirección de correo electrónico.",
    inviteMessageTooLong: "El mensaje personal debe tener 500 caracteres o menos.",
    inviteRateLimited: "Alcanzaste el límite de invitaciones. Inténtalo más tarde.",
    inviteSendFailed: "No se pudo enviar el correo. La invitación se guardó y puedes reenviarla abajo.",
    invitationsTitle: "Invitaciones por correo",
    noInvitations: "No has enviado invitaciones por correo.",
    noVisibleInvitations: "No hay invitaciones por correo para mostrar.",
    invitationView: "Vista de invitaciones",
    clearAll: "Limpiar todo",
    clearingHistory: "Limpiando…",
    clearHistoryHint: "Solo quita del historial las invitaciones aceptadas, rechazadas y canceladas. Las pendientes, las de personas registradas y las vencidas se conservan.",
    historyCleared: "Se quitaron del historial las invitaciones finalizadas. Las conexiones existentes no cambiaron.",
    clearHistoryFailed: "No se pudo limpiar el historial de invitaciones. Inténtalo de nuevo.",
    statusPending: "Pendiente",
    statusSignedUp: "Se registró",
    statusAccepted: "Aceptada",
    statusDeclined: "Rechazada",
    statusExpired: "Vencida",
    statusCancelled: "Cancelada",
    emailSent: "Correo enviado",
    emailSending: "Enviando correo",
    emailFailed: "Correo no enviado",
    resendInvitation: "Reenviar invitación",
    resendingInvitation: "Reenviando…",
    cancelInvitation: "Cancelar invitación",
    cancellingInvitation: "Cancelando…",
    invitationUpdated: "Se actualizó la invitación.",
    invitationUnavailable: "Esta invitación ya no está disponible.",
    invitationLinkLoading: "Abriendo tu invitación…",
    invitationLinkInvalid: "Este enlace de invitación no es válido o venció.",
    invitationExpired: "Esta invitación venció. Pídele a quien la envió que la reenvíe.",
    invitationCancelled: "La persona que envió esta invitación la canceló.",
    invitationAlreadyHandled: "Esta invitación ya se aceptó o rechazó.",
    invitedHeading: (name) => `${name} te invitó a conectar en Never Say Goodbye.`,
    invitationExplanation: "Al aceptar, crearás una relación de Connected Lives. Puedes elegir o actualizar el tipo de relación más adelante.",
    personalMessage: "Mensaje personal",
    acceptInvitation: "Aceptar invitación",
    declineInvitation: "Rechazar invitación",
    invitationAccepting: "Aceptando…",
    invitationDeclining: "Rechazando…",
    invitationAccepted: "Se aceptó la invitación.",
    invitationDeclined: "Se rechazó la invitación.",
    invitationWrongEmail: (email) => `Esta invitación se envió a ${email}. Inicia sesión o regístrate con esa dirección.`,
    invitationAccountMismatch: "Has iniciado sesión con otro correo electrónico. Cierra sesión y vuelve a abrir la invitación.",
    invitationSignupEmail: "Usa el correo electrónico al que se envió esta invitación.",
    invitationResendNeeded: "La invitación venció antes de que terminaras. Pídele a quien la envió que la reenvíe.",
  },
};
