"use client";

import { useActionState } from "react";
import { deleteTreeMilestone, saveMilestoneAdminConsent, saveTreeMilestone, type MilestoneState } from "@/app/actions/tree-milestones";
import type { Language } from "@/lib/language";
import { legacyTreeText } from "@/lib/locales/legacy-tree";
import type { TreeMilestone } from "@/lib/tree-milestones";

export type MilestonePerson = {
  id: string;
  type: "user" | "placeholder" | "future";
  name: string;
  canEdit: boolean;
};

const fieldClass = "mt-1 min-h-11 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950 px-3 text-sm text-white";
const buttonClass = "mt-3 min-h-11 rounded-full border border-[color:var(--nsg-accent)]/60 px-5 text-sm font-semibold text-[color:var(--nsg-accent-light)] disabled:opacity-60";

function ActionForm({ action, children, label, confirmRemoval, language = "en" }: {
  action: (state: MilestoneState, form: FormData) => Promise<MilestoneState>;
  children: React.ReactNode;
  label: string;
  confirmRemoval?: boolean;
  language?: Language;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const text = (value: string) => legacyTreeText(language, value);
  return (
    <form action={formAction} className="space-y-3" onSubmit={(event) => {
      if (confirmRemoval && !window.confirm(text("Remove this milestone?"))) event.preventDefault();
    }}>
      {children}
      <button type="submit" disabled={pending} className={buttonClass}>{pending ? text("Saving…") : label}</button>
      <p role="status" aria-live="polite" className={`text-sm ${state.error ? "text-rose-300" : "text-[color:var(--nsg-accent-light)]"}`}>{text(state.error ?? state.success ?? "")}</p>
    </form>
  );
}

export function AdminConsent({ treeId, allowed, language = "en" }: { treeId: string; allowed: boolean; language?: Language }) {
  const text = (value: string) => legacyTreeText(language, value);
  return (
    <details className="mt-4 rounded-xl border border-[color:var(--nsg-border)]/10 p-4">
      <summary className="cursor-pointer text-sm font-semibold text-white">{text("My milestone editing permission")}</summary>
      <p className="mt-3 text-sm text-slate-400">{text("You control your milestones. Allowing tree owners and admins to manage them also lets them share those milestones with this tree. You can revoke editing permission here.")}</p>
      <ActionForm action={saveMilestoneAdminConsent} label={text("Save Permission")} language={language}>
        <input type="hidden" name="treeId" value={treeId} />
        <label className="flex items-start gap-2 text-sm text-slate-200"><input name="allow" type="checkbox" defaultChecked={allowed} className="mt-1 accent-[color:var(--nsg-accent)]" />{text("Allow this tree's owners and admins to manage my milestones")}</label>
      </ActionForm>
    </details>
  );
}

export function MilestoneForm({ treeId, person, milestone, language = "en" }: {
  treeId: string;
  person: MilestonePerson;
  milestone?: TreeMilestone;
  language?: Language;
}) {
  const text = (value: string) => legacyTreeText(language, value);
  return (
    <ActionForm action={saveTreeMilestone} label={text(milestone ? "Save Changes" : "Add Milestone")} language={language}>
      <input type="hidden" name="treeId" value={treeId} />
      <input type="hidden" name="subjectType" value={person.type} />
      <input type="hidden" name="subjectId" value={person.id} />
      {milestone && <input type="hidden" name="milestoneId" value={milestone.id} />}
      {milestone ? (
        <input type="hidden" name="kind" value={milestone.kind} />
      ) : (
        <label className="block text-sm text-slate-200">{text("Milestone type")}
          <select name="kind" defaultValue="birthday" className={fieldClass}>
            <option value="birthday">{text("Birthday")}</option>
            <option value="anniversary">{text("Anniversary")}</option>
            <option value="wedding">{text("Wedding Anniversary")}</option>
            <option value="graduation">{text("Graduation")}</option>
            <option value="custom">{text("Custom Family Milestone")}</option>
          </select>
        </label>
      )}
      {(!milestone || milestone.kind === "custom") && <label className="block text-sm text-slate-200">{text("Custom milestone name")} <span className="text-slate-400">{text("(for custom milestones)")}</span><input name="title" required maxLength={120} defaultValue={milestone?.kind === "custom" ? milestone.title : ""} className={fieldClass} onInvalid={(event) => event.currentTarget.setCustomValidity(text("Enter a custom milestone name."))} onInput={(event) => event.currentTarget.setCustomValidity("")} /></label>}
      <p className="text-xs leading-5 text-slate-400">{text("Enter what you know. A day requires a month; a day without a year must repeat yearly. Leave unknown dates blank.")}</p>
      <div className="grid grid-cols-3 gap-2">
        <label className="block text-sm text-slate-200">{text("Month")}<input type="number" name="month" min="1" max="12" defaultValue={milestone?.month ?? ""} className={fieldClass} /></label>
        <label className="block text-sm text-slate-200">{text("Day")}<input type="number" name="day" min="1" max="31" defaultValue={milestone?.day ?? ""} className={fieldClass} /></label>
        <label className="block text-sm text-slate-200">{text("Year")}<input type="number" name="year" min="1000" max="9999" defaultValue={milestone?.year ?? ""} className={fieldClass} /></label>
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-200"><input name="repeatsYearly" type="checkbox" defaultChecked={milestone?.repeatsYearly ?? false} className="mt-1 accent-[color:var(--nsg-accent)]" />{text("Repeat yearly (birthdays and anniversaries repeat when month and day are known)")}</label>
      <p className="text-xs text-slate-400">{text("Saving this milestone shares it with members of this Legacy Tree™.")}</p>
    </ActionForm>
  );
}

export function DeleteMilestone({ treeId, milestoneId, language = "en" }: { treeId: string; milestoneId: string; language?: Language }) {
  const text = (value: string) => legacyTreeText(language, value);
  return (
    <ActionForm action={deleteTreeMilestone} label={text("Remove Milestone")} confirmRemoval language={language}>
      <input type="hidden" name="treeId" value={treeId} />
      <input type="hidden" name="milestoneId" value={milestoneId} />
    </ActionForm>
  );
}
