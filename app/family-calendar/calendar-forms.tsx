"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  addRelationshipMilestone,
  createCalendarEvent,
  createFamilyBulletin,
  enableCalendarImports,
  saveCalendarProfile,
  saveCalendarReminders,
  saveTreeSourceDate,
  type CalendarActionState,
} from "@/app/actions/family-calendar";
import type { Language } from "@/lib/language";
import { familyFeedMessages } from "@/lib/locales/family-feed";
import { familyCalendarMessages } from "@/lib/locales/family-calendar";

const fieldClass = "mt-2 min-h-11 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white";
const buttonClass = "mt-4 inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/60 px-6 py-2 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10 disabled:opacity-60";

type Action = (state: CalendarActionState, form: FormData) => Promise<CalendarActionState>;

function ActionForm({ action, children, label, onSuccess, pendingLabel = "Saving…", language = "en" }: { action: Action; children: React.ReactNode; label: string; onSuccess?: () => void; pendingLabel?: string; language?: Language }) {
  const [state, formAction, pending] = useActionState(action, {});
  const responses = familyCalendarMessages[language].treeDateResponses;
  const status = state.error ?? state.success ?? "";
  useEffect(() => {
    if (state.success) onSuccess?.();
  }, [state, onSuccess]);
  return (
    <form action={formAction} className="space-y-3">
      {children}
      <button type="submit" disabled={pending} className={buttonClass}>{pending ? pendingLabel : label}</button>
      <p role="status" aria-live="polite" className={`text-sm ${state.error ? "text-rose-300" : "text-[color:var(--nsg-accent-light)]"}`}>
        {responses[status] ?? status}
      </p>
    </form>
  );
}

export type CalendarProfile = {
  birthDate: string; birthYear: string; memorialDate: string;
  shareBirthday: boolean; shareBirthdayYear: boolean; shareAnniversary: boolean;
  shareMemorialDate: boolean; shareMilestones: boolean;
};
export type Reminders = { dayOf: boolean; oneDay: boolean; oneWeek: boolean; oneMonth: boolean };
export type SourceRecord = {
  id: string; name: string; type: "placeholder" | "future" | "connection" | "user";
  firstDate: string; secondDate: string; canAnniversary: boolean; canMilestones: boolean;
};

function Checkbox({ name, label, checked }: { name: string; label: string; checked?: boolean }) {
  return <label className="flex items-center gap-3 text-sm text-slate-200"><input name={name} type="checkbox" defaultChecked={checked} className="h-4 w-4 accent-[color:var(--nsg-accent)]" />{label}</label>;
}

export function ProfileDates({ profile, open = false, language = "en" }: { profile: CalendarProfile; open?: boolean; language?: Language }) {
  const text = familyCalendarMessages[language].treeDateFields;
  return (
    <details open={open} className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5">
      <summary className="cursor-pointer font-serif text-xl text-white">{text["My Family Dates & Sharing"] ?? "My Family Dates & Sharing"}</summary>
      <p className="my-4 text-sm leading-6 text-slate-400">{text["Your birthday appears on your calendar. Choose whether to share it with tree members and whether they can see the year. A birth year alone cannot appear on the calendar. Anniversaries and relationship milestones require both connected people to share and belong to the same tree."] ?? "Your birthday appears on your calendar. Choose whether to share it with tree members and whether they can see the year. A birth year alone cannot appear on the calendar. Anniversaries and relationship milestones require both connected people to share and belong to the same tree."}</p>
      <ActionForm action={saveCalendarProfile} label={text["Save My Dates"] ?? "Save My Dates"} pendingLabel={familyCalendarMessages[language].saving} language={language}>
        <label className="block text-sm text-slate-200">{text["Full Birthday"] ?? "Full Birthday"} <input type="date" name="birthDate" defaultValue={profile.birthDate} className={fieldClass} /></label>
        <label className="block text-sm text-slate-200">{text["Birth Year Only"] ?? "Birth Year Only"} <input type="number" name="birthYear" min="1000" max="9999" defaultValue={profile.birthYear} className={fieldClass} /></label>
        <label className="block text-sm text-slate-200">{text["Memorial Date"] ?? "Memorial Date"} <input type="date" name="memorialDate" defaultValue={profile.memorialDate} className={fieldClass} /></label>
        <Checkbox name="shareBirthday" label={text["Share Birthday"] ?? "Share Birthday"} checked={profile.shareBirthday} />
        <label className="block text-sm text-slate-200">{text["Birthday visibility for family"] ?? "Birthday visibility for family"}
          <select name="birthdayVisibility" defaultValue={profile.shareBirthdayYear ? "full" : "month-day"} className={fieldClass}>
            <option value="month-day">{text["Month and day only"] ?? "Month and day only"}</option>
            <option value="full">{text["Full birth date"] ?? "Full birth date"}</option>
          </select>
        </label>
        <Checkbox name="shareAnniversary" label={text["Share Anniversary"] ?? "Share Anniversary"} checked={profile.shareAnniversary} />
        <Checkbox name="shareMemorialDate" label={text["Share Memorial Date"] ?? "Share Memorial Date"} checked={profile.shareMemorialDate} />
        <Checkbox name="shareMilestones" label={text["Share Relationship Milestones"] ?? "Share Relationship Milestones"} checked={profile.shareMilestones} />
      </ActionForm>
    </details>
  );
}

