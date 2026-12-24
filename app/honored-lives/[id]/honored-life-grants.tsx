"use client";

import { useActionState } from "react";
import { grantHonoredLifeRights, revokeHonoredLifeRights, type HonoredLifeGrantState } from "@/app/actions/honored-life-grants";
import { honoredLifeGrantMessages } from "@/lib/locales/honored-life-grants";
import type { Language } from "@/lib/language";

type Grant = { id: string; recipientName: string; permission: "view" | "edit_content" };
const inputClass = "mt-2 min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/20 bg-slate-950/50 px-4 text-sm text-white";

function RevokeGrant({ lifeId, grant, language }: { lifeId: string; grant: Grant; language: Language }) {
  const text = honoredLifeGrantMessages[language];
  const [state, action, pending] = useActionState<HonoredLifeGrantState, FormData>(revokeHonoredLifeRights, {});
  return <form action={action} className="space-y-2 border-t border-white/10 py-3">
    <p>{grant.recipientName} · {grant.permission === "view" ? text.view : text.edit}</p>
    <input type="hidden" name="lifeId" value={lifeId} />
    <input type="hidden" name="grantId" value={grant.id} />
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required />{text.confirmRevoke}</label>
    <button type="submit" disabled={pending} className="min-h-10 text-sm text-[color:var(--nsg-accent-light)] underline">{text.revoke}</button>
    {state.error && <p role="alert" className="text-sm text-rose-300">{state.error}</p>}
    {state.success && <p role="status" className="text-sm">{state.success}</p>}
  </form>;
}

export default function HonoredLifeGrants({ lifeId, grants, language }: { lifeId: string; grants: Grant[]; language: Language }) {
  const text = honoredLifeGrantMessages[language];
  const [state, action, pending] = useActionState<HonoredLifeGrantState, FormData>(grantHonoredLifeRights, {});
  return <section aria-labelledby="honored-life-grants-heading" className="mt-8 rounded-2xl border border-white/10 p-5">
    <h2 id="honored-life-grants-heading" className="font-serif text-2xl">{text.heading}</h2>
    <p className="mt-3 text-sm text-slate-400">{text.explanation}</p>
    <form action={action} className="mt-4 space-y-4">
      <input type="hidden" name="lifeId" value={lifeId} />
      <label className="block text-sm">{text.username}<input name="username" required maxLength={200} className={inputClass} /></label>
      <label className="block text-sm">{text.rights}<select name="permission" className={inputClass} defaultValue="view">
        <option value="view">{text.view}</option><option value="edit_content">{text.edit}</option>
      </select></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required />{text.confirm}</label>
      <button type="submit" disabled={pending} className="min-h-12 rounded-full bg-[color:var(--nsg-accent)] px-6 text-sm font-semibold text-[color:var(--nsg-background)]">{pending ? text.granting : text.grant}</button>
      {state.error && <p role="alert" className="text-sm text-rose-300">{state.error}</p>}
      {state.success && <p role="status" className="text-sm">{state.success}</p>}
    </form>
    <h3 className="mt-6 font-semibold">{text.active}</h3>
    {grants.length ? grants.map((grant) => <RevokeGrant key={grant.id} lifeId={lifeId} grant={grant} language={language} />)
      : <p className="mt-2 text-sm text-slate-400">{text.none}</p>}
  </section>;
}
