"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clearRecentActivity } from "@/app/actions/recent-activity";
import type { Language } from "@/lib/language";
import { dashboardMessages } from "@/lib/locales/dashboard";

export default function ClearRecentActivity({ items, language }: { items: { id: string; createdAt: string }[]; language: Language }) {
  const text = dashboardMessages[language];
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();

  function clear() {
    setError("");
    startTransition(async () => {
      try {
        await clearRecentActivity(items);
        router.refresh();
      } catch {
        setError(text.clearError);
      }
    });
  }

  return (
    <div className="text-right">
      <button type="button" onClick={clear} disabled={pending || items.length === 0}
        className="text-sm text-slate-400 hover:text-white disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
        {pending ? text.clearing : text.clear}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
    </div>
  );
}
