"use client";

import { useState } from "react";
import type { PeriodCounts } from "@/lib/admin-dashboard-data";
import type { Language } from "@/lib/language";

export function PeriodStat({
  label, counts, note, language, labels,
}: {
  label: string;
  counts: PeriodCounts | null;
  note?: string;
  language: Language;
  labels: { today: string; week: string; month: string; unavailable: string; period: string };
}) {
  const [period, setPeriod] = useState<keyof PeriodCounts>("today");
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <dt className="text-sm text-slate-400">{label}</dt>
        <div role="group" aria-label={`${label}: ${labels.period}`} className="flex rounded-lg border border-slate-700 p-1">
          {(["today", "week", "month"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={period === option} onClick={() => setPeriod(option)}
              className={`min-h-9 rounded-md px-2 text-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)] ${period === option ? "bg-[color:var(--nsg-accent)] text-slate-950" : "text-slate-300 hover:text-white"}`}>
              {labels[option]}
            </button>
          ))}
        </div>
      </div>
      <dd aria-live="polite" className="mt-3 font-serif text-3xl text-white">
        {counts ? counts[period].toLocaleString(language === "es" ? "es" : "en-US") : labels.unavailable}
      </dd>
      {note && <p className="mt-2 text-xs leading-relaxed text-slate-400">{note}</p>}
    </div>
  );
}
