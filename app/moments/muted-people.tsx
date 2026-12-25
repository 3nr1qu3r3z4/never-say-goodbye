"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { unmuteMomentAuthor } from "@/app/actions/moments-for-us";
import type { Language } from "@/lib/language";
import { scrapbookMessages } from "@/lib/locales/scrapbook";

export default function MutedPeople({ authors, language }: {
  authors: { id: string; name: string }[];
  language: Language;
}) {
  const router = useRouter();
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const messages = scrapbookMessages[language];

  async function unmute(id: string) {
    if (pending) return;
    setPending(id);
    setError("");
    try {
      const result = await unmuteMomentAuthor(id);
      if (result.error) setError(result.error);
      else router.refresh();
    } catch (cause) {
      console.error("Could not unmute this person.", cause);
      setError(messages.muteFailed);
    } finally {
      setPending("");
    }
  }

  if (!authors.length) return null;
  return <details className="mb-6 text-sm">
    <summary className="inline-flex min-h-11 cursor-pointer items-center underline">{messages.mutedPeople}</summary>
    <p className="mb-2 text-slate-400">{messages.muteExplanation}</p>
    <ul className="space-y-2">
      {authors.map((person) => <li key={person.id} className="flex items-center justify-between gap-4">
        <span>{person.name}</span>
        <button type="button" disabled={Boolean(pending)} onClick={() => void unmute(person.id)}
          className="min-h-11 px-3 underline disabled:opacity-50">{messages.unmute}</button>
      </li>)}
    </ul>
    {error && <p role="alert" className="text-rose-300">{error}</p>}
  </details>;
}
