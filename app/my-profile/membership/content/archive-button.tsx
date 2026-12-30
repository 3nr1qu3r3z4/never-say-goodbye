"use client";

import { useActionState } from "react";
import { changeArchiveState } from "@/app/actions/content-archive";
import { contentManagementMessages } from "@/lib/locales/content-management";
import type { Language } from "@/lib/language";

export default function ArchiveButton({ id, name, kind, archived, language, warnOnRestore = false }: {
  id: string;
  name: string;
  kind: "moment" | "future";
  archived: boolean;
  language: Language;
  warnOnRestore?: boolean;
}) {
  const [state, action, pending] = useActionState(changeArchiveState, {});
  const messages = contentManagementMessages[language];
  return (
    <form action={action} className="shrink-0" onSubmit={(event) => {
      if (archived && warnOnRestore && !window.confirm(messages.restoreWarning)) event.preventDefault();
    }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="operation" value={archived ? "restore" : "archive"} />
      <button type="submit" disabled={pending} aria-label={archived ? messages.restoreLabel(name) : messages.archiveLabel(name)} className="rounded-full border border-[color:var(--nsg-accent)]/50 px-4 py-2 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-white/5 disabled:opacity-50">
        {pending ? messages.saving : archived ? messages.restore : messages.archive}
      </button>
      <p role="status" className="mt-2 text-sm text-slate-300">{state.error ?? state.success}</p>
    </form>
  );
}
