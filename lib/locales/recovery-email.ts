import type { Language } from "@/lib/language";

type RecoveryEmails = {
  usernameSubject: string;
  usernameText: (username: string) => string;
  passwordSubject: string;
  passwordText: (url: string) => string;
};

export const recoveryEmails: Record<Language, RecoveryEmails> = {
  en: {
    usernameSubject: "Your Never Say Goodbye username",
    usernameText: (username) => `Your Never Say Goodbye username is: ${username}\n\nIf you did not request this, you can ignore this email.`,
    passwordSubject: "Reset your Never Say Goodbye password",
    passwordText: (url) => `Use this link to reset your password:\n\n${url}\n\nThis link expires in 30 minutes and can be used once. If you did not request it, you can ignore this email.`,
  },
  es: {
    usernameSubject: "Tu nombre de usuario de Never Say Goodbye",
    usernameText: (username) => `Tu nombre de usuario de Never Say Goodbye es: ${username}\n\nSi no solicitaste esta información, puedes ignorar este correo.`,
    passwordSubject: "Restablece tu contraseña de Never Say Goodbye",
    passwordText: (url) => `Usa este enlace para restablecer tu contraseña:\n\n${url}\n\nEste enlace vence en 30 minutos y solo se puede usar una vez. Si no lo solicitaste, puedes ignorar este correo.`,
  },
};
