"use client";

import { useActionState } from "react";
import {
  addConnectedLifeTag,
  removeConnectedLifeTag,
} from "@/app/actions/connected-lives";
import type { PersonTag } from "@/lib/connected-lives-directory";
import type { Language } from "@/lib/language";
import { connectedLivesLinkMessages } from "@/lib/locales/connected-lives-links";

function RemoveTag({ tag, language = "en" }: { tag: PersonTag; language?: Language }) {
  const text = connectedLivesLinkMessages[language];
  const [state, action, pending] = useActionState(removeConnectedLifeTag, {});
  return (
    <form action={action} className="inline-flex items-center gap-1">
      <input type="hidden" name="tagId" value={tag.id} />
      <span className="rounded-full border border-[color:var(--nsg-border)]/15 px-3 py-1 text-xs text-slate-200">{tag.label}</span>
      <button type="submit" disabled={pending} aria-label={text.removeTag(tag.label)} className="min-h-9 min-w-9 rounded-full text-slate-400 hover:text-white disabled:opacity-50">×</button>
      {state.error && <span role="alert" className="text-xs text-rose-300">{state.error}</span>}
    </form>
  );
}

function PersonTags({ connectionId, subjectId, title, tags, language = "en" }: {
  connectionId: string; subjectId: string; title: string; tags: PersonTag[]; language?: Language;
}) {
  const text = connectedLivesLinkMessages[language];
  const [state, action, pending] = useActionState(addConnectedLifeTag, {});
  return (
    <div className="mt-4">
      <h5 className="text-sm font-semibold text-slate-200">{title}</h5>
      {tags.length ? <div className="mt-2 flex flex-wrap gap-1">{tags.map((tag) => <RemoveTag key={tag.id} tag={tag} language={language} />)}</div>
        : <p className="mt-2 text-xs text-slate-400">{text.noTags}</p>}
      <form action={action} className="mt-3">
        <input type="hidden" name="connectionId" value={connectionId} />
        <input type="hidden" name="subjectId" value={subjectId} />
        <label className="text-xs text-slate-300">{text.addSharedTag}
          <input name="label" required maxLength={60} onInvalid={(event) => {
            event.currentTarget.setCustomValidity(event.currentTarget.value.length > 60 ? text.tagLength : text.tagRequired);
          }} onInput={(event) => event.currentTarget.setCustomValidity("")}
            className="mt-1 min-h-11 w-full rounded-xl border border-[color:var(--nsg-border)]/15 bg-slate-950/50 px-3 text-sm text-white" placeholder={text.tagPlaceholder} />
        </label>
        <button type="submit" disabled={pending} className="mt-2 min-h-11 rounded-full border border-[color:var(--nsg-accent)]/50 px-4 text-sm text-[color:var(--nsg-accent-light)] disabled:opacity-50">{pending ? text.adding : text.addTag}</button>
        {(state.error || state.message) && <p role="status" className={`mt-2 text-xs ${state.error ? "text-rose-300" : "text-[color:var(--nsg-accent-light)]"}`}>{state.error ?? state.message}</p>}
      </form>
    </div>
  );
}

export default function SharedTags({ connectionId, personId, viewerId, name, personTags, ownTags, language = "en" }: {
  connectionId: string; personId: string; viewerId: string; name: string;
  personTags: PersonTag[]; ownTags: PersonTag[]; language?: Language;
}) {
  const text = connectedLivesLinkMessages[language];
  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-sm font-medium text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4">{text.manageSharedTags}</summary>
      <p className="mt-3 text-xs leading-5 text-slate-400">{text.sharedTagDescription}</p>
      <PersonTags connectionId={connectionId} subjectId={personId} title={text.tagsAbout(name)} tags={personTags} language={language} />
      <PersonTags connectionId={connectionId} subjectId={viewerId} title={text.tagsAboutYou} tags={ownTags} language={language} />
    </details>
  );
}
