"use client";

import { useActionState, useState } from "react";
import { saveSharedMoment } from "@/app/actions/moments";
import type { SharedMomentEditState } from "@/app/actions/moments";
import type { AccessibleSharedMoment } from "@/lib/moment-access";
import type { Language } from "@/lib/language";
import { momentEditMessages } from "@/lib/locales/moment-edit";

type EditableMoment = Pick<AccessibleSharedMoment, "id" | "title" | "story" | "tags" | "updatedAt">;

export default function SharedMomentEditor({ moment, language, saveAction = saveSharedMoment }: {
  moment: EditableMoment;
  language: Language;
  saveAction?: (state: SharedMomentEditState, form: FormData) => Promise<SharedMomentEditState>;
}) {
  const [state, action, saving] = useActionState(saveAction, {});
  const [title, setTitle] = useState(moment.title);
  const [story, setStory] = useState(moment.story);
  const [tags, setTags] = useState(moment.tags);
  const messages = momentEditMessages[language];
  const field = "mt-2 block w-full rounded-xl border border-[color:var(--nsg-border)]/20 bg-slate-950/50 p-3 text-white";

  return (
    <form action={action} className="mt-6 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-7">
      <input type="hidden" name="id" value={moment.id} />
      <input type="hidden" name="version" value={state.version ?? moment.updatedAt} />
      <label className="block text-sm font-semibold">{messages.title}
        <input className={field} name="title" value={title} onChange={(event) => setTitle(event.target.value)}
          onInvalid={(event) => { if (language === "es") event.currentTarget.setCustomValidity(messages.titleRequired); }}
          onInput={(event) => event.currentTarget.setCustomValidity("")}
          maxLength={200} required disabled={saving} />
      </label>
      <label className="mt-5 block text-sm font-semibold">{messages.story}
        <textarea className={field} name="story" value={story} onChange={(event) => setStory(event.target.value)} maxLength={50000} rows={8} disabled={saving} />
      </label>
      <label className="mt-5 block text-sm font-semibold">{messages.tags}
        <input className={field} name="tags" value={tags} onChange={(event) => setTags(event.target.value)} maxLength={2000} disabled={saving} />
      </label>
      {state.error && <p role="alert" className="mt-4 text-sm text-rose-300">{state.error}</p>}
      {state.success && <p role="status" className="mt-4 text-sm text-slate-300">{state.success}</p>}
      <button type="submit" disabled={saving} className="mt-5 rounded-full border border-[color:var(--nsg-accent)]/50 px-5 py-3 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-white/5 disabled:opacity-50">
        {saving ? messages.saving : messages.save}
      </button>
    </form>
  );
}
