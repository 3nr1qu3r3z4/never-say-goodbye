"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { createHonoredLife, type HonoredLifeState } from "@/app/actions/honored-lives";
import { toSupportedImage } from "@/lib/convert-image";
import type { Language } from "@/lib/language";
import { honoredLifeCreateMessages } from "@/lib/locales/honored-life-create";
import { profilePhotoError } from "@/lib/locales/profile-editor";

export type Tree = { id: string; name: string };
export type Placeholder = {
  id: string;
  treeId: string;
  name: string;
  relationship: string;
  birthDate: string;
  birthYear: number | null;
  deathYear: number | null;
};

const fieldClass = "mt-2 min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white outline-none focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20";

async function preparePhoto(file: File, language: Language): Promise<string> {
  const text = honoredLifeCreateMessages[language];
  if (file.size > 20 * 1024 * 1024) throw new Error(text.photoTooLarge);
  const supported = await toSupportedImage(file);
  const url = URL.createObjectURL(supported);
  try {
    const image = new window.Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(text.photoOpen));
      image.src = url;
    });
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error(text.photoUnavailable);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL("image/jpeg", 0.85);
    if (!result.startsWith("data:image/jpeg;base64,")) {
      throw new Error(text.photoPrepare);
    }
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function HonoredLifeForm({ trees, placeholders, language }: { trees: Tree[]; placeholders: Placeholder[]; language: Language }) {
  const text = honoredLifeCreateMessages[language];
  const [state, action, pending] = useActionState<HonoredLifeState, FormData>(createHonoredLife, {});
  const [treeId, setTreeId] = useState(trees[0]?.id ?? "");
  const [placeholderId, setPlaceholderId] = useState("");
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [passingDate, setPassingDate] = useState("");
  const [story, setStory] = useState("");
  const [photo, setPhoto] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const photoAttempt = useRef(0);
  const photoInput = useRef<HTMLInputElement>(null);
  const options = placeholders.filter((placeholder) => placeholder.treeId === treeId);
  const selected = options.find((placeholder) => placeholder.id === placeholderId);

  function clearPhoto() {
    photoAttempt.current++;
    if (photoInput.current) photoInput.current.value = "";
    setPhoto("");
    setPhotoError("");
    setPreparing(false);
  }

  function clearDetails() {
    setPassingDate("");
    setStory("");
    clearPhoto();
  }

  function choosePlaceholder(id: string) {
    const placeholder = options.find((item) => item.id === id);
    clearDetails();
    setPlaceholderId(id);
    setName(placeholder?.name ?? "");
    setRelationship(placeholder?.relationship ?? "");
    setBirthDate(placeholder?.birthDate ?? "");
  }

  async function selectPhoto(file: File | undefined) {
    const attempt = ++photoAttempt.current;
    setPhoto("");
    setPhotoError("");
    if (!file) {
      setPreparing(false);
      return;
    }
    setPreparing(true);
    try {
      const prepared = await preparePhoto(file, language);
      if (attempt === photoAttempt.current) setPhoto(prepared);
    } catch (error) {
      if (attempt === photoAttempt.current) {
        const ownErrors = [text.photoTooLarge, text.photoOpen, text.photoUnavailable, text.photoPrepare];
        setPhotoError(error instanceof Error && ownErrors.includes(error.message)
          ? error.message : profilePhotoError(error, language, text.photoFailure));
      }
    } finally {
      if (attempt === photoAttempt.current) setPreparing(false);
    }
  }

  if (!trees.length) {
    return <p className="mt-8 rounded-2xl border border-[color:var(--nsg-border)]/10 p-5 text-slate-300">{text.noTree} <Link href="/legacy-tree" className="text-[color:var(--nsg-accent-light)] underline">{text.visitTree}</Link>.</p>;
  }
  if (state.success && state.treeId) {
    return <div className="mt-8 rounded-2xl border border-[color:var(--nsg-border)]/10 p-5">
      <p role="status" className="text-[color:var(--nsg-accent-light)]">{state.success}</p>
      <Link href={`/legacy-tree#legacy-tree-item-${encodeURIComponent(state.treeId)}`} className="mt-4 inline-block text-[color:var(--nsg-accent-light)] underline">{text.viewTree}</Link>
      <p className="mt-3"><button type="button" onClick={() => window.location.reload()} className="text-[color:var(--nsg-accent-light)] underline">{text.another}</button></p>
    </div>;
  }

  return (
    <form action={action} className="mt-8 space-y-5 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-7">
      <label className="block text-sm font-medium">Legacy Tree™
        <select name="treeId" value={treeId} onChange={(event) => {
          setTreeId(event.target.value);
          setPlaceholderId("");
          setName("");
          setRelationship("");
          setBirthDate("");
          clearDetails();
        }} onInvalid={(event) => event.currentTarget.setCustomValidity(text.requiredTree)} onInput={(event) => event.currentTarget.setCustomValidity("")} className={fieldClass} required>
          {trees.map((tree) => <option key={tree.id} value={tree.id}>{tree.name}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">Family Placeholder™
        <select name="placeholderId" value={placeholderId} onChange={(event) => choosePlaceholder(event.target.value)} className={fieldClass}>
          <option value="">{text.newPlaceholder}</option>
          {options.map((placeholder) => <option key={placeholder.id} value={placeholder.id}>{placeholder.name} · {placeholder.relationship}</option>)}
        </select>
      </label>
      <p className="text-sm leading-6 text-slate-400">{text.explanation}</p>
      {selected && (selected.birthYear || selected.deathYear) && (
        <p className="text-sm text-slate-400">{text.years(selected.birthYear, selected.deathYear)}</p>
      )}
      <label className="block text-sm font-medium">{text.name}
        <input name="name" value={name} onChange={(event) => { event.currentTarget.setCustomValidity(""); setName(event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(text.requiredName)} required maxLength={120} className={fieldClass} />
      </label>
      <label className="block text-sm font-medium">{text.relationship}
        <input name="relationship" value={relationship} onChange={(event) => { event.currentTarget.setCustomValidity(""); setRelationship(event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(text.requiredRelationship)} required maxLength={80} className={fieldClass} />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium">{text.birth}
          <input name="birthDate" type="date" min="1000-01-01" value={birthDate} onChange={(event) => { event.currentTarget.setCustomValidity(""); setBirthDate(event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(text.invalidDate)} className={fieldClass} />
        </label>
        <label className="block text-sm font-medium">{text.passing}
          <input name="passingDate" type="date" min="1000-01-01" value={passingDate} onChange={(event) => { event.currentTarget.setCustomValidity(""); setPassingDate(event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(text.invalidDate)} className={fieldClass} />
        </label>
      </div>
      <label className="block text-sm font-medium">{text.story}
        <textarea name="story" maxLength={1000} rows={5} value={story} onChange={(event) => setStory(event.target.value)} className={`${fieldClass} py-3`} />
      </label>
      <label className="block text-sm font-medium">{text.photo}
        <input ref={photoInput} type="file" accept="image/*,.heic,.heif" onChange={(event) => void selectPhoto(event.currentTarget.files?.[0])} className={`${fieldClass} py-3`} />
      </label>
      <input type="hidden" name="photoData" value={photo} />
      <p aria-live="polite" className={`text-sm ${photoError ? "text-rose-300" : "text-slate-400"}`}>
        {photoError || (preparing ? text.preparing : photo ? text.ready : text.choosePhoto)}
      </p>
      {(photo || photoError || preparing) && <button type="button" className="text-sm text-[color:var(--nsg-accent-light)] underline" onClick={clearPhoto}>{text.removePhoto}</button>}
      <button type="submit" disabled={pending || preparing || Boolean(photoError)} className="min-h-12 rounded-full bg-[color:var(--nsg-accent)] px-7 py-3 text-sm font-semibold text-[color:var(--nsg-background)] disabled:opacity-60">
        {pending ? text.saving : text.submit}
      </button>
      {state.error && <p role="alert" className="text-sm text-rose-300">{state.error}</p>}
    </form>
  );
}
