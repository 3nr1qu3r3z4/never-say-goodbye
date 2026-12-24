"use client";

import { useActionState, useState } from "react";
import { removeSuccessor, saveSuccessor } from "@/app/actions/successor";
import type { SuccessorAssignment } from "@/lib/successor";
import type { Language } from "@/lib/language";
import { successorMessages } from "@/lib/locales/successor";

export default function SuccessorControls({ assignment, candidates, language }: {
  assignment: SuccessorAssignment | null;
  candidates: { id: string; name: string; username: string }[];
  language: Language;
}) {
  const m = successorMessages[language];
  const [state, action, saving] = useActionState(saveSuccessor, {});
  const [removeState, removeAction, removing] = useActionState(removeSuccessor, {});
  const [trigger, setTrigger] = useState(String(assignment?.inactivityDays ?? 30));
  const selectedIncluded = candidates.some((candidate) => candidate.id === assignment?.successorId);
  return (
    <>
      {assignment && !assignment.valid && <p role="alert" className="mt-5 text-amber-200">
        {m.unavailable}
      </p>}
      <form action={action} className="mt-6 space-y-6">
        <div>
          <label htmlFor="successorId" className="block font-semibold text-slate-200">{m.choose}</label>
          <select id="successorId" name="successorId" required defaultValue={assignment?.successorId ?? ""}
            onInvalid={(event) => event.currentTarget.setCustomValidity(m.select)}
            onChange={(event) => event.currentTarget.setCustomValidity("")}
            className="mt-2 block w-full rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3 text-white">
            <option value="" disabled>{m.select}</option>
            {assignment?.valid && assignment.successorId && !selectedIncluded &&
              <option value={assignment.successorId}>{assignment.name}</option>}
            {candidates.map((person) => <option key={person.id} value={person.id}>{person.name} (@{person.username})</option>)}
          </select>
        </div>
        <fieldset>
          <legend className="font-semibold text-slate-200">{m.trigger}</legend>
          <div className="mt-3 space-y-3">
            {[["30", m.days30], ["60", m.days60],
              ["90", m.days90], ["now", m.now]].map(([value, label]) =>
              <label key={value} className="flex items-center gap-3 text-slate-200">
                <input type="radio" name="trigger" value={value} checked={trigger === value}
                  onChange={() => setTrigger(value)} className="accent-[color:var(--nsg-accent)]" />
                {label}
              </label>)}
          </div>
        </fieldset>
        {trigger === "now" && <label className="flex items-start gap-3 text-sm text-slate-200">
          <input type="checkbox" name="confirmTransfer" required className="mt-1 accent-[color:var(--nsg-accent)]"
            onInvalid={(event) => event.currentTarget.setCustomValidity(m.confirmRequired)}
            onChange={(event) => event.currentTarget.setCustomValidity("")} />
          {m.confirm}
        </label>}
        <button type="submit" disabled={saving || removing} className="rounded-full bg-[color:var(--nsg-accent)] px-6 py-3 font-semibold text-[color:var(--nsg-background)] disabled:opacity-50">
          {saving ? m.saving : trigger === "now" ? m.transfer : m.save}
        </button>
        <p role="status" className="text-sm text-slate-300">{state.error ?? state.success}</p>
      </form>
      {assignment && <form action={removeAction} className="mt-5">
        <button type="submit" disabled={saving || removing} className="text-sm text-slate-300 underline disabled:opacity-50">
          {removing ? m.removing : m.remove}
        </button>
        <p role="status" className="mt-2 text-sm text-slate-300">{removeState.error ?? removeState.success}</p>
      </form>}
    </>
  );
}
