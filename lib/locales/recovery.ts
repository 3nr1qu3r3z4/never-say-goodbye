import type { Language } from "@/lib/language";

type RecoveryMessages = {
  forgotUsername: string; forgotPassword: string; instructions: string; checkInbox: string;
  email: string; sending: string; send: string; returnToSignIn: string;
  reset: string; resetDescription: string; invalidRequest: string; invalid: string; newPassword: string;
  confirmPassword: string; showNew: string; hideNew: string; showConfirm: string; hideConfirm: string;
  saving: string; checking: string; emailInvalid: string; usernameSent: string; passwordSent: string;
  requestFailed: string; passwordLength: string; mismatch: string; resetSuccess: string;
  forgotUsernameMetadata: { title: string; description: string };
  forgotPasswordMetadata: { title: string; description: string };
  resetMetadata: { title: string; description: string };
};

export const recoveryMessages: Record<Language, RecoveryMessages> = {
  en: {
    forgotUsername: "Forgot Username?", forgotPassword: "Forgot Password?",
    instructions: "Enter the email address associated with your account.",
    checkInbox: "If an account exists for that address, check your inbox.",
    email: "Email Address", sending: "Sending…", send: "Send Instructions", returnToSignIn: "Return to Sign In",
    reset: "Reset Password", resetDescription: "Choose a new password for your account.",
    invalidRequest: "This reset link is invalid or has expired. Request a new link.",
    invalid: "This reset link is invalid or has expired.", newPassword: "New Password", confirmPassword: "Confirm Password",
    showNew: "Show new password", hideNew: "Hide new password", showConfirm: "Show confirm password", hideConfirm: "Hide confirm password",
    saving: "Saving…", checking: "Checking your reset link…", emailInvalid: "Enter a valid email address.",
    usernameSent: "Username recovery instructions have been sent.", passwordSent: "Password reset instructions have been sent.",
    requestFailed: "We could not process your request. Please try again later.",
    passwordLength: "Your password must be between 8 and 128 characters.", mismatch: "Your passwords do not match.",
    resetSuccess: "Your password has been reset. You can now sign in.",
    forgotUsernameMetadata: { title: "Forgot Username | Never Say Goodbye", description: "Request instructions to recover your Never Say Goodbye username." },
    forgotPasswordMetadata: { title: "Forgot Password | Never Say Goodbye", description: "Request instructions to reset your Never Say Goodbye password." },
    resetMetadata: { title: "Reset Password | Never Say Goodbye", description: "Choose a new password for your Never Say Goodbye account." },
  },
  es: {
    forgotUsername: "¿Olvidaste tu nombre de usuario?", forgotPassword: "¿Olvidaste tu contraseña?",
    instructions: "Introduce el correo electrónico asociado a tu cuenta.",
    checkInbox: "Si existe una cuenta para esa dirección, revisa tu bandeja de entrada.",
    email: "Correo electrónico", sending: "Enviando…", send: "Enviar instrucciones", returnToSignIn: "Volver a iniciar sesión",
    reset: "Restablecer contraseña", resetDescription: "Elige una nueva contraseña para tu cuenta.",
    invalidRequest: "Este enlace de restablecimiento no es válido o ha vencido. Solicita uno nuevo.",
    invalid: "Este enlace de restablecimiento no es válido o ha vencido.", newPassword: "Nueva contraseña", confirmPassword: "Confirmar contraseña",
    showNew: "Mostrar nueva contraseña", hideNew: "Ocultar nueva contraseña", showConfirm: "Mostrar confirmación de contraseña", hideConfirm: "Ocultar confirmación de contraseña",
    saving: "Guardando…", checking: "Comprobando tu enlace de restablecimiento…", emailInvalid: "Introduce una dirección de correo electrónico válida.",
    usernameSent: "Se han enviado las instrucciones para recuperar el nombre de usuario.", passwordSent: "Se han enviado las instrucciones para restablecer la contraseña.",
    requestFailed: "No pudimos procesar tu solicitud. Inténtalo de nuevo más tarde.",
    passwordLength: "Tu contraseña debe tener entre 8 y 128 caracteres.", mismatch: "Las contraseñas no coinciden.",
    resetSuccess: "Tu contraseña se ha restablecido. Ahora puedes iniciar sesión.",
    forgotUsernameMetadata: { title: "Recuperar nombre de usuario | Never Say Goodbye", description: "Solicita instrucciones para recuperar tu nombre de usuario de Never Say Goodbye." },
    forgotPasswordMetadata: { title: "Recuperar contraseña | Never Say Goodbye", description: "Solicita instrucciones para restablecer tu contraseña de Never Say Goodbye." },
    resetMetadata: { title: "Restablecer contraseña | Never Say Goodbye", description: "Elige una nueva contraseña para tu cuenta de Never Say Goodbye." },
  },
};