export function ReminderSettings({ reminders, language }: { reminders: Reminders; language: Language }) {
  const text = familyCalendarMessages[language];
  return (
    <>
      <p className="my-4 text-sm text-slate-400">{text.reminderIntro}</p>
      <ActionForm action={saveCalendarReminders} label={text.saveReminders} pendingLabel={text.saving}>
        <Checkbox name="dayOf" label={text.dayOf} checked={reminders.dayOf} />
        <Checkbox name="oneDay" label={text.oneDay} checked={reminders.oneDay} />
        <Checkbox name="oneWeek" label={text.oneWeek} checked={reminders.oneWeek} />
        <Checkbox name="oneMonth" label={text.oneMonth} checked={reminders.oneMonth} />
      </ActionForm>
    </>
  );
}

export function ImportDates({ treeId }: { treeId: string }) {
  return <ActionForm action={enableCalendarImports} label="🌳 Enable Family Date Sync"><input type="hidden" name="treeId" value={treeId} /></ActionForm>;
}

export function ManualEvent({ treeId, language }: { treeId: string; language: Language }) {
  const text = familyCalendarMessages[language];
  return (
    <>
      <p className="my-4 text-sm text-slate-400">{text.eventIntro}</p>
      <ActionForm action={createCalendarEvent} label={text.addEvent} pendingLabel={text.saving}>
        <input type="hidden" name="treeId" value={treeId} />
        <label className="block text-sm text-slate-200">{text.eventName} <input name="title" required maxLength={120} className={fieldClass} placeholder={text.eventPlaceholder} onInvalid={(event) => event.currentTarget.setCustomValidity(text.requiredTitle)} onInput={(event) => event.currentTarget.setCustomValidity("")} /></label>
        <label className="block text-sm text-slate-200">{text.date} <input name="date" type="date" required className={fieldClass} onInvalid={(event) => event.currentTarget.setCustomValidity(text.requiredDate)} onInput={(event) => event.currentTarget.setCustomValidity("")} /></label>
        <Checkbox name="repeatsYearly" label={text.repeat} />
      </ActionForm>
    </>
  );
}

export function CalendarActions({ treeId, reminders, language }: { treeId: string | null; reminders: Reminders; language: Language }) {
  const text = familyCalendarMessages[language];
  const eventDialog = useRef<HTMLDialogElement>(null);
  const reminderDialog = useRef<HTMLDialogElement>(null);
  const button = "rounded-full border border-[color:var(--nsg-border)]/10 px-4 py-2 text-sm text-slate-300";
  return (
    <>
      {treeId && <button type="button" className={button} onClick={() => eventDialog.current?.showModal()}>{text.addEvent}</button>}
      <button type="button" className={button} onClick={() => reminderDialog.current?.showModal()}>{text.reminders}</button>
      {treeId && <dialog ref={eventDialog} aria-labelledby="calendar-event-heading"
        onKeyDown={(event) => { if (event.key === "Escape") eventDialog.current?.close(); }}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-[color:var(--nsg-border)]/20 bg-[color:var(--nsg-background)] p-5 text-slate-100 backdrop:bg-slate-950/70">
        <div className="flex items-center justify-between gap-4">
          <h2 id="calendar-event-heading" className="font-serif text-xl text-white">{text.addFamilyEvent}</h2>
          <button type="button" aria-label={text.closeEvent} onClick={() => eventDialog.current?.close()} className="h-11 w-11 text-2xl">×</button>
        </div>
        <ManualEvent treeId={treeId} language={language} />
      </dialog>}
      <dialog ref={reminderDialog} aria-labelledby="calendar-reminder-heading"
        onKeyDown={(event) => { if (event.key === "Escape") reminderDialog.current?.close(); }}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-[color:var(--nsg-border)]/20 bg-[color:var(--nsg-background)] p-5 text-slate-100 backdrop:bg-slate-950/70">
        <div className="flex items-center justify-between gap-4">
          <h2 id="calendar-reminder-heading" className="font-serif text-xl text-white">{text.reminderSettings}</h2>
          <button type="button" aria-label={text.closeReminders} onClick={() => reminderDialog.current?.close()} className="h-11 w-11 text-2xl">×</button>
        </div>
        <ReminderSettings reminders={reminders} language={language} />
      </dialog>
    </>
  );
}

