"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { upload } from "@vercel/blob/client";
import { choosePersonalRecipient, personalRecipientOptions } from "@/lib/personal-recipient-options";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  loadMomentDraft,
  getFamilyPlaceholders,
  getTimeCapsuleRecipients,
  getPersonalMomentRecipients,
  publishMoment as publishMomentAction,
  saveMomentDraft,
} from "@/lib/moment-actions";
import { searchFamilyMomentMakers } from "@/app/actions/family-tree";
import {
  initialMomentDraft,
  type Audience,
  type ContentKind,
  type MediaContentKind,
  type MomentDraft,
  type MomentKind,
} from "@/lib/moment-types";
import { prepareMomentPhoto } from "@/lib/prepare-moment-photo";
import { beginMomentVideoUpload, completeMomentVideoUpload } from "@/lib/moment-video-actions";
import { getMomentVideoFormat, MAX_MOMENT_VIDEO_BYTES } from "@/lib/moment-video";
import { beginMomentAudioUpload, completeMomentAudioUpload } from "@/lib/moment-audio-actions";
import { getMomentAudioFormat, MAX_MOMENT_AUDIO_BYTES } from "@/lib/moment-audio";
import { formatTimeCapsuleInstant, timeCapsuleDelayMinutes, type DelayUnit } from "@/lib/time-capsule-schedule";
import { translateMomentEditorTemplate, translateMomentEditorText } from "@/lib/locales/moment-editor";
import InactivitySelection from "./inactivity-selection";
import { inactivityProtectionCopy } from "@/lib/locales/inactivity-release";
import type { MembershipPlan } from "@/lib/membership-plans";
import type { Language } from "@/lib/language";

const popularDelays: { label: string; amount: string; unit: DelayUnit; minutes: string }[] = [
  { label: "15 Min", amount: "15", unit: "minutes", minutes: "15" },
  { label: "1 Hour", amount: "1", unit: "hours", minutes: "60" },
  { label: "6 Hours", amount: "6", unit: "hours", minutes: "360" },
  { label: "12 Hours", amount: "12", unit: "hours", minutes: "720" },
  { label: "1 Day", amount: "1", unit: "days", minutes: "1440" },
  { label: "2 Days", amount: "2", unit: "days", minutes: "2880" },
  { label: "7 Days", amount: "7", unit: "days", minutes: "10080" },
  { label: "30 Days", amount: "30", unit: "days", minutes: "43200" },
];

const contentOptions: {
  value: ContentKind;
  icon: string;
  label: string;
  accept?: string;
}[] = [
  {
    value: "photo",
    icon: "📷",
    label: "Photo",
    accept: "image/*,.heic,.heif",
  },
  { value: "video", icon: "🎥", label: "Video", accept: ".mp4,.mov,.m4v,video/mp4,video/quicktime,video/x-m4v" },
  { value: "voice", icon: "🎤", label: "Audio", accept: ".mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/wav" },
  { value: "written", icon: "✍", label: "Written Message" },
];

const audiences: { value: Audience; label: string }[] = [
  { value: "public", label: "Public" },
  { value: "connections", label: "Connections Only" },
  { value: "family", label: "Family Only" },
  { value: "private", label: "Private" },
];

const occasions = [
  "18th Birthday",
  "Wedding Day",
  "Graduation",
  "Retirement",
  "Custom Date",
];

const config: Record<
  MomentKind,
  { title: string; icon: string; subtitle: string; prompt: string }
> = {
  shared: {
    title: "Shared Moment",
    icon: "❤️",
    subtitle: "A story to keep close and share with the people you choose.",
    prompt: "What would you like your loved ones to know about this moment?",
  },
  personal: {
    title: "Personal Moment",
    icon: "🔒",
    subtitle: "A private story, held with care and protected by your choices.",
    prompt: "Write the message or memory you want to keep personal.",
  },
  "cannot-open-until": {
    title: "Cannot Open Until™",
    icon: "⏳",
    subtitle: "Save a message with a future date or milestone. Timed opening and recipient access are currently limited to approved accounts.",
    prompt: "What would you like to tell them when that day arrives?",
  },
  "future-moment-maker": {
    title: "Future Moment Maker™",
    icon: "✨",
    subtitle: "Begin a collection for someone whose story is still unfolding.",
    prompt: "What would you like this person to know about their beginnings?",
  },
};

const fieldClassName =
  "mt-2 min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20";
const sectionClassName =
  "rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-7";
const secondaryButtonClassName =
  "inline-flex min-h-12 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/60 px-6 py-3 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:border-[color:var(--nsg-accent)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]";

