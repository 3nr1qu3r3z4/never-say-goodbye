import type { Language } from "@/lib/language";

type InvitationEmail = {
  subject: (inviterName: string) => string;
  text: (inviterName: string, personalMessage: string | null, url: string) => string;
};

export const connectedLivesInvitationEmails: Record<Language, InvitationEmail> = {
  en: {
    subject: (name) => `${name} invited you to connect on Never Say Goodbye`,
    text: (name, message, url) =>
      `${name} invited you to connect on Never Say Goodbye.\n\n` +
      (message ? `Personal message:\n${message}\n\n` : "") +
      `Review and accept or decline the invitation:\n${url}\n\n` +
      `A Connected Lives relationship is created only if you accept. The relationship can be updated later. ` +
      `This invitation expires in 14 days. If you were not expecting it, you can ignore this email.`,
  },
  es: {
    subject: (name) => `${name} te invitó a conectar en Never Say Goodbye`,
    text: (name, message, url) =>
      `${name} te invitó a conectar en Never Say Goodbye.\n\n` +
      (message ? `Mensaje personal:\n${message}\n\n` : "") +
      `Revisa la invitación y acepta o recházala:\n${url}\n\n` +
      `La conexión de Connected Lives solo se crea si la aceptas. Puedes actualizar la relación más adelante. ` +
      `Esta invitación vence en 14 días. Si no la esperabas, puedes ignorar este correo.`,
  },
};
