import { getGuestLanguage } from "@/lib/request-language";
import { connectedLivesInvitationMessages } from "@/lib/locales/connected-lives-invitation";
import InvitationLinkHandler from "./invitation-link-handler";

export const instant = false;

export default async function InvitationLinkPage() {
  const language = await getGuestLanguage();
  const text = connectedLivesInvitationMessages[language];
  return (
    <main className="flex min-h-screen items-center justify-center bg-[color:var(--nsg-background)] px-6 py-12 text-slate-100">
      <div className="w-full max-w-xl rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-7 text-center sm:p-10">
        <p className="text-sm text-slate-300">{text.invitationLinkLoading}</p>
        <InvitationLinkHandler language={language} />
      </div>
    </main>
  );
}
