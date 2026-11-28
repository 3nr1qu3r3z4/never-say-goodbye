"use client";

import { useActionState } from "react";
import { grantLifetime, lookupLifetimeAccount, type LifetimeCandidate } from "@/app/actions/lifetime-provisioning";

function ConfirmGrant({ candidate }: { candidate: LifetimeCandidate }) {
  const [state, action, pending] = useActionState(grantLifetime, {});
  const reviewRequired = candidate.transferred || candidate.membership === "tier-2" || candidate.membership === "tier-3" ||
    (candidate.ownsLifetime && candidate.membership !== "legacy-forever");
  return (
    <div className="mt-6 rounded-2xl border border-[color:var(--nsg-border)]/20 p-5">
      <h2 className="font-serif text-xl text-white">Review account</h2>
      <dl className="mt-4 space-y-2 text-sm text-slate-200">
        <div><dt className="inline font-semibold">Name: </dt><dd className="inline">{candidate.displayName}</dd></div>
        <div><dt className="inline font-semibold">Username: </dt><dd className="inline">@{candidate.username}</dd></div>
        <div><dt className="inline font-semibold">Email: </dt><dd className="inline">{candidate.email}</dd></div>
        <div><dt className="inline font-semibold">Account ID: </dt><dd className="inline break-all">{candidate.id}</dd></div>
        <div><dt className="inline font-semibold">Current membership: </dt><dd className="inline">{candidate.membership}</dd></div>
        <div><dt className="inline font-semibold">Account status: </dt><dd className="inline">{candidate.accountStatus}</dd></div>
      </dl>
      {reviewRequired ? <p role="alert" className="mt-4 text-amber-200">This account requires manual review before any grant.</p>
        : candidate.ownsLifetime ? <p className="mt-4 text-slate-300">This account already owns a Lifetime membership. No new grant is needed.</p>
          : <form action={action} className="mt-5 space-y-4">
              <input type="hidden" name="id" value={candidate.id} />
              <input type="hidden" name="username" value={candidate.username} />
              <input type="hidden" name="membership" value={candidate.membership} />
              <label className="flex items-start gap-3 text-sm text-slate-200">
                <input type="checkbox" name="confirm" required className="mt-1 accent-[color:var(--nsg-accent)]" />
                I verified this account and authorize a manual Legacy Forever grant. This does not record a payment.
              </label>
              <button disabled={pending || Boolean(state.success)} className="rounded-full bg-[color:var(--nsg-accent)] px-6 py-3 font-semibold text-[color:var(--nsg-background)] disabled:opacity-50">
                {pending ? "Granting…" : "Grant Legacy Forever"}
              </button>
              {state.error && <p role="alert" className="text-sm text-red-300">{state.error}</p>}
              {state.success && <p role="status" className="text-sm text-slate-200">{state.success}</p>}
            </form>}
    </div>
  );
}

export default function LifetimeGrantControls() {
  const [state, action, pending] = useActionState(lookupLifetimeAccount, {});
  return (
    <>
      <form action={action} className="mt-6 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="username" className="block font-semibold text-slate-200">Exact username</label>
          <input id="username" name="username" required maxLength={40} autoComplete="off"
            className="mt-2 block w-full rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3 text-white" />
        </div>
        <button disabled={pending} className="rounded-full border border-[color:var(--nsg-accent)]/60 px-6 py-3 font-semibold text-[color:var(--nsg-accent-light)] disabled:opacity-50">
          {pending ? "Looking up…" : "Find account"}
        </button>
      </form>
      {state.error && <p role="alert" className="mt-4 text-sm text-red-300">{state.error}</p>}
      {state.candidate && <ConfirmGrant key={`${state.candidate.id}:${state.candidate.username}:${state.candidate.membership}`} candidate={state.candidate} />}
    </>
  );
}
