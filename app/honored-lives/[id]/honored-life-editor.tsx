"use client";

import Image from "next/image";
import { useActionState, useEffect, useRef, useState } from "react";
import { updateHonoredLife, type HonoredLifeState } from "@/app/actions/honored-lives";
import { toSupportedImage } from "@/lib/convert-image";
import { constrainOffset, createCroppedPhoto, type ImageDimensions } from "@/lib/photo-crop";
import type { Language } from "@/lib/language";
import { honoredLifeCreateMessages } from "@/lib/locales/honored-life-create";
import { honoredLifeDetailMessages } from "@/lib/locales/honored-life-detail";
import { profilePhotoError } from "@/lib/locales/profile-editor";

export type HonoredLifeDetails = {
  id: string; name: string; relationship: string; treeName: string | null;
  birthDate: string | null; birthYear: number | null; deathYear: number | null; passingDate: string | null;
  memorialDate: string | null; notes: string | null; story: string; photo: string | null;
  linePartnerType: string | null; linePartnerId: string | null; lineReferenceUnavailable: boolean; showOnTree: boolean;
  createdAt: string; contributorName: string | null; canEdit: boolean; canManagePosition: boolean;
  hasTreeEntry: boolean; canEditNotes: boolean;
};
export type RelationshipOption = { value: string; label: string };
const fieldClass = "mt-2 min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white outline-none focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20 disabled:opacity-70";
const frameSize = 240;

