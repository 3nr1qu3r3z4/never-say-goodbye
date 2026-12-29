"use client";

import { useActionState } from "react";
import { restoreFamilyPlaceholderToTree, type TreeRelationshipState } from "@/app/actions/tree-relationships";
import type { Language } from "@/lib/language";

export default function RestorePlaceholder({ treeId, id, options, language }: {
  treeId: string;
  id: string;
  options: { value: string; label: string }[];
  language: Language;
}) {
  const [state, action, pending] = useActionState<TreeRelationshipState, FormData>(restoreFamilyPlaceholderToTree, {});
  const text = language === "es" ? {
    reference: "¿Con quién está relacionada esta persona?",
    choose: "Selecciona un familiar",
    restore: "Restaurar al Árbol Familiar",
    restoring: "Restaurando…",
    success: "Marcador familiar restaurado. Añade de nuevo las demás conexiones familiares.",
    failure: "No se pudo restaurar el marcador. Comprueba que eres propietario del árbol y seleccionaste una persona disponible.",
    invalid: "Selecciona un marcador guardado y una persona con quien relacionarlo.",
    signIn: "Inicia sesión para administrar los familiares del árbol.",
  } : {
    reference: "Who is this person related to?",
    choose: "Select a family member",
    restore: "Restore to Legacy Tree",
    restoring: "Restoring…",
    success: "Family Placeholder restored. Add any other family connections again.",
    failure: "This placeholder could not be restored. Check that you own the tree and selected an available person.",
    invalid: "Choose a saved placeholder and a person to relate them to.",
    signIn: "Sign in to manage family-tree members.",
  };
  const errors: Record<string, string> = {
    "This placeholder could not be restored. Check that you own the tree and selected an available person.": text.failure,
    "Choose a saved placeholder and a person to relate them to.": text.invalid,
    "Sign in to manage family-tree members.": text.signIn,
  };
  return <form action={action} className="mt-4 space-y-3">
    <input type="hidden" name="treeId" value={treeId} />
    <input type="hidden" name="person" value={`placeholder:${id}`} />
    <label className="block text-sm">{text.reference}
      <select name="relatedTo" required defaultValue="" className="mt-2 min-h-12 w-full rounded-xl border border-white/20 bg-slate-950 px-3">
        <option value="" disabled>{text.choose}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
    <button type="submit" disabled={pending} className="min-h-12 rounded-full border border-[color:var(--nsg-accent)]/60 px-5 py-2 text-sm text-[color:var(--nsg-accent-light)] disabled:opacity-50">
      {pending ? text.restoring : text.restore}
    </button>
    {state.error && <p role="alert" className="text-sm text-rose-300">{errors[state.error] ?? state.error}</p>}
    {state.success && <p role="status" className="text-sm">{text.success}</p>}
  </form>;
}
