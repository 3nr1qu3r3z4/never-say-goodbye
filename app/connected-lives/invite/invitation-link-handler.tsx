"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { captureConnectedLivesInvitation } from "@/app/actions/connected-lives-invitations";
import type { Language } from "@/lib/language";
import { connectedLivesInvitationMessages } from "@/lib/locales/connected-lives-invitation";

export default function InvitationLinkHandler({ language }: { language: Language }) {
  const text = connectedLivesInvitationMessages[language];
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    window.history.replaceState(null, "", window.location.pathname);

    if (!token) {
      void Promise.resolve().then(() => {
        if (active) setMessage(text.invitationLinkInvalid);
      });
      return () => {
        active = false;
      };
    }

    void captureConnectedLivesInvitation(token)
      .then((result) => {
        if (!active) return;
        if (result.redirectTo) {
          window.location.replace(result.redirectTo);
          return;
        }
        setMessage(result.error ?? text.invitationLinkInvalid);
      })
      .catch(() => {
        if (active) setMessage(text.invitationLinkInvalid);
      });

    return () => {
      active = false;
    };
  }, [text.invitationLinkInvalid]);

  if (!message) return null;
  return (
    <div className="mt-6">
      <p role="alert" className="text-sm leading-6 text-rose-200">{message}</p>
      <Link
        href="/login"
        className="mt-5 inline-flex min-h-11 items-center rounded-full border border-[color:var(--nsg-accent)]/50 px-5 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10"
      >
        {language === "es" ? "Iniciar sesión" : "Sign in"}
      </Link>
    </div>
  );
}