export default function HonoredLifeEditor({ life, options, language }: { life: HonoredLifeDetails; options: RelationshipOption[]; language: Language }) {
  const text = honoredLifeDetailMessages[language];
  const common = honoredLifeCreateMessages[language];
  const [state, action, pending] = useActionState<HonoredLifeState, FormData>(updateHonoredLife, {});
  const [values, setValues] = useState({
    name: life.name, relationship: life.relationship, birthDate: life.birthDate ?? "",
    birthYear: life.birthYear?.toString() ?? "", passingDate: life.passingDate ?? "",
    deathYear: life.deathYear?.toString() ?? "", memorialDate: life.memorialDate ?? "",
    story: life.story, notes: life.notes ?? "",
    relationshipTo: life.lineReferenceUnavailable ? "unavailable" : life.linePartnerType && life.linePartnerId ? `${life.linePartnerType}:${life.linePartnerId}` : "owner",
    showOnTree: life.showOnTree,
  });
  function setValue(name: keyof typeof values, value: string | boolean) {
    setValues((previous) => ({ ...previous, [name]: value }));
  }
  const [photo, setPhoto] = useState(life.photo ?? "");
  const [source, setSource] = useState("");
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [dimensions, setDimensions] = useState<ImageDimensions | null>(null);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [photoError, setPhotoError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const attempt = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (source.startsWith("blob:")) URL.revokeObjectURL(source); }, [source]);

  async function loadPhoto(file?: File) {
    if (!file) return;
    const current = ++attempt.current;
    setPhotoError("");
    setPreparing(true);
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error(common.photoTooLarge);
      const supported = await toSupportedImage(file);
      const url = URL.createObjectURL(supported);
      const loaded = new window.Image();
      try {
        await new Promise<void>((resolve, reject) => {
          loaded.onload = () => resolve();
          loaded.onerror = () => reject(new Error(common.photoOpen));
          loaded.src = url;
        });
        if (current !== attempt.current) { URL.revokeObjectURL(url); return; }
        setImage(loaded);
        setDimensions({ width: loaded.naturalWidth, height: loaded.naturalHeight });
        setSource(url);
        setZoom(1); setX(0); setY(0);
      } catch (error) {
        URL.revokeObjectURL(url);
        throw error;
      }
    } catch (error) {
      if (current === attempt.current) setPhotoError(error instanceof Error && [common.photoTooLarge, common.photoOpen].includes(error.message)
        ? error.message : profilePhotoError(error, language, common.photoFailure));
    } finally {
      if (current === attempt.current) setPreparing(false);
    }
  }

  const scale = dimensions ? Math.max(frameSize / dimensions.width, frameSize / dimensions.height) * zoom : 1;
  const offset = dimensions ? constrainOffset({
    x: x * Math.max(0, (dimensions.width * scale - frameSize) / 2),
    y: y * Math.max(0, (dimensions.height * scale - frameSize) / 2),
  }, dimensions, frameSize, zoom) : { x: 0, y: 0 };
  function adjustCurrentPhoto() {
    const loaded = new window.Image();
    loaded.onload = () => {
      setImage(loaded);
      setDimensions({ width: loaded.naturalWidth, height: loaded.naturalHeight });
      setSource(photo);
      setZoom(1); setX(0); setY(0);
    };
    loaded.onerror = () => setPhotoError(text.openPhoto);
    loaded.src = photo;
  }
  async function applyCrop() {
    if (!image || !dimensions) return;
    setPreparing(true); setPhotoError("");
    try {
      const cropped = await createCroppedPhoto(image, dimensions, offset, frameSize, zoom, () => {});
      setPhoto(cropped); setSource(""); setImage(null); setDimensions(null);
      if (input.current) input.current.value = "";
    } catch (error) {
      setPhotoError(profilePhotoError(error, language, text.cropFailure));
    } finally {
      setPreparing(false);
    }
  }
  function cancelCrop() {
    attempt.current++;
    setSource(""); setImage(null); setDimensions(null); setPhotoError(""); setPreparing(false);
    if (input.current) input.current.value = "";
  }
  const selectedReference = values.relationshipTo;
  const missingReference = selectedReference !== "owner" && selectedReference !== "unavailable" && !options.some((option) => option.value === selectedReference);
  return <form action={action} onReset={(event) => event.preventDefault()} className="mt-8 space-y-5 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-7">
    {!life.canEdit && <p className="text-sm leading-6 text-slate-400">{text.shared}</p>}
    <input type="hidden" name="id" value={life.id} />
    <fieldset disabled={!life.canEdit || pending} className="space-y-5">
      <label className="block text-sm font-medium">{common.name}<input name="name" value={values.name} onChange={(event) => { event.currentTarget.setCustomValidity(""); setValue("name", event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(common.requiredName)} required maxLength={120} className={fieldClass} /></label>
      <label className="block text-sm font-medium">{common.relationship}<input name="relationship" value={values.relationship} onChange={(event) => { event.currentTarget.setCustomValidity(""); setValue("relationship", event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(common.requiredRelationship)} required maxLength={80} className={fieldClass} /></label>
      {life.canManagePosition ? <label className="block text-sm font-medium">{text.relationshipTo}
        <select name="relationshipTo" value={selectedReference} onChange={(event) => setValue("relationshipTo", event.target.value)} className={fieldClass}>
          {life.lineReferenceUnavailable && <option value="unavailable">{language === "es" ? "Parentesco por revisar" : "Relationship needs review"}</option>}
          <option value="owner">{text.owner}</option>
          {missingReference && <option value={selectedReference}>{text.previous}</option>}
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label> : <p className="text-sm text-slate-400">{life.hasTreeEntry ? text.positionUnchanged : text.detached}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium">{text.birthDate}<input name="birthDate" type="date" min="1000-01-01" value={values.birthDate} onChange={(event) => { event.currentTarget.setCustomValidity(""); setValue("birthDate", event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(common.invalidDate)} className={fieldClass} /></label>
        <label className="block text-sm font-medium">{text.birthYear}<input name="birthYear" type="number" min="1000" max="9999" value={values.birthYear} onChange={(event) => { event.currentTarget.setCustomValidity(""); setValue("birthYear", event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(text.invalidYear)} className={fieldClass} /></label>
        <label className="block text-sm font-medium">{text.passingDate}<input name="passingDate" type="date" min="1000-01-01" value={values.passingDate} onChange={(event) => { event.currentTarget.setCustomValidity(""); setValue("passingDate", event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(common.invalidDate)} className={fieldClass} /></label>
        <label className="block text-sm font-medium">{text.passingYear}<input name="deathYear" type="number" min="1000" max="9999" value={values.deathYear} onChange={(event) => { event.currentTarget.setCustomValidity(""); setValue("deathYear", event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(text.invalidYear)} className={fieldClass} /></label>
        <label className="block text-sm font-medium">{text.memorialDate}<input name="memorialDate" type="date" min="1000-01-01" value={values.memorialDate} onChange={(event) => { event.currentTarget.setCustomValidity(""); setValue("memorialDate", event.target.value); }} onInvalid={(event) => event.currentTarget.setCustomValidity(common.invalidDate)} className={fieldClass} /></label>
      </div>
      <label className="block text-sm font-medium">{text.story}<textarea name="story" maxLength={1000} rows={5} value={values.story} onChange={(event) => setValue("story", event.target.value)} className={`${fieldClass} py-3`} /></label>
      {life.canEditNotes && <label className="block text-sm font-medium">{text.notes}<textarea name="notes" maxLength={2000} rows={4} value={values.notes} onChange={(event) => setValue("notes", event.target.value)} className={`${fieldClass} py-3`} /></label>}
      <div>
        <p className="text-sm font-medium">{text.photo}</p>
        {photo && !source && <Image src={photo} alt={text.photoAlt(life.name)} width={160} height={160} unoptimized className="mt-3 h-40 w-40 rounded-xl object-cover" />}
        {life.canEdit && <>
          <label className="mt-3 block text-sm text-slate-300">{text.replace}<input ref={input} type="file" accept="image/*,.heic,.heif" disabled={preparing} onChange={(event) => void loadPhoto(event.currentTarget.files?.[0])} className={`${fieldClass} py-3`} /></label>
          {photo && !source && <div className="mt-2 flex gap-4 text-sm text-[color:var(--nsg-accent-light)]"><button type="button" disabled={preparing} onClick={adjustCurrentPhoto} className="underline">{text.adjust}</button><button type="button" disabled={preparing} onClick={() => setPhoto("")} className="underline">{common.removePhoto}</button></div>}
          {source && dimensions && <div className="mt-4 space-y-3">
            <div className="relative overflow-hidden rounded-xl border border-[color:var(--nsg-border)]/20" style={{ width: frameSize, height: frameSize }}>
              <Image src={source} alt={text.cropPreview} width={dimensions.width} height={dimensions.height} unoptimized className="absolute max-w-none" style={{ width: dimensions.width * scale, height: dimensions.height * scale, left: frameSize / 2 + offset.x, top: frameSize / 2 + offset.y, transform: "translate(-50%, -50%)" }} />
            </div>
            <label className="block text-sm">{text.zoom}<input aria-label={text.zoomPhoto} type="range" min="1" max="3" step="0.05" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="ml-3" /></label>
            <label className="block text-sm">{text.horizontal}<input aria-label={text.horizontalPhoto} type="range" min="-1" max="1" step="0.01" value={x} onChange={(event) => setX(Number(event.target.value))} className="ml-3" /></label>
            <label className="block text-sm">{text.vertical}<input aria-label={text.verticalPhoto} type="range" min="-1" max="1" step="0.01" value={y} onChange={(event) => setY(Number(event.target.value))} className="ml-3" /></label>
            <div className="flex gap-4 text-sm text-[color:var(--nsg-accent-light)]"><button type="button" disabled={preparing} onClick={() => void applyCrop()} className="underline">{text.applyCrop}</button><button type="button" disabled={preparing} onClick={cancelCrop} className="underline">{text.cancel}</button></div>
          </div>}
          {photoError && <div className="mt-2 text-sm"><p role="alert" className="text-rose-300">{photoError}</p><button type="button" onClick={cancelCrop} className="mt-2 text-[color:var(--nsg-accent-light)] underline">{text.discard}</button></div>}
          {preparing && <p role="status" className="mt-2 text-sm text-slate-400">{common.preparing}</p>}
        </>}
        <input type="hidden" name="photoData" value={photo} />
      </div>
      {life.hasTreeEntry && <><label className="flex items-start gap-3 text-sm"><input name="showOnTree" type="checkbox" checked={values.showOnTree} onChange={(event) => setValue("showOnTree", event.target.checked)} className="mt-1" />{text.show}</label>
      <p className="text-sm text-slate-400">{text.hideExplanation}</p></>}
    </fieldset>
    <p className="text-sm text-slate-400">{text.contributed(life.contributorName ?? "Honored Lives™", life.createdAt.slice(0, 10))}</p>
    {life.canEdit && <button type="submit" disabled={pending || preparing || Boolean(source) || Boolean(photoError)} className="min-h-12 rounded-full bg-[color:var(--nsg-accent)] px-7 py-3 text-sm font-semibold text-[color:var(--nsg-background)] disabled:opacity-60">{pending ? common.saving : text.save}</button>}
    {source && <p className="text-sm text-slate-400">{text.cropFirst}</p>}
    {state.error && <p role="alert" className="text-sm text-rose-300">{state.error}</p>}
    {state.success && <p role="status" className="text-sm text-[color:var(--nsg-accent-light)]">{state.success}</p>}
  </form>;
}