export default function MomentEditor({ kind, timeCapsuleEnabled = false, inactivityReleaseEnabled = false, accountEmail = "", accountTimeZone = null, personalSendingEnabled = false, personalMediaEnabled = false, dateTakenEnabled = false, language = "en" }: { kind: MomentKind; timeCapsuleEnabled?: boolean; inactivityReleaseEnabled?: boolean; accountEmail?: string; accountTimeZone?: string | null; personalSendingEnabled?: boolean; personalMediaEnabled?: boolean; dateTakenEnabled?: boolean; language?: Language }) {
  const t = (message: string) => translateMomentEditorText(language, message);
  const tTemplate = (template: string, values: Record<string, string>) => translateMomentEditorTemplate(language, template, values);
  const router = useRouter();
  const [draft, setDraft] = useState<MomentDraft>(kind === "cannot-open-until" && timeCapsuleEnabled
    ? { ...initialMomentDraft, timeCapsuleRecipientKind: "current", releaseTimezone: accountTimeZone ?? "" } : initialMomentDraft);
  const [draftId, setDraftId] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [accessCodeSaved, setAccessCodeSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPhotoPreparing, setIsPhotoPreparing] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [isVideoUploading, setIsVideoUploading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoError, setVideoError] = useState("");
  const [familyPlaceholders, setFamilyPlaceholders] = useState<
    { id: string; name: string; relationship: string; represented: boolean }[]
  >([]);
  const [isAudioUploading, setIsAudioUploading] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioError, setAudioError] = useState("");
  const [recipients, setRecipients] = useState<{
    current: { id: string; name: string }[];
    future: { id: string; name: string; relationship: string }[];
    placeholders: { id: string; name: string; relationship: string }[];
  }>({ current: [], future: [], placeholders: [] });
  const [personalRecipients, setPersonalRecipients] = useState<{
    connections: { id: string; name: string }[];
    family: { id: string; name: string }[];
  }>({ connections: [], family: [] });
  const [recipientSearch, setRecipientSearch] = useState("");
  const [recipientSearchError, setRecipientSearchError] = useState("");
  const [previewNow, setPreviewNow] = useState<number | null>(null);
  const [sendFeedback, setSendFeedback] = useState<"sent" | "awaiting-claim" | "failed" | "uncertain" | null>(null);
  const [videoLimitPlan, setVideoLimitPlan] = useState<MembershipPlan["id"] | null>(null);
  const editorVisible = useRef(false);
  const resetAfterSend = useRef(false);
  const momentConfig = config[kind];
  const personalPeople = personalRecipientOptions(personalRecipients);
  const personalRecipientSelected = kind !== "personal" || !personalSendingEnabled ||
    (draft.personalRecipientKind === "family" ? personalRecipients.family : personalRecipients.connections)
      .some((person) => person.id === draft.personalRecipientId);
  const uploadedMediaEnabled = kind === "shared" || (kind === "cannot-open-until" && timeCapsuleEnabled) ||
    (kind === "personal" && personalSendingEnabled && personalMediaEnabled);
  const delayMinutes = timeCapsuleDelayMinutes(draft.delayAmount ?? "1", draft.delayUnit ?? "hours");
  const delayPreview = previewNow !== null && delayMinutes !== null
    && accountTimeZone ? formatTimeCapsuleInstant(previewNow + delayMinutes * 60000, accountTimeZone, language) : null;
  const datePreview = draft.releaseDate && draft.releaseTime
    ? formatTimeCapsuleInstant(`${draft.releaseDate}T${draft.releaseTime}:00Z`, "UTC", language) : null;

  const resetSentEditor = useCallback(() => {
    setDraft(kind === "cannot-open-until" && timeCapsuleEnabled
      ? { ...initialMomentDraft, timeCapsuleRecipientKind: "current", releaseTimezone: accountTimeZone ?? "" }
      : initialMomentDraft);
    setDraftId("");
    setAccessCodeSaved(false);
    setIsSaving(false);
    setIsPreviewOpen(false);
    setStatusMessage("");
    setSendFeedback(null);
  }, [kind, timeCapsuleEnabled, accountTimeZone, setDraft, setIsPreviewOpen]);

  useLayoutEffect(() => {
    editorVisible.current = true;
    return () => {
      editorVisible.current = false;
      if (!resetAfterSend.current) return;
      resetAfterSend.current = false;
      resetSentEditor();
    };
  }, [resetSentEditor]);

  useEffect(() => {
    if (kind !== "cannot-open-until" || !timeCapsuleEnabled) return;
    const update = () => setPreviewNow(Date.now());
    const initial = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 30000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, [kind, timeCapsuleEnabled]);

  useEffect(() => {
    let active = true;
    loadMomentDraft(kind)
      .then((result) => {
        if (!active) return;
        if ("error" in result) {
          setStatusMessage(result.error ?? "Your saved draft could not be loaded.");
        } else if (result.draft) {
          setDraft(kind === "cannot-open-until" && timeCapsuleEnabled
            ? { ...result.draft, releaseKind: "date", timeCapsuleRecipientKind: result.draft.timeCapsuleRecipientKind || "current" }
            : kind === "personal" ? { ...result.draft, personalRecipientKind: result.draft.personalRecipientKind || "connection" } : result.draft);
          setDraftId(result.draftId);
          setAccessCodeSaved(result.accessCodeSaved);
          setStatusMessage("Your saved draft has been restored.");
        }
        setIsReady(true);
      })
      .catch(() => {
        if (!active) return;
        setStatusMessage("Your saved draft could not be loaded. Please try again.");
        setIsReady(true);
      });
    return () => {
      active = false;
    };
  }, [kind, timeCapsuleEnabled]);

  useEffect(() => {
    if (!sendFeedback) return;
    const timer = window.setTimeout(() => {
      if (sendFeedback === "failed" || sendFeedback === "uncertain") setSendFeedback(null);
      else router.push(kind === "personal" ? "/personal-moments" : "/cannot-open-until");
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [kind, router, sendFeedback]);

  useEffect(() => {
    let active = true;
    getFamilyPlaceholders()
      .then((placeholders) => {
        if (active) setFamilyPlaceholders(placeholders);
      })
      .catch(() => {
        if (active) {
          setStatusMessage(
            "Family Placeholders could not be loaded. You can still create a moment.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (kind !== "cannot-open-until" || !timeCapsuleEnabled) return;
    let active = true;
    getTimeCapsuleRecipients().then((result) => {
      if (!active) return;
      if ("error" in result) setStatusMessage(result.error ?? "Recipients could not be loaded.");
      else setRecipients(result);
    }).catch(() => {
      if (active) setStatusMessage("Recipients could not be loaded. Please try again.");
    });
    return () => { active = false; };
  }, [kind, timeCapsuleEnabled]);

  useEffect(() => {
    if (kind !== "personal" || !personalSendingEnabled) return;
    let active = true;
    getPersonalMomentRecipients().then((result) => {
      if (!active) return;
      if ("error" in result) setStatusMessage(result.error ?? "Recipients could not be loaded.");
      else setPersonalRecipients(result);
    }).catch(() => {
      if (active) setStatusMessage("Recipients could not be loaded. Please try again.");
    });
    return () => { active = false; };
  }, [kind, personalSendingEnabled]);

  async function searchRecipients() {
    setRecipientSearchError("");
    try {
      const result = await searchFamilyMomentMakers(recipientSearch);
      if (result.error) {
        setRecipientSearchError(result.error);
        return;
      }
      setRecipients((current) => ({
        ...current,
        current: Array.from(new Map([
          ...current.current.map((person) => [person.id, person] as const),
          ...result.results.map((person) => [person.id, { id: person.id, name: person.displayName }] as const),
        ]).values()),
      }));
      if (!result.results.length) setRecipientSearchError("No searchable Moment Makers found.");
    } catch {
      setRecipientSearchError("The search could not be completed. Please try again.");
    }
  }

  function updateDraft<Key extends keyof MomentDraft>(
    key: Key,
    value: MomentDraft[Key],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    setStatusMessage("");
  }

  function toggleContent(content: ContentKind) {
    if (content === "photo") setPhotoError("");
    if (content === "video") {
      setVideoError("");
      setVideoLimitPlan(null);
    }
    if (content === "voice") setAudioError("");
    setDraft((current) => {
      const removing = current.content.includes(content);
      const attachmentNames = { ...current.attachmentNames };
      if ((content === "photo" || content === "video" || content === "voice") && removing) delete attachmentNames[content];
      return {
        ...current,
        content: removing
          ? current.content.filter((item) => item !== content)
          : [...current.content, content],
        attachmentNames,
        photoData: content === "photo" && removing ? "" : current.photoData,
        videoUploadId: content === "video" && removing ? "" : current.videoUploadId,
        audioUploadId: content === "voice" && removing ? "" : current.audioUploadId,
      };
    });
    setStatusMessage("");
  }

  async function handleMediaSelection(
    option: (typeof contentOptions)[number],
    input: HTMLInputElement,
  ) {
    const file = input.files?.[0];
    if (!file) return;
    input.value = "";
    setStatusMessage("");

    try {
      if (option.value === "photo") {
        setIsPhotoPreparing(true);
        setPhotoError("");
        setStatusMessage("Preparing your photo…");
        setDraft((current) => {
          const attachmentNames = { ...current.attachmentNames };
          delete attachmentNames.photo;
          return { ...current, photoData: "", attachmentNames };
        });
        const photo = await prepareMomentPhoto(file);
        setDraft((current) => ({
          ...current,
          photoData: photo.data,
          attachmentNames: { ...current.attachmentNames, photo: photo.name },
        }));
        setStatusMessage("Photo is ready to add.");
        return;
      }

      if (option.value === "video" && uploadedMediaEnabled) {
        setIsVideoUploading(true);
        setVideoProgress(0);
        setVideoError("");
        setVideoLimitPlan(null);
        setDraft((current) => {
          const attachmentNames = { ...current.attachmentNames };
          delete attachmentNames.video;
          return { ...current, videoUploadId: "", attachmentNames };
        });
        if (!getMomentVideoFormat(file.name)) throw new Error("Choose an MP4, MOV, or M4V video.");
        if (!file.size || file.size > MAX_MOMENT_VIDEO_BYTES) throw new Error("Choose a video up to 100 MiB.");
        const reservation = await beginMomentVideoUpload(file.name, file.size);
        if ("error" in reservation) throw new Error(reservation.error);
        setVideoLimitPlan(reservation.videoLimitPlan);
        await upload(reservation.pathname, file, {
          access: "private",
          handleUploadUrl: "/api/moment-video-upload",
          contentType: reservation.contentType,
          onUploadProgress: ({ percentage }) => setVideoProgress(Math.round(percentage)),
        });
        const completed = await completeMomentVideoUpload(reservation.id);
        if ("error" in completed) throw new Error(completed.error);
        setDraft((current) => ({
          ...current,
          videoUploadId: reservation.id,
          attachmentNames: { ...current.attachmentNames, video: file.name },
        }));
        setStatusMessage("Video is ready to add.");
        return;
      }

      if (option.value === "voice" && uploadedMediaEnabled) {
        setIsAudioUploading(true);
        setAudioProgress(0);
        setAudioError("");
        if (!getMomentAudioFormat(file.name)) throw new Error("Choose an MP3, M4A, or WAV audio file.");
        if (!file.size || file.size > MAX_MOMENT_AUDIO_BYTES) throw new Error("Choose audio up to 100 MiB.");
        const reservation = await beginMomentAudioUpload(file.name, file.size);
        if ("error" in reservation) throw new Error(reservation.error);
        await upload(reservation.pathname, file, {
          access: "private",
          handleUploadUrl: "/api/moment-audio-upload",
          contentType: reservation.contentType,
          onUploadProgress: ({ percentage }) => setAudioProgress(Math.round(percentage)),
        });
        const completed = await completeMomentAudioUpload(reservation.id);
        if ("error" in completed) throw new Error(completed.error);
        setDraft((current) => ({
          ...current,
          audioUploadId: reservation.id,
          attachmentNames: { ...current.attachmentNames, voice: file.name },
        }));
        setStatusMessage("Audio is ready to add.");
      }
    } catch (cause) {
      const message = cause instanceof Error
        ? cause.message
        : "The selected file could not be prepared. Please try again.";
      if (option.value === "photo") setPhotoError(message);
      if (option.value === "video") setVideoError(message);
      if (option.value === "voice") setAudioError(message);
      setStatusMessage(message);
    } finally {
      if (option.value === "photo") setIsPhotoPreparing(false);
      if (option.value === "video") setIsVideoUploading(false);
      if (option.value === "voice") setIsAudioUploading(false);
    }
  }

  async function saveDraft() {
    setIsSaving(true);
    try {
      const result = await saveMomentDraft(kind, draftId, draft);
      if ("error" in result) {
        setStatusMessage(result.error ?? "This draft could not be saved.");
      } else {
        setDraftId(result.draftId);
        setAccessCodeSaved(result.accessCodeSaved);
        setDraft((current) => ({ ...current, accessCode: "" }));
        setStatusMessage(
          (timeCapsuleEnabled && kind === "cannot-open-until") || kind === "personal"
            ? "Draft saved to your account. Photos, videos and audio are kept."
            : "Draft saved to your account. Photos and Shared Moment videos and audio are kept.",
        );
      }
    } catch {
      setStatusMessage("We couldn’t save this draft. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function publishMoment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const sendingTimeCapsule = kind === "cannot-open-until" && timeCapsuleEnabled;
    const sending = sendingTimeCapsule || (kind === "personal" && personalSendingEnabled);
    setIsSaving(true);
    setSendFeedback(null);
    setStatusMessage("");
    try {
      const result = await publishMomentAction(kind, draftId, sendingTimeCapsule ? { ...draft, releaseTimezone: accountTimeZone ?? "" } : draft);
      if ("error" in result) {
        setStatusMessage(result.error ?? "This moment could not be published.");
        if (sending) setSendFeedback("failed");
        setIsSaving(false);
      } else if (sending) {
        if (editorVisible.current) {
          resetAfterSend.current = true;
          setSendFeedback(!sendingTimeCapsule || draft.timeCapsuleRecipientKind === "current" ? "sent" : "awaiting-claim");
        } else {
          resetSentEditor();
        }
      } else {
        router.push("/dashboard?published=1");
      }
    } catch {
      setStatusMessage(sending
        ? tTemplate("We couldn’t confirm whether this Moment was sent. Check your {momentType} before trying again.", {
          momentType: t(sendingTimeCapsule ? "Cannot Open Until™ Moments" : "Personal Moments"),
        })
        : t("We couldn’t publish this moment. Please try again."));
      if (sending) setSendFeedback("uncertain");
      setIsSaving(false);
    }
  }

  const audienceLabel = t(audiences.find((audience) => audience.value === draft.audience)?.label ?? "Connections Only");

  return (
    <main className="relative min-h-screen overflow-hidden bg-[color:var(--nsg-background)] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--nsg-accent)_12%,transparent),transparent_58%)]"
      />
      <div className="relative mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
        <Link
          href="/create-moment"
          className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400 transition hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
        >
          ← {t("All Moment Types")}
        </Link>
        <header className="mx-auto mt-10 max-w-2xl text-center sm:mt-14">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
            {momentConfig.icon} {t("A story worth keeping")}
          </p>
          <h1 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-white sm:text-5xl">
            {t(momentConfig.title)}
          </h1>
          <p className="mx-auto mt-4 max-w-xl font-serif text-lg leading-7 text-slate-300 sm:text-xl">
            {kind === "cannot-open-until" && timeCapsuleEnabled
              ? t("Choose who this is for, create your Moment, and send it for a future date.")
              : t(momentConfig.subtitle)}
          </p>
        </header>

        <form
          onSubmit={publishMoment}
          className="mx-auto mt-9 max-w-3xl space-y-5 sm:mt-12"
        >
          {kind === "personal" && (personalSendingEnabled ? (
            <section aria-labelledby="personal-recipient-heading" className={sectionClassName}>
              <StepHeading number="01" id="personal-recipient-heading" title={t("Who is this Moment for?")} />
              <label className="mt-5 block text-sm text-slate-300">{t("Who would you like to send this to?")}
                <select required value={personalRecipientSelected ? draft.personalRecipientId ?? "" : ""} className={fieldClassName}
                  onInvalid={(event) => event.currentTarget.setCustomValidity(t("Select a person"))}
                  onChange={(event) => {
                    event.currentTarget.setCustomValidity("");
                    const id = event.target.value;
                    setDraft((current) => ({ ...current, ...choosePersonalRecipient(personalPeople, id, current) }));
                  }}>
                  <option value="">{t("Select a person")}</option>
                  {personalPeople.map((person) =>
                    <option key={person.id} value={person.id}>{person.name}</option>)}
                </select>
              </label>
              {!personalRecipientSelected && <p className="mt-2 text-sm text-slate-400">{t("Select a recipient before creating your Moment.")}</p>}
            </section>
          ) : <p role="status" className={sectionClassName}>{t("Personal Moment sending is being prepared. You can continue saving drafts, but sending is not available yet.")}</p>)}
          {kind === "cannot-open-until" && timeCapsuleEnabled && (
            <section aria-labelledby="recipient-heading" className={sectionClassName}>
              <StepHeading number="01" id="recipient-heading" title={t("Who is this for?")} />
              <label className="mt-5 block text-sm text-slate-300">
                {draft.timeCapsuleRecipientKind === "future" ? "Future Moment Maker™" : draft.timeCapsuleRecipientKind === "placeholder" ? "Family Placeholder™" : "Recipient · Connected Life™"}
                <select required value={draft.timeCapsuleRecipientId ?? ""} className={fieldClassName}
                  onInvalid={(event) => event.currentTarget.setCustomValidity(t("Select a person"))}
                  onChange={(event) => {
                    event.currentTarget.setCustomValidity("");
                    updateDraft("timeCapsuleRecipientId", event.target.value);
                  }}>
                  <option value="">{t("Select a person")}</option>
                  {(draft.timeCapsuleRecipientKind === "future" ? recipients.future
                    : draft.timeCapsuleRecipientKind === "placeholder" ? recipients.placeholders : recipients.current).map((person) =>
                    <option key={person.id} value={person.id}>{person.name}{"relationship" in person ? ` · ${person.relationship}` : ""}</option>)}
                </select>
              </label>
              <fieldset className="mt-5">
                <legend className="text-sm text-slate-300">{t("Is this for a Future Moment Maker™?")}</legend>
                <div className="mt-3 flex gap-6 text-sm text-slate-200">
                  {([{ label: t("No"), value: "current" }, { label: t("Yes"), value: "future" }] as const).map((option) =>
                    <label key={option.value} className="flex items-center gap-2">
                      <input type="radio" name="future-recipient" checked={option.value === "future" ? draft.timeCapsuleRecipientKind === "future" : draft.timeCapsuleRecipientKind !== "future"}
                        onChange={() => setDraft((current) => ({ ...current, timeCapsuleRecipientKind: option.value, timeCapsuleRecipientId: "" }))}
                        className="h-4 w-4 accent-[color:var(--nsg-accent)]" />{option.label}
                    </label>)}
                </div>
              </fieldset>
              {draft.timeCapsuleRecipientKind !== "future" && <button type="button" className="mt-4 text-sm text-[color:var(--nsg-accent-light)] underline"
                onClick={() => setDraft((current) => ({ ...current, timeCapsuleRecipientKind: current.timeCapsuleRecipientKind === "placeholder" ? "current" : "placeholder", timeCapsuleRecipientId: "" }))}>
                {t(draft.timeCapsuleRecipientKind === "placeholder" ? "Choose a Connected Life™ instead" : "Choose a Family Placeholder™ instead")}
              </button>}
              {draft.timeCapsuleRecipientKind === "current" && <div className="mt-4">
                <label className="block text-sm text-slate-300">{t("Find a searchable Moment Maker")}
                  <input value={recipientSearch} onChange={(event) => setRecipientSearch(event.target.value)} className={fieldClassName} />
                </label>
                <button type="button" className={`${secondaryButtonClassName} mt-3`} onClick={() => void searchRecipients()}>{t("Search")}</button>
                {recipientSearchError && <p role="status" className="mt-2 text-sm text-amber-300">{t(recipientSearchError)}</p>}
              </div>}
              <p className="mt-3 text-sm text-slate-400">{t("Choose an existing NSG person. Future Moment Makers™ and Family Placeholders™ receive their Moment after an owner-approved claim.")}</p>
            </section>
          )}
          <section aria-labelledby="story-heading" className={sectionClassName}>
            <StepHeading number={(kind === "cannot-open-until" && timeCapsuleEnabled) || (kind === "personal" && personalSendingEnabled) ? "02" : "01"} id="story-heading" title={t("Your Story")} />
            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="moment-title" className="block text-sm text-slate-300">
                  {t("Moment Title")}
                </label>
                <input
                  id="moment-title"
                  required
                  onInvalid={(event) => event.currentTarget.setCustomValidity(t("Add a title of 200 characters or fewer."))}
                  disabled={!personalRecipientSelected}
                  value={draft.title}
                  onChange={(event) => {
                    event.currentTarget.setCustomValidity("");
                    updateDraft("title", event.target.value);
                  }}
                  placeholder={t("Give this moment a name")}
                  className={fieldClassName}
                />
              </div>
              <div>
                <label htmlFor="moment-story" className="block text-sm text-slate-300">
                  {t("Tell the story")}
                </label>
                <textarea
                  id="moment-story"
                  disabled={!personalRecipientSelected}
                  rows={5}
                  value={draft.story}
                  onChange={(event) => updateDraft("story", event.target.value)}
                  placeholder={t(momentConfig.prompt)}
                  className={`${fieldClassName} py-3 leading-6`}
                />
              </div>
              <div>
                <label htmlFor="moment-tags" className="block text-sm text-slate-300">
                  {t("Tags")} <span className="text-slate-500">{t("(optional)")}</span>
                </label>
                <input
                  id="moment-tags"
                  disabled={!personalRecipientSelected}
                  value={draft.tags}
                  onChange={(event) => updateDraft("tags", event.target.value)}
                  placeholder={t("Family, celebration, a day to remember...")}
                  className={fieldClassName}
                />
              </div>
              {kind === "shared" && dateTakenEnabled && <div>
                <label htmlFor="moment-date-taken" className="block text-sm text-slate-300">
                  {t("Date Taken")} <span className="text-slate-500">{t("(optional)")}</span>
                </label>
                <input id="moment-date-taken" type="date" value={draft.dateTaken ?? ""}
                  onChange={(event) => updateDraft("dateTaken", event.target.value)}
                  className={fieldClassName} />
              </div>}
            </div>
          </section>

          <section aria-labelledby="content-heading" className={sectionClassName}>
            {kind === "cannot-open-until" && timeCapsuleEnabled ? <h2 id="content-heading" className="font-serif text-2xl text-white">{t("Bring This Moment To Life")}</h2> : <StepHeading
              number={kind === "personal" && personalSendingEnabled ? "03" : "02"}
              id="content-heading"
              title={t("Bring This Moment To Life")}
            />}
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {t("Choose one or more ways to tell this story.")}
            </p>
            <fieldset className="mt-5 grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">{t("Choose moment content")}</legend>
              {contentOptions.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4 text-sm text-white transition hover:border-[color:var(--nsg-accent)]/35 has-[:checked]:border-[color:var(--nsg-accent)]/60 has-[:checked]:bg-[color:var(--nsg-accent)]/[0.06]"
                >
                  <input
                    type="checkbox"
                    checked={draft.content.includes(option.value)}
                    disabled={!personalRecipientSelected || (option.value === "photo" && (isPhotoPreparing || (kind === "personal" && personalSendingEnabled && !personalMediaEnabled && !draft.content.includes("photo")))) ||
                      (option.value === "video" && (isVideoUploading ||
                        (!uploadedMediaEnabled && !draft.content.includes("video")))) ||
                      (option.value === "voice" && (isAudioUploading ||
                        (!uploadedMediaEnabled && !draft.content.includes("voice"))))}
                    onChange={() => toggleContent(option.value)}
                    className="h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                  />
                  <span aria-hidden="true" className="text-xl">
                    {option.icon}
                  </span>
                  {t(option.label)}
                  {(option.value === "video" || option.value === "voice") && !uploadedMediaEnabled && (
                    <span className="text-xs text-slate-400">
                      {kind === "personal" && personalSendingEnabled
                        ? t("(Not available for sending yet)")
                        : kind === "cannot-open-until"
                          ? t("(Available to approved accounts)")
                          : t("(Shared Moments and approved Cannot Open Until™ accounts only)")}
                    </span>
                  )}
                </label>
              ))}
            </fieldset>
            {kind === "personal" && personalSendingEnabled && !personalMediaEnabled && <p className="mt-3 text-sm text-slate-400">{t("Photos, audio, and video are not available for Personal Moment sending yet. Existing media drafts remain saved; remove media before sending.")}</p>}

            {contentOptions
              .filter(
                (option): option is (typeof contentOptions)[number] & {
                  value: MediaContentKind;
                } =>
                  option.value !== "written" &&
                  draft.content.includes(option.value),
              )
              .map((option) => (
                <div key={option.value} className="mt-4">
                  <label
                    htmlFor={`moment-${option.value}`}
                    className="block text-sm text-slate-300"
                  >
                    {`${option.icon} ${t(`Add ${option.value === "voice" ? "audio" : `a ${option.label.toLowerCase()}`}`)}`}
                  </label>
                  <input
                    id={`moment-${option.value}`}
                    type="file"
                    accept={option.accept}
                    disabled={!isReady || isSaving ||
                      (option.value === "photo" && isPhotoPreparing) ||
                      (option.value === "video" && (isVideoUploading || !uploadedMediaEnabled)) ||
                      (option.value === "voice" && (isAudioUploading || !uploadedMediaEnabled))}
                    onChange={(event) =>
                      void handleMediaSelection(option, event.currentTarget)
                    }
                    className="mt-2 block w-full cursor-pointer rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 text-sm text-slate-300 file:mr-4 file:min-h-12 file:border-0 file:bg-[color:var(--nsg-accent)]/15 file:px-4 file:font-medium file:text-[color:var(--nsg-accent-light)] hover:file:bg-[color:var(--nsg-accent)]/25"
                  />
                  {draft.attachmentNames[option.value] && (
                    <p className="mt-2 text-xs text-slate-400">
                      {t("Selected:")} {draft.attachmentNames[option.value]}
                    </p>
                  )}
                  {option.value === "photo" && draft.photoData && (
                    <Image
                      src={draft.photoData}
                      alt={t("Selected moment photo")}
                      width={1600}
                      height={1600}
                      unoptimized
                      className="mt-4 max-h-96 w-auto max-w-full rounded-xl object-contain"
                    />
                  )}
                  {option.value === "photo" && isPhotoPreparing && (
                    <p className="mt-2 text-xs text-slate-400" role="status">{t("Preparing your photo…")}</p>
                  )}
                  {option.value === "photo" && photoError && (
                    <p className="mt-2 text-xs text-amber-300" role="alert">{t(photoError)}</p>
                  )}
                  {option.value === "photo" && draft.attachmentNames.photo && !draft.photoData && (
                    <p className="mt-2 text-xs text-amber-300">
                      {t("This older draft saved only the file name. Choose the photo again to include it.")}
                    </p>
                  )}
                  {option.value === "video" && uploadedMediaEnabled && (
                    <p className="mt-2 text-xs text-slate-400">{t("MP4, MOV, or M4V, up to 100 MiB. Playback depends on your browser and video codec.")}</p>
                  )}
                  {option.value === "video" && videoLimitPlan && (
                    <div role="alert" className="mt-3 rounded-xl border border-[color:var(--nsg-accent)]/30 bg-white/[0.03] p-4 text-sm leading-6 text-slate-300">
                      <p className="mb-3 font-semibold text-white">{t("You’ve reached your video limit.")}</p>
                      <p className="mb-3">{t("You can still save this video as a draft, but publishing another video exceeds your current allowance.")}</p>
                      {videoLimitPlan !== "legacy-forever" && (
                        <Link href="/pricing" className="inline-flex min-h-11 items-center font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4">
                          {t("Upgrade Membership")}
                        </Link>
                      )}
                    </div>
                  )}
                  {option.value === "video" && isVideoUploading && (
                    <p className="mt-2 text-xs text-slate-400" role="status">{tTemplate("Uploading video: {progress}%", { progress: String(videoProgress) })}</p>
                  )}
                  {option.value === "video" && videoError && (
                    <p className="mt-2 text-xs text-amber-300" role="alert">{t(videoError)}</p>
                  )}
                  {option.value === "video" && uploadedMediaEnabled && draft.attachmentNames.video && !draft.videoUploadId && (
                    <p className="mt-2 text-xs text-amber-300">{t("This older draft saved only the file name. Choose the video again to include it.")}</p>
                  )}
                  {option.value === "voice" && uploadedMediaEnabled && (
                    <p className="mt-2 text-xs text-slate-400">{t("MP3, M4A, or WAV, up to 100 MiB. Playback depends on your browser and audio codec.")}</p>
                  )}
                  {option.value === "voice" && isAudioUploading && (
                    <p className="mt-2 text-xs text-slate-400" role="status">{tTemplate("Uploading audio: {progress}%", { progress: String(audioProgress) })}</p>
                  )}
                  {option.value === "voice" && audioError && (
                    <p className="mt-2 text-xs text-amber-300" role="alert">{t(audioError)}</p>
                  )}
                  {option.value === "voice" && draft.attachmentNames.voice && !draft.audioUploadId && (
                    <p className="mt-2 text-xs text-amber-300">
                      {tTemplate("This older draft saved only the file name. {nextStep}", {
                        nextStep: t(uploadedMediaEnabled ? "Choose the audio again to include it." : "Audio uploads are available for Shared Moments."),
                      })}
                    </p>
                  )}
                </div>
              ))}

            {draft.content.includes("written") && (
              <div className="mt-4">
                <label
                  htmlFor="written-message"
                  className="block text-sm text-slate-300"
                >
                  ✍ {t("Write a message to go with this moment")}
                </label>
                <textarea
                  id="written-message"
                  disabled={!personalRecipientSelected}
                  rows={4}
                  value={draft.writtenMessage}
                  onChange={(event) =>
                    updateDraft("writtenMessage", event.target.value)
                  }
                  placeholder={t("Write from the heart...")}
                  className={`${fieldClassName} py-3 leading-6`}
                />
              </div>
            )}
          </section>

          {kind === "personal" && (accessCodeSaved || draft.accessCodeRequired) && (
            <p role="status" className={`${sectionClassName} text-sm text-amber-300`}>
              This draft has an access code and cannot be sent yet. Its saved protection is retained.
            </p>
          )}
          {kind !== "personal" && <section aria-labelledby="purpose-heading" className={sectionClassName}>
            <StepHeading number="03" id="purpose-heading" title={t(purposeHeading(kind))} />
            {kind === "shared" && (
              <>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {t("Choose who may share in this story. Your Legacy Controls™ still guide what visitors can see.")}
                </p>
                <fieldset className="mt-5 space-y-3">
                  <legend className="sr-only">{t("Who can view this shared moment?")}</legend>
                  {audiences.map((audience) => (
                    <label
                      key={audience.value}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4 text-sm text-white transition hover:border-[color:var(--nsg-accent)]/30"
                    >
                      <input
                        type="radio"
                        name="audience"
                        value={audience.value}
                        checked={draft.audience === audience.value}
                        onChange={() => updateDraft("audience", audience.value)}
                        className="h-4 w-4 accent-[color:var(--nsg-accent)]"
                      />
                      {t(audience.label)}
                    </label>
                  ))}
                </fieldset>
              </>
            )}

            {kind === "cannot-open-until" && (
              <>
                <p className="mt-2 text-sm leading-6 text-slate-400">{t("Choose when this message will be ready to open.")}</p>
                {timeCapsuleEnabled && <fieldset className="mt-5 grid gap-3 sm:grid-cols-2">
                  <legend className="text-sm font-semibold text-slate-300">{t("Release Type")}</legend>
                  {([{ value: "date", label: "Open on specific date and time" }, { value: "delay", label: "Open after delay" }] as const).map((choice) =>
                    <label key={choice.value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4 text-sm text-white">
                      <input type="radio" name="time-capsule-release-mode" value={choice.value}
                        checked={(draft.timeCapsuleReleaseMode ?? "date") === choice.value}
                        onChange={() => updateDraft("timeCapsuleReleaseMode", choice.value)}
                        className="h-4 w-4 accent-[color:var(--nsg-accent)]" />
                      {t(choice.label)}
                    </label>)}
                </fieldset>}
                {!timeCapsuleEnabled && <fieldset className="mt-5 grid gap-3 sm:grid-cols-2">
                  <legend className="sr-only">{t("Choose a release type")}</legend>
                  {[
                    { value: "date" as const, label: "A specific date" },
                    { value: "occasion" as const, label: "A special occasion" },
                  ].map((choice) => (
                    <label
                      key={choice.value}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4 text-sm text-white"
                    >
                      <input
                        type="radio"
                        name="release-kind"
                        checked={draft.releaseKind === choice.value}
                        onChange={() => updateDraft("releaseKind", choice.value)}
                        className="h-4 w-4 accent-[color:var(--nsg-accent)]"
                      />
                      {t(choice.label)}
                    </label>
                  ))}
                </fieldset>}
                {timeCapsuleEnabled && draft.timeCapsuleReleaseMode === "delay" ? (
                  <div className="mt-5">
                    <p className="text-sm font-semibold text-slate-300">{t("Popular Delays")}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {popularDelays.map((delay) => <button key={delay.minutes} type="button"
                        aria-pressed={(draft.delayChoice ?? "60") === delay.minutes}
                        className={`${secondaryButtonClassName} aria-pressed:bg-[color:var(--nsg-accent)]/20`}
                        onClick={() => setDraft((current) => ({ ...current, delayChoice: delay.minutes, delayAmount: delay.amount, delayUnit: delay.unit }))}>
                        {t(delay.label)}
                      </button>)}
                      <button type="button" aria-pressed={draft.delayChoice === "custom"}
                        className={`${secondaryButtonClassName} aria-pressed:bg-[color:var(--nsg-accent)]/20`}
                        onClick={() => updateDraft("delayChoice", "custom")}>{t("Custom")}</button>
                    </div>
                    {draft.delayChoice === "custom" && <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm text-slate-300">{t("Amount")}
                        <input type="number" min="1" step="1" required value={draft.delayAmount ?? ""}
                          onInvalid={(event) => event.currentTarget.setCustomValidity(t("Enter a valid delay of at most 365 days."))}
                          onChange={(event) => {
                            event.currentTarget.setCustomValidity("");
                            updateDraft("delayAmount", event.target.value);
                          }} className={fieldClassName} />
                      </label>
                      <label className="block text-sm text-slate-300">{t("Unit")}
                        <select value={draft.delayUnit ?? "hours"} onChange={(event) => {
                          const unit = event.target.value;
                          if (unit === "minutes" || unit === "hours" || unit === "days") updateDraft("delayUnit", unit);
                        }} className={fieldClassName}>
                          <option value="minutes">{t("Minutes")}</option><option value="hours">{t("Hours")}</option><option value="days">{t("Days")}</option>
                        </select>
                      </label>
                    </div>}
                    <p className="mt-3 text-xs text-slate-400">{t("Choose a whole number from 1 minute to 365 days. The delay starts when you send.")}</p>
                    {delayMinutes === null && <p role="status" className="mt-2 text-sm text-amber-300">{t("Enter a valid delay of at most 365 days.")}</p>}
                  </div>
                ) : timeCapsuleEnabled || draft.releaseKind === "date" ? (
                  <div className={`mt-4 grid gap-4 ${timeCapsuleEnabled ? "sm:grid-cols-2" : ""}`}>
                    <label htmlFor="release-date" className="block min-w-0 text-sm text-slate-300">
                      {t("Open Date")}
                      <input
                        id="release-date"
                        type="date"
                        required={timeCapsuleEnabled}
                        onInvalid={(event) => event.currentTarget.setCustomValidity(t("Choose an open date for this moment."))}
                        value={draft.releaseDate}
                        onChange={(event) => {
                          event.currentTarget.setCustomValidity("");
                          updateDraft("releaseDate", event.target.value);
                        }}
                        className={`${fieldClassName} min-w-0`}
                      />
                    </label>
                    {timeCapsuleEnabled && <label className="block min-w-0 text-sm text-slate-300">{t("Open Time")}
                      <input type="time" required value={draft.releaseTime ?? "00:00"}
                        onInvalid={(event) => event.currentTarget.setCustomValidity(t("Choose a valid opening time."))}
                        onChange={(event) => {
                          event.currentTarget.setCustomValidity("");
                          updateDraft("releaseTime", event.target.value);
                        }} className={`${fieldClassName} min-w-0`} />
                    </label>}
                  </div>
                ) : (
                  <div className="mt-4">
                    <label htmlFor="occasion" className="block text-sm text-slate-300">
                      {t("Special Occasion")}
                    </label>
                    <select
                      id="occasion"
                      value={draft.occasion}
                      onChange={(event) =>
                        updateDraft("occasion", event.target.value)
                      }
                      className={fieldClassName}
                    >
                      {occasions.map((occasion) => (
                        <option key={occasion} value={occasion}>
                          {t(occasion)}
                        </option>
                      ))}
                    </select>
                    {draft.occasion === "Custom Date" && (
                      <input
                        type="date"
                        aria-label={t("Custom occasion date")}
                        value={draft.customOccasionDate}
                        onChange={(event) =>
                          updateDraft("customOccasionDate", event.target.value)
                        }
                        className={fieldClassName}
                      />
                    )}
                  </div>
                )}
                {timeCapsuleEnabled && <>
                  <p className="mt-4 text-sm text-slate-400">{accountTimeZone
                    ? t("Dates and times use your account’s local time.")
                    : t("Your local time is not available yet. Please wait or try again above.")}</p>
                  {draft.timeCapsuleReleaseMode === "delay" && delayPreview && <p className="mt-4 text-sm text-slate-300">
                    {tTemplate("Estimated if sent now: This Moment will unlock on {date}.", { date: delayPreview })}
                  </p>}
                  {draft.timeCapsuleReleaseMode !== "delay" && datePreview && <p className="mt-4 text-sm text-slate-300">
                    {tTemplate("This Moment is set to unlock on {date} in your local time.", { date: datePreview })}
                  </p>}
                </>}
              </>
            )}

            {kind === "future-moment-maker" && (
              <>
                <p className="mt-2 text-sm leading-6 text-slate-400">{t("Whose story are you beginning, and how are they connected to your family?")}</p>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="recipient-name" className="block text-sm text-slate-300">
                      {t("Recipient Name")}
                    </label>
                    <input
                      id="recipient-name"
                      value={draft.recipientName}
                      onChange={(event) =>
                        updateDraft("recipientName", event.target.value)
                      }
                      placeholder={t("e.g. Debbie Doe")}
                      className={fieldClassName}
                    />
                  </div>
                  <div>
                    <label htmlFor="relationship" className="block text-sm text-slate-300">
                      {t("Relationship")}
                    </label>
                    <input
                      id="relationship"
                      value={draft.relationship}
                      onChange={(event) =>
                        updateDraft("relationship", event.target.value)
                      }
                      placeholder={t("e.g. Daughter")}
                      className={fieldClassName}
                    />
                  </div>
                </div>
                <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4">
                  <input
                    type="checkbox"
                    checked={draft.createRecipient}
                    onChange={(event) =>
                      updateDraft("createRecipient", event.target.checked)
                    }
                    className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)]"
                  />
                  <span className="text-sm text-white">
                    {t("This person does not have an account yet")}
                  </span>
                </label>
                {draft.createRecipient && (
                  <p className="mt-3 rounded-xl border border-[color:var(--nsg-accent)]/20 bg-[color:var(--nsg-accent)]/[0.05] p-4 text-sm leading-6 text-slate-300">
                    {t("A Future Moment Maker™ profile will hold a place for their story until they are ready to claim it.")}
                  </p>
                )}
              </>
            )}
          </section>}

          {kind === "cannot-open-until" && timeCapsuleEnabled && inactivityReleaseEnabled && <section aria-labelledby="inactivity-heading" className={sectionClassName}>
            <StepHeading number="04" id="inactivity-heading" title={inactivityProtectionCopy[language].title} />
            <InactivitySelection language={language} email={accountEmail} value={draft.inactivityDuration ?? ""}
              onChange={(value) => updateDraft("inactivityDuration", value)} />
          </section>}
          {kind === "cannot-open-until" && draft.inactivityDuration && (!timeCapsuleEnabled || !inactivityReleaseEnabled) &&
            <section className={sectionClassName}>
              <p role="status" className="text-sm text-amber-300">{inactivityProtectionCopy[language].unavailable}</p>
              <button type="button" className={`${secondaryButtonClassName} mt-4`}
                onClick={() => updateDraft("inactivityDuration", "")}>{inactivityProtectionCopy[language].remove}</button>
            </section>}

          <section aria-labelledby="save-heading" className={sectionClassName}>
            {kind !== "cannot-open-until" && (kind !== "personal" || !personalSendingEnabled || Boolean(draft.familyPlaceholderId)) && (familyPlaceholders.length > 0 || Boolean(draft.familyPlaceholderId)) && (
              <div className="mb-6">
                <label
                  htmlFor="family-placeholder"
                  className="block text-sm font-medium text-slate-200"
                >
                  {t(familyPlaceholders.some((person) => person.represented)
                    ? "Attach to a person in your Legacy Tree" : "Attach to a Family Placeholder")}
                  {" "}<span className="text-slate-500">{t("(Optional)")}</span>
                </label>
                <select
                  id="family-placeholder"
                  value={draft.familyPlaceholderId}
                  onChange={(event) =>
                    updateDraft("familyPlaceholderId", event.target.value)
                  }
                  className={fieldClassName}
                >
                  <option value="">{t(familyPlaceholders.some((person) => person.represented)
                    ? "Do not attach to a person" : "Do not attach to a placeholder")}</option>
                  {draft.familyPlaceholderId && !familyPlaceholders.some((placeholder) => placeholder.id === draft.familyPlaceholderId) &&
                    <option value={draft.familyPlaceholderId}>{t("Previously selected placeholder (no longer available)")}</option>}
                  {familyPlaceholders.map((placeholder) => (
                    <option key={placeholder.id} value={placeholder.id}>
                      {placeholder.name} · {placeholder.relationship}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs leading-5 text-slate-400">{t("This written moment will be connected to the selected person in your Legacy Tree™. Your existing audience and access settings still apply.")}</p>
              </div>
            )}
            <StepHeading number={kind === "personal" ? (personalSendingEnabled ? "04" : "03") : kind === "cannot-open-until" && timeCapsuleEnabled && inactivityReleaseEnabled ? "05" : "04"} id="save-heading" title={t("Keep This Moment")} />
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {t("Save your progress or preview how this story will appear.")}
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={!isReady || isSaving || isPhotoPreparing || isVideoUploading || isAudioUploading || (kind === "cannot-open-until" && timeCapsuleEnabled && !accountTimeZone)}
                onClick={saveDraft}
                className={secondaryButtonClassName}
              >
                {isSaving ? t("Saving...") : t("Save Draft")}
              </button>
              <button
                type="button"
                onClick={() => setIsPreviewOpen(true)}
                className={secondaryButtonClassName}
              >
                {t("Preview")}
              </button>
            </div>
            <p
              role="status"
              aria-live="polite"
              className="mt-4 min-h-6 text-sm text-[color:var(--nsg-accent-light)]"
            >
              {t(statusMessage)}
            </p>
          </section>

          <button
            type="submit"
            disabled={!isReady || isSaving || isPhotoPreparing || isVideoUploading || isAudioUploading || (kind === "personal" && !personalSendingEnabled)}
            className="min-h-14 w-full rounded-full bg-[color:var(--nsg-accent)] px-8 py-4 text-sm font-semibold tracking-wide text-[color:var(--nsg-background)] shadow-lg shadow-[color:var(--nsg-accent)]/10 transition hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] sm:text-base"
          >
            {isSaving ? t("Saving...") : (kind === "cannot-open-until" && timeCapsuleEnabled) || (kind === "personal" && personalSendingEnabled) ? t("Send Moment") : t("Publish Moment")}
          </button>
          {sendFeedback && <p role="status" className="text-center text-sm font-semibold text-[color:var(--nsg-accent-light)]">
            {sendFeedback === "sent" ? t("Moment sent successfully.")
              : sendFeedback === "awaiting-claim" ? t("Moment saved successfully. The recipient will need an approved claim.")
              : sendFeedback === "failed" ? t("Delivery failed. See the message above.")
              : t("Delivery could not be confirmed. See the message above.")}
          </p>}
        </form>

        <div className="py-10 text-center">
          <p className="font-serif text-xl leading-relaxed text-white">
            {t("Build it today.")}
            <br />
            {t("Leave it forever.")}
          </p>
        </div>
      </div>

      {isPreviewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsPreviewOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="moment-preview-heading"
            className="my-auto w-full max-w-2xl rounded-3xl border border-[color:var(--nsg-accent)]/30 bg-[color:var(--nsg-background)] p-6 shadow-2xl shadow-black/50 sm:p-9"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--nsg-accent)]">
                  {momentConfig.icon} {t(momentConfig.title)}
                </p>
                <h2
                  id="moment-preview-heading"
                  className="mt-2 font-serif text-2xl text-white sm:text-3xl"
                >
                  {draft.title || t("Your Moment")}
                </h2>
              </div>
              <button
                type="button"
                aria-label={t("Close preview")}
                onClick={() => setIsPreviewOpen(false)}
                className="rounded-full border border-[color:var(--nsg-border)]/10 px-3 py-1 text-xl text-slate-300 transition hover:border-[color:var(--nsg-accent)]/40 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
              >
                ×
              </button>
            </div>
            <div className="mt-6 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-7">
              <p className="whitespace-pre-wrap leading-7 text-slate-300">
                {draft.story || t("Your story will appear here.")}
              </p>
              {draft.content.includes("written") && draft.writtenMessage && (
                <p className="mt-5 whitespace-pre-wrap border-l-2 border-[color:var(--nsg-accent)]/50 pl-4 font-serif leading-7 text-white">
                  {draft.writtenMessage}
                </p>
              )}
              {draft.content.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {draft.content.map((contentType) => {
                    const content = contentOptions.find(
                      (option) => option.value === contentType,
                    );
                    const fileName =
                      contentType === "written"
                        ? undefined
                        : draft.attachmentNames[contentType];
                    return (
                      <span
                        key={contentType}
                        className="rounded-full border border-[color:var(--nsg-border)]/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300"
                      >
                        {content?.icon} {fileName || (content && t(content.label))}
                      </span>
                    );
                  })}
                </div>
              )}
              {draft.tags.trim() && (
                <p className="mt-5 text-sm text-[color:var(--nsg-accent-light)]">{draft.tags}</p>
              )}
              <p className="mt-6 border-t border-[color:var(--nsg-border)]/10 pt-4 text-xs text-slate-500">
                {kind === "shared" && `${t("Shared with")}: ${audienceLabel}`}
                {kind === "personal" &&
                  `${t("Personal Moment")}${draft.accessCodeRequired ? t(" · Access code protected") : t(" · Private")}`}
                {kind === "cannot-open-until" &&
                  `Cannot Open Until™ · ${
                    timeCapsuleEnabled && draft.timeCapsuleReleaseMode === "delay"
                      ? delayPreview ? tTemplate("Estimated opening: {date}", { date: delayPreview }) : t("Choose a valid delay")
                    : draft.releaseKind === "date"
                      ? `${draft.releaseDate || t("Choose an open date")}${timeCapsuleEnabled && draft.releaseDate ? tTemplate(" at {time} (your local time)", { time: draft.releaseTime ?? "00:00" }) : ""}`
                      : draft.occasion === "Custom Date"
                        ? draft.customOccasionDate || t("Choose a custom date")
                        : t(draft.occasion)
                  }`}
                {kind === "future-moment-maker" &&
                  `${t("For {recipient}").replace("{recipient}", draft.recipientName || t("your Future Moment Maker™"))}${
                    draft.relationship ? tTemplate(" · {relationship}", { relationship: draft.relationship }) : ""
                  }`}
              </p>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setIsPreviewOpen(false)}
                className={secondaryButtonClassName}
              >
                {t("Return To Editing")}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function purposeHeading(kind: MomentKind) {
  switch (kind) {
    case "shared":
      return "Choose Your Audience";
    case "personal":
      return "Protect This Memory";
    case "cannot-open-until":
      return "Choose When It Opens";
    case "future-moment-maker":
      return "Who Is This Moment For?";
  }
}

function StepHeading({
  number,
  id,
  title,
}: {
  number: string;
  id: string;
  title: string;
}) {
  return (
    <div className="flex items-start gap-4">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/35 bg-[color:var(--nsg-accent)]/10 text-xs font-semibold tracking-wide text-[color:var(--nsg-accent-light)]"
      >
        {number}
      </span>
      <h2 id={id} className="pt-1 font-serif text-xl text-white sm:text-2xl">
        {title}
      </h2>
    </div>
  );
}
