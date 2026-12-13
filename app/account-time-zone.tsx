"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveAccountTimeZone } from "@/app/actions/account-time-zone";
import type { Language } from "@/lib/language";
import { accountTimeZoneMessages } from "@/lib/locales/account-time-zone";

export default function AccountTimeZone({ initialize = false, language }: { initialize?: boolean; language: Language }) {
  const router = useRouter();
  const messages = accountTimeZoneMessages[language];
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const detect = useCallback(async (replace: boolean) => {
    setBusy(true);
    setMessage("");
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!timeZone) {
        setMessage(messages.detectFailure);
        return;
      }
      const result = await saveAccountTimeZone(timeZone, replace, language);
      if ("error" in result) setMessage(result.error ?? messages.saveFallback);
      else {
        if (replace) setMessage(messages.updated);
        router.refresh();
      }
    } catch (error) {
      console.error("[account-time-zone] Could not save local time.", error);
      setMessage(messages.saveFailure);
    } finally {
      setBusy(false);
    }
  }, [router, language, messages]);

  useEffect(() => {
    if (!initialize) return;
    const timer = window.setTimeout(() => void detect(false), 0);
    return () => window.clearTimeout(timer);
  }, [detect, initialize]);

  if (initialize && !message) return null;
  return <div className="mx-auto mt-4 max-w-3xl px-5 text-sm text-slate-300">
    {!initialize && <p>{messages.intro}</p>}
    {message && <p role="status" className="mt-2">{message}</p>}
    <button type="button" disabled={busy} onClick={() => void detect(!initialize)}
      className="mt-3 min-h-11 rounded-full border border-[color:var(--nsg-accent)]/50 px-5 text-[color:var(--nsg-accent-light)] disabled:opacity-50">
      {busy ? messages.updating : initialize ? messages.retry : messages.useDevice}
    </button>
  </div>;
}
