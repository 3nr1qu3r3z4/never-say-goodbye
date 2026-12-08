import "server-only";

import { getEmailConfig, sendEmail } from "@/lib/email";
import { connectedLivesInvitationEmails } from "@/lib/locales/connected-lives-invitation-email";
import type { Language } from "@/lib/language";

export async function sendConnectedLivesInvitationEmail(
  recipientEmail: string,
  inviterName: string,
  personalMessage: string | null,
  token: string,
  language: Language,
) {
  const config = getEmailConfig();
  const url = `${config.origin}/connected-lives/invite#token=${token}`;
  const template = connectedLivesInvitationEmails[language];
  await sendEmail(
    config,
    recipientEmail,
    template.subject(inviterName),
    template.text(inviterName, personalMessage, url),
    "connected-lives-invitation",
  );
}
