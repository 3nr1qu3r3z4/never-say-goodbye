"use client";

import { useActionState } from "react";
import { acceptTreeTransfer, cancelTreeTransfer, proposeTreeTransfer, type TreeTransferState } from "@/app/actions/tree-transfer";
import { treeTransferMessages } from "@/lib/locales/tree-transfer";
import type { Language } from "@/lib/language";

type Transfer = { id: string; ownerId: string; ownerName: string; recipientId: string; recipientName: string };
type Member = { id: string; displayName: string };
const button = "min-h-12 rounded-full border border-[color:var(--nsg-accent)]/60 px-5 py-2 text-sm text-[color:var(--nsg-accent-light)] disabled:opacity-50";

function Reply({ transfer, language, accept }: { transfer: Transfer; language: Language; accept: boolean }) {
  const text = treeTransferMessages[language];
  const [state, action, pending] = useActionState<TreeTransferState, FormData>(accept ? acceptTreeTransfer : cancelTreeTransfer, {});
  return <form action={action} className="mt-4 space-y-3">
    <input type="hidden" name="transferId" value={transfer.id} />
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required />
      {accept ? text.acceptConsent : text.cancelConsent}</label>
    <button type="submit" disabled={pending} className={button}>{accept ? (pending ? text.accepting : text.accept) : (pending ? text.cancelling : text.cancel)}</button>
    {state.error && <p role="alert" className="text-sm text-rose-300">{state.error}</p>}
    {state.success && <p role="status" className="text-sm">{state.success}</p>}
  </form>;
}

export default function TreeTransfer({ treeId, userId, ownerId, members, transfer, language }: {
  treeId: string; userId: string; ownerId: string; members: Member[]; transfer?: Transfer; language: Language;
}) {
  const text = treeTransferMessages[language];
  const [state, action, pending] = useActionState<TreeTransferState, FormData>(proposeTreeTransfer, {});
  if (userId !== ownerId && transfer?.recipientId !== userId) return null;
  const candidates = members.filter((member) => member.id !== userId);
  return <section className="mt-6 rounded-2xl border border-white/10 p-5" aria-label={text.heading}>
    <h3 className="font-serif text-xl">{text.heading}</h3>
    <p className="mt-2 text-sm text-slate-400">{text.explanation}</p>
    {transfer ? <>
      <p className="mt-3 text-sm">{userId === ownerId ? `${text.pending} ${transfer.recipientName}.` : `${transfer.ownerName} ${text.incoming}`}</p>
      {userId === transfer.recipientId && <Reply transfer={transfer} language={language} accept />}
      <Reply transfer={transfer} language={language} accept={false} />
    </> : candidates.length ? <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="treeId" value={treeId} />
      <label className="block text-sm">{text.recipient}
        <select name="recipientId" required defaultValue="" className="mt-2 min-h-12 w-full rounded-xl border border-white/20 bg-slate-950 px-3">
          <option value="" disabled>{text.choose}</option>
          {candidates.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}
        </select>
      </label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required />{text.authorize}</label>
      <button type="submit" disabled={pending} className={button}>{pending ? text.offering : text.offer}</button>
      {state.error && <p role="alert" className="text-sm text-rose-300">{state.error}</p>}
      {state.success && <p role="status" className="text-sm">{state.success}</p>}
    </form> : <p className="mt-3 text-sm text-slate-400">{text.none}</p>}
  </section>;
}