export function BulletinForm({ treeId, onSuccess, language }: { treeId: string; onSuccess?: () => void; language: Language }) {
  const messages = familyFeedMessages[language];
  return (
    <ActionForm action={createFamilyBulletin} label={messages.shareShout} pendingLabel={messages.saving} onSuccess={onSuccess}>
      <input type="hidden" name="treeId" value={treeId} />
      <div>
        <label htmlFor="shout-out-message" className="block text-sm text-slate-400">{messages.shoutPrompt}</label>
        <textarea id="shout-out-message" name="message" required rows={3} aria-describedby="shout-out-limit" className={fieldClass}
          onInvalid={(event) => event.currentTarget.setCustomValidity(
            Array.from(event.currentTarget.value.trim()).length > 300 ? messages.shoutTooLong : messages.invalidShout,
          )} onInput={(event) => {
          event.currentTarget.setCustomValidity(Array.from(event.currentTarget.value.trim()).length > 300
            ? messages.shoutTooLong : "");
        }} />
        <p id="shout-out-limit" className="mt-1 text-xs text-slate-400">{messages.shoutLimit}</p>
      </div>
    </ActionForm>
  );
}

export function SourceDateEditor({ treeId, record, language = "en" }: { treeId: string; record: SourceRecord; language?: Language }) {
  const text = familyCalendarMessages[language].treeDateFields;
  return (
    <div>
      {(record.type !== "connection" || record.canAnniversary) && (
        <ActionForm action={saveTreeSourceDate} label={text["Save Changes"] ?? "Save Changes"} pendingLabel={familyCalendarMessages[language].saving} language={language}>
          <input type="hidden" name="treeId" value={treeId} />
          <input type="hidden" name="sourceId" value={record.id} />
          <input type="hidden" name="sourceType" value={record.type} />
          <label className="block text-sm text-slate-200">
            {record.type === "placeholder" || record.type === "user" ? text.Birthday ?? "Birthday" : record.type === "future" ? text["Expected Birth Date"] ?? "Expected Birth Date" : text["Anniversary Date"] ?? "Anniversary Date"}
            <input type="date" name="firstDate" defaultValue={record.firstDate} className={fieldClass} />
          </label>
          {record.type === "placeholder" && <label className="block text-sm text-slate-200">Memorial Date <input type="date" name="secondDate" defaultValue={record.secondDate} className={fieldClass} /></label>}
        </ActionForm>
      )}
      {record.type === "connection" && record.canMilestones && (
        <div className={record.canAnniversary ? "mt-4 border-t border-[color:var(--nsg-border)]/10 pt-4" : ""}>
          <ActionForm action={addRelationshipMilestone} label={text["Add Relationship Milestone"] ?? "Add Relationship Milestone"} pendingLabel={familyCalendarMessages[language].saving} language={language}>
            <input type="hidden" name="treeId" value={treeId} />
            <input type="hidden" name="sourceId" value={record.id} />
            <label className="block text-sm text-slate-200">{text.Milestone ?? "Milestone"} <input name="title" required maxLength={120} className={fieldClass} onInvalid={(event) => event.currentTarget.setCustomValidity(familyCalendarMessages[language].treeDateResponses["Enter a milestone title and valid date."] ?? "Enter a milestone title and valid date.")} onInput={(event) => event.currentTarget.setCustomValidity("")} /></label>
            <label className="block text-sm text-slate-200">{text.Date ?? "Date"} <input type="date" name="date" required className={fieldClass} onInvalid={(event) => event.currentTarget.setCustomValidity(familyCalendarMessages[language].treeDateResponses["Enter a milestone title and valid date."] ?? "Enter a milestone title and valid date.")} onInput={(event) => event.currentTarget.setCustomValidity("")} /></label>
            <Checkbox name="repeatsYearly" label={text["Repeat yearly"] ?? "Repeat yearly"} />
          </ActionForm>
        </div>
      )}
    </div>
  );
}
