"use client";

import NextImage from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { saveProfile, saveProfilePhoto } from "@/app/actions/profile";
import { isHeicFile, toSupportedImage } from "@/lib/convert-image";
import ProfileLocations from "@/app/profile-locations";
import { constrainOffset, createCroppedPhoto, type CropOffset, type ImageDimensions } from "@/lib/photo-crop";
import type { Language } from "@/lib/language";
import { profileEditorMessages, profilePhotoError } from "@/lib/locales/profile-editor";

const acceptedTypes = [
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
  "image/webp",
];
const photoPreparationTimeoutMs = 60_000;
const mottoCharacterLimit = 120;
const locationSuggestions = [
  "Lakeside",
  "San Diego, California",
  "Los Angeles, California",
  "San Francisco, California",
  "Phoenix, Arizona",
  "Denver, Colorado",
  "Miami, Florida",
  "Orlando, Florida",
  "Atlanta, Georgia",
  "Chicago, Illinois",
  "Boston, Massachusetts",
  "Detroit, Michigan",
  "Minneapolis, Minnesota",
  "Las Vegas, Nevada",
  "New York, New York",
  "Charlotte, North Carolina",
  "Portland, Oregon",
  "Philadelphia, Pennsylvania",
  "Nashville, Tennessee",
  "Austin, Texas",
  "Dallas, Texas",
  "Houston, Texas",
  "Seattle, Washington",
  "Washington, D.C.",
  "Alabama",
  "Alaska",
  "Arizona",
  "Arkansas",
  "California",
  "Colorado",
  "Connecticut",
  "Delaware",
  "Florida",
  "Georgia",
  "Hawaii",
  "Idaho",
  "Illinois",
  "Indiana",
  "Iowa",
  "Kansas",
  "Kentucky",
  "Louisiana",
  "Maine",
  "Maryland",
  "Massachusetts",
  "Michigan",
  "Minnesota",
  "Mississippi",
  "Missouri",
  "Montana",
  "Nebraska",
  "Nevada",
  "New Hampshire",
  "New Jersey",
  "New Mexico",
  "New York",
  "North Carolina",
  "North Dakota",
  "Ohio",
  "Oklahoma",
  "Oregon",
  "Pennsylvania",
  "Rhode Island",
  "South Carolina",
  "South Dakota",
  "Tennessee",
  "Texas",
  "Utah",
  "Vermont",
  "Virginia",
  "Washington",
  "West Virginia",
  "Wisconsin",
  "Wyoming",
];
function withPhotoTimeout<T>(operation: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(
      () =>
        reject(
          new Error(
            "Preparing this photo took too long. Please try a smaller image or another photo.",
          ),
        ),
      photoPreparationTimeoutMs,
    );
    operation.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

type ProfileEditorProps = {
  language: Language;
  displayName: string;
  descriptorOne: string;
  descriptorTwo: string;
  descriptorThree: string;
  bio: string;
  birthplace: string;
  location: string;
  personalMotto: string;
  profilePhoto: string | null;
};

const inputClassName =
  "mt-2 min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20";

export default function ProfileEditor({
  language,
  displayName,
  descriptorOne,
  descriptorTwo,
  descriptorThree,
  bio,
  birthplace,
  location,
  personalMotto,
  profilePhoto,
}: ProfileEditorProps) {
  const messages = profileEditorMessages[language];
  const fileInput = useRef<HTMLInputElement>(null);
  const cropFrame = useRef<HTMLDivElement>(null);
  const sourceImage = useRef<HTMLImageElement>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const photoAttempt = useRef(0);
  const dragStart = useRef<{
    pointerX: number;
    pointerY: number;
    offset: CropOffset;
  } | null>(null);
  const [preview, setPreview] = useState(profilePhoto);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<ImageDimensions | null>(null);
  const [cropFrameSize, setCropFrameSize] = useState(0);
  const [isPhotoPreparing, setIsPhotoPreparing] = useState(false);
  const [photoPreparationError, setPhotoPreparationError] = useState<
    string | null
  >(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<CropOffset>({ x: 0, y: 0 });
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageVisible, setMessageVisible] = useState(false);
  const [motto, setMotto] = useState(personalMotto);
  const [currentLocation, setCurrentLocation] = useState(location);
  const [isSaving, startSaving] = useTransition();
  const [isPhotoSaving, startPhotoSaving] = useTransition();

  useEffect(() => {
    if (!message) return;
    const fadeTimeout = window.setTimeout(
      () => setMessageVisible(false),
      3600,
    );
    const clearTimeoutId = window.setTimeout(() => setMessage(null), 4100);
    return () => {
      window.clearTimeout(fadeTimeout);
      window.clearTimeout(clearTimeoutId);
    };
  }, [message]);

  function showMessage(nextMessage: string) {
    setMessageVisible(true);
    setMessage(nextMessage);
  }

  useEffect(
    () => () => {
      photoAttempt.current += 1;
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!sourceUrl || !cropFrame.current) return;
    const frame = cropFrame.current;
    const observer = new ResizeObserver((entries) => {
      setCropFrameSize(entries[0]?.contentRect.width ?? frame.clientWidth);
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [sourceUrl]);

  function releaseSource() {
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    sourceUrlRef.current = null;
    setSourceUrl(null);
    setDimensions(null);
    setCropFrameSize(0);
    setOffset({ x: 0, y: 0 });
    setZoom(1);
  }

  function cancelPhotoEdit() {
    if (isPhotoSaving) return;
    releaseSource();
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (isPhotoSaving) {
      input.value = "";
      return;
    }

    const attempt = ++photoAttempt.current;
    let stage = "selection";
    let active = true;
    const logStage = (
      nextStage: string,
      details?: Record<string, number | string>,
    ) => {
      if (!active || attempt !== photoAttempt.current) return;
      stage = nextStage;
      console.info("[profile-photo]", { attempt, stage, ...details });
    };
    logStage("file selected", { sizeBytes: file.size, type: file.type });
    setError(null);
    setPhotoPreparationError(null);
    setMessage(null);
    input.value = "";
    setIsPhotoPreparing(true);
    try {
      logStage("input validation started");
      if (file.size > 20 * 1024 * 1024) {
        throw new Error("Choose an image smaller than 20 MB.");
      }
      const mimeType = file.type.toLowerCase();
      const supportedExtension = /\.(jpe?g|png|webp)$/i.test(file.name);
      if (
        !acceptedTypes.includes(mimeType) &&
        !supportedExtension &&
        !(await withPhotoTimeout(isHeicFile(file, logStage)))
      ) {
        throw new Error("Choose a JPG, JPEG, PNG, WEBP, HEIC, or HEIF image.");
      }
      if (attempt !== photoAttempt.current) return;
      logStage("input validation completed");
      logStage("image processing started");
      const supportedFile = await withPhotoTimeout(
        toSupportedImage(file, (conversionStage) => logStage(conversionStage)),
      );
      if (attempt !== photoAttempt.current) return;
      logStage("conversion completed", { sizeBytes: supportedFile.size });
      const supportedMimeType = supportedFile.type.toLowerCase();
      if (
        !acceptedTypes.includes(supportedMimeType) &&
        !/\.(jpe?g|png|webp)$/i.test(supportedFile.name)
      ) {
        throw new Error("Choose a JPG, JPEG, PNG, WEBP, HEIC, or HEIF image.");
      }
      const nextSource = URL.createObjectURL(supportedFile);
      const image = new window.Image();
      let nextDimensions: ImageDimensions;
      try {
        logStage("image decode started");
        nextDimensions = await withPhotoTimeout(
          new Promise<ImageDimensions>((resolve, reject) => {
            image.onload = () =>
              resolve({ width: image.naturalWidth, height: image.naturalHeight });
            image.onerror = () => reject(new Error("This image could not be opened."));
            image.src = nextSource;
          }),
        );
      } catch (cause) {
        URL.revokeObjectURL(nextSource);
        throw cause;
      } finally {
        image.onload = null;
        image.onerror = null;
      }
      if (attempt !== photoAttempt.current) {
        URL.revokeObjectURL(nextSource);
        return;
      }
      logStage("image decode completed", nextDimensions);
      logStage("file opened");
      logStage("image processing completed");
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      sourceUrlRef.current = nextSource;
      setDimensions(nextDimensions);
      setOffset({ x: 0, y: 0 });
      setZoom(1);
      setSourceUrl(nextSource);
      logStage("crop editor opened");
    } catch (cause) {
      console.error("[profile-photo] preparation failed", {
        attempt,
        stage,
        errorType: cause instanceof Error ? cause.name : "unknown",
      });
      if (attempt === photoAttempt.current) {
        setPhotoPreparationError(
          profilePhotoError(cause, language, messages.preparationFailure),
        );
      }
    } finally {
      active = false;
      if (attempt === photoAttempt.current) setIsPhotoPreparing(false);
    }
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dimensions || !cropFrame.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      offset,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragStart.current || !dimensions || !cropFrame.current) return;
    const start = dragStart.current;
    setOffset(
      constrainOffset(
        {
          x: start.offset.x + event.clientX - start.pointerX,
          y: start.offset.y + event.clientY - start.pointerY,
        },
        dimensions,
        cropFrame.current.clientWidth,
        zoom,
      ),
    );
  }

  function handleZoomChange(value: number) {
    setZoom(value);
    if (!dimensions || !cropFrame.current) return;
    setOffset((current) =>
      constrainOffset(
        current,
        dimensions,
        cropFrameSize,
        value,
      ),
    );
  }

  function handleSaveCroppedPhoto() {
    const image = sourceImage.current;
    if (!image || !dimensions || cropFrameSize <= 0) {
      console.error("[profile-photo] crop editor not ready", {
        attempt: photoAttempt.current,
      });
      setError(messages.notReady);
      return;
    }
    setError(null);
    setMessage(null);
    const imageDimensions = dimensions;
    const cropOffset = offset;
    const frameSize = cropFrameSize;
    const cropZoom = zoom;
    const attempt = photoAttempt.current;
    let stage = "crop save started";
    const logStage = (
      nextStage: string,
      details?: Record<string, number | string>,
    ) => {
      stage = nextStage;
      console.info("[profile-photo]", { attempt, stage, ...details });
    };

    startPhotoSaving(async () => {
      try {
        logStage("crop save started");
        logStage("crop processing started");
        const crop = await createCroppedPhoto(
          image,
          imageDimensions,
          cropOffset,
          frameSize,
          cropZoom,
          logStage,
        );
        logStage("crop processing completed");
        logStage("upload started");
        const result = await saveProfilePhoto(crop);
        if (result.error) {
          console.error("[profile-photo] upload failed", {
            attempt,
            stage,
            reason: "server rejected photo",
          });
          setError(result.error);
          return;
        }
        logStage("upload succeeded");
        setPreview(crop);
        showMessage(result.success ?? messages.photoSaved);
        releaseSource();
      } catch (cause) {
        console.error(stage === "upload started"
          ? "[profile-photo] upload failed"
          : "[profile-photo] save failed", {
          attempt,
          stage,
          errorType: cause instanceof Error ? cause.name : "unknown",
        });
        setError(
          profilePhotoError(cause, language, messages.cropSaveFailure),
        );
      }
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const formData = new FormData(event.currentTarget);
    setError(null);
    setMessage(null);

    startSaving(async () => {
      try {
        const result = await saveProfile(formData);
        if (result.error) {
          setError(result.error);
          return;
        }
        showMessage(result.success ?? messages.profileSaved);
      } catch {
        setError(messages.profileSaveFailure);
      }
    });
  }

  const displayScale =
    dimensions && cropFrameSize > 0
      ? Math.max(
          cropFrameSize / dimensions.width,
          cropFrameSize / dimensions.height,
        ) * zoom
      : 1;

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <section aria-labelledby="profile-photo-heading">
        <h2
          id="profile-photo-heading"
          className="font-serif text-xl text-white sm:text-2xl"
        >
          {messages.photo}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          {messages.photoIntro}
        </p>
        <div className="group relative mx-auto mt-5 aspect-square w-full max-w-[32rem] overflow-hidden rounded-2xl border border-[color:var(--nsg-accent)]/30 bg-gradient-to-br from-[#344255] via-[#172437] to-[#101827]">
          {preview ? (
            <NextImage
              src={preview}
              alt={messages.photoPreview(displayName)}
              fill
              unoptimized
              sizes="(max-width: 640px) calc(100vw - 3rem), 512px"
              className="object-cover object-center"
            />
          ) : (
            <svg
              aria-hidden="true"
              viewBox="0 0 160 160"
              fill="none"
              className="absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 text-[color:var(--nsg-accent)]/25 sm:h-56 sm:w-56"
            >
              <circle cx="80" cy="52" r="30" fill="currentColor" />
              <path
                d="M25 145c4-33 25-51 55-51s51 18 55 51"
                fill="currentColor"
              />
            </svg>
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[color:var(--nsg-background)]/80 via-transparent to-transparent"
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            aria-label={messages.upload}
            title={messages.upload}
            disabled={isPhotoPreparing || isPhotoSaving}
            className="absolute bottom-4 left-1/2 z-10 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full border border-[color:var(--nsg-accent)] bg-[color:var(--nsg-background)]/90 text-[color:var(--nsg-accent-light)] shadow-lg shadow-black/40 backdrop-blur transition hover:scale-105 hover:bg-[color:var(--nsg-accent)] hover:text-[color:var(--nsg-background)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] disabled:cursor-wait disabled:opacity-70 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              className="h-5 w-5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 8.5h3l1.5-2h7L17 8.5h3v10H4v-10Z"
              />
              <circle cx="12" cy="13.5" r="3.25" />
            </svg>
            <span className="pointer-events-none absolute bottom-full mb-3 whitespace-nowrap rounded-lg border border-[color:var(--nsg-accent)]/30 bg-[color:var(--nsg-background)] px-3 py-2 text-xs font-medium text-white opacity-0 shadow-xl transition group-hover:opacity-100 group-focus-visible:opacity-100">
              {isPhotoPreparing ? messages.preparing : messages.upload}
            </span>
          </button>
          {isPhotoPreparing && (
            <p
              role="status"
              className="absolute inset-x-0 bottom-20 z-10 text-center text-sm text-white"
            >
              {messages.preparingPhoto}
            </p>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
            className="hidden"
            onChange={handleFileChange}
            disabled={isPhotoPreparing || isPhotoSaving}
            aria-label={messages.chooseFile}
          />
        </div>
        {photoPreparationError && (
          <p role="alert" className="mt-4 text-sm text-red-200">
            {photoPreparationError}
          </p>
        )}
      </section>

      <div className="space-y-6">
        <label className="block text-sm font-medium text-slate-200">
          {messages.displayName}
          <input
            name="displayName"
            defaultValue={displayName}
            required
            onInvalid={(event) => event.currentTarget.setCustomValidity(messages.nameRequired)}
            onInput={(event) => event.currentTarget.setCustomValidity("")}
            maxLength={120}
            autoComplete="name"
            className={inputClassName}
          />
        </label>

        <fieldset>
          <legend className="text-sm font-medium text-slate-200">
            {messages.words}
          </legend>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {messages.wordsIntro}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {[
              { name: "descriptorOne", label: "1", value: descriptorOne },
              { name: "descriptorTwo", label: "2", value: descriptorTwo },
              {
                name: "descriptorThree",
                label: "3",
                value: descriptorThree,
              },
            ].map((descriptor) => (
              <div key={descriptor.name}>
                <label
                  htmlFor={descriptor.name}
                  className="mb-1 block text-xs font-medium text-slate-400"
                >
                  {descriptor.label}
                </label>
                <input
                  id={descriptor.name}
                  name={descriptor.name}
                  defaultValue={descriptor.value}
                  maxLength={40}
                  placeholder={descriptor.label}
                  aria-label={descriptor.label}
                  className={`${inputClassName} mt-0 rounded-full border-[color:var(--nsg-accent)]/25 bg-[color:var(--nsg-accent)]/[0.06] text-center font-serif text-base placeholder:font-sans placeholder:text-slate-500`}
                />
              </div>
            ))}
          </div>
        </fieldset>

        <ProfileLocations birthplace={birthplace} location={currentLocation} bornLabel={messages.bornIn} livesLabel={messages.livesIn} />

        <label className="block text-sm font-medium text-slate-200">
          {messages.bio}
          <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">
            {messages.bioIntro}
          </span>
          <textarea
            name="bio"
            defaultValue={bio}
            maxLength={1000}
            rows={2}
            className={`${inputClassName} resize-y py-3`}
          />
        </label>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-200">
            {messages.currentLocation} <span className="text-slate-500">{messages.optional}</span>
            <input
              name="location"
              value={currentLocation}
              onChange={(event) => setCurrentLocation(event.currentTarget.value)}
              maxLength={120}
              autoComplete="address-level2"
            list="profile-location-suggestions"
            placeholder={messages.city}
            className={inputClassName}
          />
          <datalist id="profile-location-suggestions">
            {locationSuggestions.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </label>
        <label className="text-sm font-medium text-slate-200">
          {messages.motto} <span className="text-slate-500">{messages.optional}</span>
          <input
            name="personalMotto"
            value={motto}
            onChange={(event) => setMotto(event.currentTarget.value)}
            maxLength={mottoCharacterLimit}
            className={inputClassName}
          />
          <span
            aria-live="polite"
            className="mt-1 block text-right text-xs text-slate-500"
          >
            {motto.length} / {mottoCharacterLimit}
          </span>
        </label>
        </div>
      </div>

      <div aria-live="polite" className="min-h-5">
        {error && <p className="text-sm text-red-200">{error}</p>}
        {message && (
        <p
          className={`text-sm text-[color:var(--nsg-accent-light)] transition-opacity duration-500 ${
            messageVisible ? "opacity-100" : "opacity-0"
          }`}
        >
          {message}
        </p>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-[color:var(--nsg-border)]/10 pt-6 sm:flex-row">
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-7 py-3 text-sm font-semibold text-[color:var(--nsg-background)] shadow-lg shadow-[color:var(--nsg-accent)]/10 transition hover:bg-[color:var(--nsg-accent-hover)] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
        >
          {isSaving ? messages.saving : messages.saveProfile}
        </button>
        <Link
          href="/my-profile/preview"
          className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/60 px-7 py-3 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:border-[color:var(--nsg-accent)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
        >
          {messages.previewProfile}
        </Link>
      </div>

      {sourceUrl && dimensions && (
        <div
          role="presentation"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#020617]/85 p-4 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) cancelPhotoEdit();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="photo-editor-title"
            className="my-auto w-full max-w-2xl rounded-3xl border border-[color:var(--nsg-accent)]/25 bg-[color:var(--nsg-background)] p-5 shadow-2xl shadow-black/50 sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--nsg-accent)]">
                  {messages.photo}
                </p>
                <h2
                  id="photo-editor-title"
                  className="mt-2 font-serif text-2xl text-white sm:text-3xl"
                >
                  {messages.adjust}
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  {messages.adjustIntro}
                </p>
              </div>
              <button
                type="button"
                onClick={cancelPhotoEdit}
                aria-label={messages.cancelEditing}
                className="rounded-full border border-[color:var(--nsg-border)]/10 px-3 py-2 text-slate-300 transition hover:border-[color:var(--nsg-accent)]/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
              >
                ✕
              </button>
            </div>

            <div className="mt-6 grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_8rem]">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                  {messages.cropPreview}
                </p>
                <div
                  ref={cropFrame}
                  className="relative mx-auto aspect-square w-full max-w-[26rem] touch-none cursor-grab overflow-hidden rounded-xl border border-[color:var(--nsg-accent)]/50 bg-slate-950 active:cursor-grabbing"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={() => {
                    dragStart.current = null;
                  }}
                  onPointerCancel={() => {
                    dragStart.current = null;
                  }}
                >
                  <NextImage
                    ref={sourceImage}
                    src={sourceUrl}
                    alt={messages.reposition}
                    width={Math.ceil(dimensions.width * displayScale)}
                    height={Math.ceil(dimensions.height * displayScale)}
                    unoptimized
                    className="pointer-events-none absolute max-w-none select-none"
                    style={{
                      width: dimensions.width * displayScale,
                      height: dimensions.height * displayScale,
                      left: `calc(50% + ${offset.x}px)`,
                      top: `calc(50% + ${offset.y}px)`,
                      transform: "translate(-50%, -50%)",
                    }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-4 sm:flex-col">
                <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-[color:var(--nsg-accent)]/40">
                  <div
                    className="relative aspect-square touch-none overflow-hidden"
                    aria-label={messages.squarePreview}
                  >
                    <NextImage
                      src={sourceUrl}
                      alt=""
                      width={Math.ceil(
                        dimensions.width *
                          displayScale *
                          (112 / (cropFrameSize || 112)),
                      )}
                      height={Math.ceil(
                        dimensions.height *
                          displayScale *
                          (112 / (cropFrameSize || 112)),
                      )}
                      unoptimized
                      className="pointer-events-none absolute max-w-none select-none"
                      style={{
                        width: dimensions.width * displayScale *
                          (112 / (cropFrameSize || 112)),
                        height: dimensions.height * displayScale *
                          (112 / (cropFrameSize || 112)),
                        left: `calc(50% + ${offset.x * (112 / (cropFrameSize || 112))}px)`,
                        top: `calc(50% + ${offset.y * (112 / (cropFrameSize || 112))}px)`,
                        transform: "translate(-50%, -50%)",
                      }}
                    />
                  </div>
                </div>
                <label className="flex-1 text-sm text-slate-300 sm:w-full">
                  {messages.zoom}
                  <input
                    type="range"
                    min="1"
                    max="3"
                    step="0.01"
                    value={zoom}
                    onChange={(event) =>
                      handleZoomChange(Number(event.currentTarget.value))
                    }
                    className="mt-3 w-full accent-[color:var(--nsg-accent)]"
                    aria-label={messages.zoomPhoto}
                  />
                  <span className="mt-1 flex justify-between text-xs text-slate-500">
                    <span>{messages.fit}</span>
                    <span>{language === "es" ? zoom.toLocaleString("es", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : zoom.toFixed(1)}×</span>
                    <span>{messages.zoom}</span>
                  </span>
                </label>
              </div>
            </div>

            {error && (
              <p role="alert" className="mt-4 text-sm text-red-200">
                {error}
              </p>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                disabled={isPhotoSaving}
                className="min-h-11 rounded-full border border-[color:var(--nsg-border)]/15 px-5 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-[color:var(--nsg-accent)]/50 hover:text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
              >
                {messages.reset}
              </button>
              <div className="flex flex-col-reverse gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={cancelPhotoEdit}
                  disabled={isPhotoSaving}
                  className="min-h-11 rounded-full border border-[color:var(--nsg-accent)]/50 px-5 py-2.5 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:bg-[color:var(--nsg-accent)]/10 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
                >
                  {messages.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleSaveCroppedPhoto}
                  disabled={isPhotoSaving}
                  className="min-h-11 rounded-full bg-[color:var(--nsg-accent)] px-6 py-2.5 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
                >
                  {isPhotoSaving ? messages.saving : messages.savePhoto}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </form>
  );
}
