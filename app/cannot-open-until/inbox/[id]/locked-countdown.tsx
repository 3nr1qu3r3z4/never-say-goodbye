"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Language } from "@/lib/language";
import { cannotOpenUntilMessages } from "@/lib/locales/cannot-open-until";

export default function LockedCountdown({ unlockAt, language }: { unlockAt: string; language: Language }) {
  const [remaining, setRemaining] = useState<number | null>(null);
  const router = useRouter();
  const m = cannotOpenUntilMessages[language];

  useEffect(() => {
    const deadline = Date.parse(unlockAt);
    if (!Number.isFinite(deadline)) return;
    const update = () => setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [unlockAt]);

  if (remaining === null) return null;
  if (remaining === 0) return <p className="mt-4 text-sm text-slate-300">
    {m.timeArrived}{" "}
    <button type="button" onClick={() => router.refresh()} className="underline">{m.checkAvailability}</button>
  </p>;
  const days = Math.floor(remaining / 86400);
  const hours = Math.floor((remaining % 86400) / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;
  return <div className="mt-4 text-sm text-slate-300">
    <p>{m.opensIn(days, hours, minutes, seconds)}</p>
    <p className="mt-1 text-xs text-slate-400">{m.countdownExplanation}</p>
    <button type="button" onClick={() => router.refresh()} className="mt-2 underline">{m.checkEarly}</button>
  </div>;
}
