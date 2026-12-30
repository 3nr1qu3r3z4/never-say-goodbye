"use client";

import { useActionState, useState } from "react";
import { keepConnectedLivesPlaceholder, replaceConnectedLivesPlaceholder } from "@/app/actions/connected-lives-placeholder";
import type { PlaceholderMatch } from "@/lib/connected-lives-placeholder-matches";
import type { Language } from "@/lib/language";

const button = "min-h-12 rounded-full border border-[color:var(--nsg-accent)]/60 px-5 py-3 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10 disabled:opacity-50";

function MatchPrompt({ match, language }: { match: PlaceholderMatch; language: Language }) {
  const [keep, keepAction, keeping] = useActionState(keepConnectedLivesPlaceholder, {});
  const [replace, replaceAction, replacing] = useActionState(replaceConnectedLivesPlaceholder, {});
  const [stage, setStage] = useState<"prompt" | "select" | "confirm">("prompt");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const es = language === "es";
  const selected = match.placeholders.find((person) => person.id === selectedId);
  if (keep.success || replace.success || match.placeholders.length === 0) return null;

  function startReplacement() {
    if (match.placeholders.length === 1) {
      setSelectedId(match.placeholders[0].id);
      setStage("confirm");
    } else {
      setStage("select");
    }
  }

  return <section className="mt-5 rounded-2xl border border-[color:var(--nsg-accent)]/40 bg-[color:var(--nsg-accent)]/[0.08] p-5 sm:p-6">
    {stage === "prompt" && <>
      <h2 className="font-serif text-xl text-white">
        {es ? `Ya tienes a ${match.placeholders[0].name} en tu Legacy Tree.` : `You already have a ${match.placeholders[0].name} in your Legacy Tree.`}
      </h2>
      <p className="mt-3 text-sm text-slate-300">{es
        ? "¿Quieres conservar a ambas personas o reemplazar un Family Placeholder que creaste o administras?"
        : "Would you like to keep both people, or replace a Family Placeholder you created or manage?"}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <form action={keepAction}>
          <input type="hidden" name="connectionId" value={match.connectionId} />
          <input type="hidden" name="placeholderId" value={match.placeholders[0].id} />
          <button type="submit" disabled={keeping || replacing} className={button}>{es ? "Conservar ambos" : "Keep Both"}</button>
        </form>
        <button type="button" disabled={keeping || replacing} onClick={startReplacement} className={button}>{es ? "Reemplazar Placeholder" : "Replace Placeholder"}</button>
      </div>
    </>}
    {stage === "select" && <>
      <h2 className="font-serif text-xl text-white">{es ? "Elige el perfil que deseas reemplazar" : "Select the placeholder to replace"}</h2>
      <div className="mt-4 space-y-3">
        {match.placeholders.map((person, index) => <label key={person.id} className="flex items-start gap-3 rounded-xl border border-white/10 p-4 text-sm">
          <input type="radio" aria-label={`${index + 1}. ${person.name}`} name={`placeholder-${match.connectionId}`} checked={selectedId === person.id} onChange={() => setSelectedId(person.id)} className="mt-1 accent-[color:var(--nsg-accent)]" />
          <span><span className="block font-semibold text-white">{index + 1}. {person.name}</span><span className="mt-1 block text-slate-400">{person.relationship} · {person.treeName}</span></span>
        </label>)}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" disabled={!selected} onClick={() => setStage("confirm")} className={button}>{es ? "Continuar" : "Continue"}</button>
        <button type="button" onClick={() => setStage("prompt")} className={button}>{es ? "Volver" : "Back"}</button>
      </div>
    </>}
    {stage === "confirm" && selected && <>
      <h2 className="font-serif text-xl text-white">{es ? "¿Reemplazar este Placeholder?" : "Replace this Placeholder?"}</h2>
      <p className="mt-3 text-sm text-slate-300">{es
        ? `${selected.name} (${selected.relationship}) en ${selected.treeName} será reemplazado por ${match.memberName}.`
        : `${selected.name} (${selected.relationship}) in ${selected.treeName} will be replaced by ${match.memberName}.`}</p>
      <p className="mt-3 text-sm text-slate-400">{es
        ? "Se conservarán las relaciones y los recuerdos. No se cambiará el perfil de la otra persona."
        : "Relationships and memories will be preserved. The other person's profile will not be changed."}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <form action={replaceAction}>
          <input type="hidden" name="connectionId" value={match.connectionId} />
          <input type="hidden" name="placeholderId" value={selected.id} />
          <button type="submit" disabled={replacing || keeping} className={button}>{es ? "Confirmar reemplazo" : "Confirm Replacement"}</button>
        </form>
        <button type="button" disabled={replacing} onClick={() => setStage(match.placeholders.length === 1 ? "prompt" : "select")} className={button}>{es ? "Volver" : "Back"}</button>
      </div>
    </>}
    {(keep.error || replace.error) && <p role="alert" className="mt-4 text-sm text-rose-300">{keep.error || replace.error}</p>}
  </section>;
}

export default function PlaceholderMatches({ matches, language }: { matches: PlaceholderMatch[]; language: Language }) {
  return <>{matches.map((match) => <MatchPrompt key={match.connectionId} match={match} language={language} />)}</>;
}
