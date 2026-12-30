"use client";

import { Fragment, useActionState, useMemo, useState } from "react";
import { adminUserAction, type AdminUserActionState } from "@/app/actions/admin-users";
import type { AdminUserDirectoryEntry } from "@/lib/admin-users-data";

type Props = {
  users: AdminUserDirectoryEntry[];
  usage: Record<string, {
    photos: number; stories: number; audioMoments: number; futureMomentMakers: number;
    cannotOpenUntil: number; publicVideos: number; nonPublicVideos: number;
  }>;
  actions: Array<{ targetUserId: string | null; targetUsername: string | null; action: string; reason: string | null; createdAt: string; actorUsername: string | null }>;
};

function dateOnly(value: string) {
  return typeof value === "string" && value.length >= 10 ? value.slice(0, 10) : "Unavailable";
}

export default function UserManagementControls({ users, usage, actions }: Props) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("created-desc");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = users.filter((user) => !needle || [user.id, user.username, user.displayName, user.email]
      .some((value) => value.toLowerCase().includes(needle)));
    return [...rows].sort((a, b) => {
      if (sort === "name") return a.displayName.localeCompare(b.displayName);
      if (sort === "status") return (a.restrictionState || a.accountStatus).localeCompare(b.restrictionState || b.accountStatus);
      if (sort === "created-asc") return a.createdAt.localeCompare(b.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [users, query, sort]);

  const lastPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  const visibleUsers = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  return (
    <div className="mt-8 space-y-8">
      <div className="flex flex-wrap gap-3">
        <label className="flex-1">
          <span className="sr-only">Search users</span>
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); setSelectedId(null); }} placeholder="Search username, name, email, or account ID"
            className="w-full rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3 text-white" />
        </label>
        <label>
          <span className="sr-only">Accounts per page</span>
          <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(0); setSelectedId(null); }} className="rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3 text-white">
            <option value={10}>10 per page</option>
            <option value={50}>50 per page</option>
            <option value={100}>100 per page</option>
          </select>
        </label>
        <select aria-label="Sort accounts" value={sort} onChange={(event) => { setSort(event.target.value); setPage(0); setSelectedId(null); }} className="rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3 text-white">
          <option value="created-desc">Newest first</option>
          <option value="created-asc">Oldest first</option>
          <option value="name">Name</option>
          <option value="status">Status</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[color:var(--nsg-border)]/10">
        <table className="w-full min-w-[58rem] text-left text-sm">
          <thead className="bg-white/[0.03] text-slate-400">
            <tr><th className="p-3">Account</th><th className="p-3">Created</th><th className="p-3">Status</th><th className="p-3">Membership</th><th className="p-3">Usage</th><th className="p-3">Action</th></tr>
          </thead>
          <tbody>
            {visibleUsers.map((user) => {
              const currentUsage = usage[user.id];
              const isSelected = selectedId === user.id;
              return (
                <Fragment key={user.id}>
                  <tr className="border-t border-[color:var(--nsg-border)]/10">
                    <td className="p-3"><strong>{user.displayName}</strong><br />@{user.username}<br /><span className="text-slate-400">{user.email}</span></td>
                    <td className="p-3">{dateOnly(user.createdAt)}</td>
                    <td className="p-3">{user.restrictionState || user.accountStatus}</td>
                    <td className="p-3">{user.membership}</td>
                    <td className="p-3 text-xs text-slate-300">Photos {currentUsage?.photos ?? 0} · Stories {currentUsage?.stories ?? 0}<br />Videos {(currentUsage?.publicVideos ?? 0) + (currentUsage?.nonPublicVideos ?? 0)} · Audio {currentUsage?.audioMoments ?? 0}</td>
                    <td className="p-3"><button type="button" aria-expanded={isSelected} aria-controls={isSelected ? "account-management" : undefined} onClick={() => setSelectedId(isSelected ? null : user.id)} className="rounded-full border border-[color:var(--nsg-accent)]/50 px-4 py-2 text-[color:var(--nsg-accent-light)]">Manage</button></td>
                  </tr>
                  {isSelected && (
                    <tr>
                      <td colSpan={6} className="p-3">
                        <AccountManagement key={user.id} user={user} onClose={() => setSelectedId(null)} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
        <p>{filtered.length === 0 ? "No accounts found." : `Showing ${currentPage * pageSize + 1}–${Math.min((currentPage + 1) * pageSize, filtered.length)} of ${filtered.length} accounts`}</p>
        <div className="flex gap-2">
          <button type="button" disabled={currentPage === 0} onClick={() => { setPage(currentPage - 1); setSelectedId(null); }} className="rounded-full border border-[color:var(--nsg-border)]/30 px-4 py-2 disabled:opacity-40">Previous</button>
          <button type="button" disabled={currentPage === lastPage} onClick={() => { setPage(currentPage + 1); setSelectedId(null); }} className="rounded-full border border-[color:var(--nsg-border)]/30 px-4 py-2 disabled:opacity-40">Next</button>
        </div>
      </div>

      <section>
        <h2 className="font-serif text-2xl text-white">Administrative action history</h2>
        {actions.length === 0 ? <p className="mt-3 text-slate-400">No actions recorded.</p> : (
          <ul className="mt-4 space-y-2 text-sm">
            {actions.map((item, index) => (
              <li key={`${item.targetUserId}:${item.createdAt}:${index}`} className="rounded-xl border border-[color:var(--nsg-border)]/10 p-3">
                <strong>{item.action}</strong> · @{item.targetUsername || "deleted account"} · {item.createdAt && item.createdAt.length >= 19 ? item.createdAt.slice(0, 19).replace("T", " ") : "Unavailable"} UTC
                {item.actorUsername && <> · by @{item.actorUsername}</>}
                {item.reason && <p className="mt-1 text-slate-400">{item.reason}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function AccountManagement({ user: selected, onClose }: { user: AdminUserDirectoryEntry; onClose: () => void }) {
  const [state, action, pending] = useActionState<AdminUserActionState, FormData>(adminUserAction, {});

  return (
        <section id="account-management" aria-label={`Manage ${selected.displayName}`} className="rounded-2xl border border-[color:var(--nsg-border)]/15 bg-white/[0.03] p-5">
          <div className="flex items-start justify-between gap-4">
            <div><h2 className="font-serif text-2xl text-white">{selected.displayName}</h2><p className="text-sm text-slate-400">@{selected.username} · {selected.email}</p><p className="mt-1 break-all text-xs text-slate-500">{selected.id}</p></div>
            <button type="button" onClick={onClose} className="text-slate-400">Close</button>
          </div>
          {state.error && <p role="alert" className="mt-4 text-sm text-red-300">{state.error}</p>}
          {state.success && <p role="status" className="mt-4 text-sm text-emerald-300">{state.success}</p>}
          <form action={action} className="mt-5 grid gap-4 md:grid-cols-2">
            <input type="hidden" name="id" value={selected.id} />
            <label className="text-sm">Administrative action
              <select name="action" defaultValue="reinstate" className="mt-2 w-full rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3">
                <option value="reinstate">Reinstate</option><option value="suspend">Suspend</option><option value="ban">Permanently ban</option><option value="unban">Reverse ban</option><option value="warn">Issue warning</option><option value="membership">Change membership</option><option value="allowance">Adjust allowances</option><option value="delete">Delete account</option>
              </select>
            </label>
            <label className="text-sm">Reason / warning / optional expires
              <input name="reason" placeholder="Reason, warning, or decision" className="mt-2 w-full rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3" />
            </label>
            <label className="text-sm">Temporary suspension until (UTC, optional)
              <input name="expiresAt" type="datetime-local" className="mt-2 w-full rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3" />
            </label>
            <label className="text-sm">Membership
              <select name="membership" defaultValue="legacy-forever" className="mt-2 w-full rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3">
                <option value="free">Free Legacy</option><option value="legacy-plus">Legacy Plus</option><option value="family-legacy">Family Legacy</option><option value="legacy-forever">Legacy Forever</option>
              </select>
            </label>
            {["photos", "stories", "audioMoments", "videos", "cannotOpenUntil", "futureMomentMakers"].map((field) => (
              <label key={field} className="text-sm">{field}
                <input name={field} type="number" min="0" step="1" placeholder="Blank = standard" className="mt-2 w-full rounded-xl border border-[color:var(--nsg-border)]/30 bg-slate-900 p-3" />
              </label>
            ))}
            <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" name="notify" /> Notify member</label>
            <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" name="confirm" required /> I confirm this administrative action.</label>
            <button type="submit" disabled={pending} className="justify-self-start rounded-full bg-[color:var(--nsg-accent)] px-6 py-3 font-semibold text-[color:var(--nsg-background)] disabled:opacity-50">
              {pending ? "Processing…" : "Apply action"}
            </button>
          </form>
        </section>
  );
}
