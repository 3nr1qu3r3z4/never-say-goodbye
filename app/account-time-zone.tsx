"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveAccountTimeZone } from "@/app/actions/account-time-zone";

export default function AccountTimeZone({ initialize = false }: { initialize?: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const detect = useCallback(async (replace: boolean) => {
    setBusy(true);
    setMessage("");
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!timeZone) {
        setMessage("We couldn't detect your local time. Please try again or contact support.");
        return;
      }
      const result = await saveAccountTimeZone(timeZone, replace);
      if ("error" in result) setMessage(result.error ?? "Your local time could not be saved.");
      else {
        if (replace) setMessage("Your local time has been updated. Existing schedules stay the same.");
        router.refresh();
      }
    } catch (error) {
      console.error("[account-time-zone] Could not save local time.", error);
      setMessage("Your local time could not be saved. Please try again or contact support.");
    } finally {
      setBusy(false);
    }
  }, [router]);

  useEffect(() => {
    if (!initialize) return;
    const timer = window.setTimeout(() => void detect(false), 0);
    return () => window.clearTimeout(timer);
  }, [detect, initialize]);

  if (initialize && !message) return null;
  return <div className="mx-auto mt-4 max-w-3xl px-5 text-sm text-slate-300">
    {!initialize && <p>Use your device&apos;s local time for future schedules and display. Existing schedules will not change.</p>}
    {message && <p role="status" className="mt-2">{message}</p>}
    <button type="button" disabled={busy} onClick={() => void detect(!initialize)}
      className="mt-3 min-h-11 rounded-full border border-[color:var(--nsg-accent)]/50 px-5 text-[color:var(--nsg-accent-light)] disabled:opacity-50">
      {busy ? "Updating…" : initialize ? "Try again" : "Use this device’s local time"}
    </button>
  </div>;
}
