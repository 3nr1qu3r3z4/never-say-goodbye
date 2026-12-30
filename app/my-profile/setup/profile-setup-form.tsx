"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveProfileSetup } from "@/app/actions/profile";
import SearchabilityWarning from "@/app/searchability-warning";
import type { Language } from "@/lib/language";
import { profileSetupMessages } from "@/lib/locales/profile-setup";

export type ProfileSetup = {
  displayName: string;
  discoverability: "private" | "searchable" | "public";
  descriptorOne: string;
  descriptorTwo: string;
  descriptorThree: string;
  birthplace: string;
  location: string;
  personalMotto: string;
  birthDate: string;
};

const fieldClassName =
  "mt-2 min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20";

export default function ProfileSetupForm({ profile, language }: { profile: ProfileSetup; language: Language }) {
  const m = profileSetupMessages[language];
  const visibilityOptions = [
    { value: "private", label: m.private, description: m.privateHelp },
    { value: "searchable", label: m.searchable, description: m.searchableHelp },
    { value: "public", label: m.public, description: m.publicHelp },
  ] as const;
  const [status, setStatus] = useState<{ error?: string; success?: string }>({});
  const [isSaving, startSaving] = useTransition();
  const [discoverability, setDiscoverability] = useState(profile.discoverability);
  const [showSearchWarning, setShowSearchWarning] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const formData = new FormData(event.currentTarget);
    setStatus({});
    startSaving(async () => {
      try {
        setStatus(await saveProfileSetup(formData));
      } catch {
        setStatus({ error: m.saveFailure });
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <label className="block text-sm font-medium text-slate-200">
        {m.displayName}
        <input name="displayName" defaultValue={profile.displayName} required maxLength={120} autoComplete="name" className={fieldClassName}
          onInvalid={(event) => event.currentTarget.setCustomValidity(m.nameRequired)}
          onInput={(event) => event.currentTarget.setCustomValidity("")} />
      </label>

      <fieldset>
        <legend className="font-serif text-xl text-white">{m.discoverability}</legend>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          {m.visibilityHelp}
        </p>
        <div className="mt-4 space-y-3">
          {visibilityOptions.map((option) => (
            <label key={option.value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4 text-sm text-white transition hover:border-[color:var(--nsg-accent)]/30">
              <input
                aria-label={option.value}
                type="radio"
                name="discoverability"
                value={option.value}
                checked={discoverability === option.value}
                onChange={() => {
                  setDiscoverability(option.value);
                  if (option.value === "private") setShowSearchWarning(true);
                }}
                required
                className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
              />
              <span>
                <span className="block font-medium">{option.label}</span>
                <span className="mt-1 block leading-6 text-slate-400">{option.description}</span>
              </span>
            </label>
          ))}
        </div>
        <SearchabilityWarning language={language} open={showSearchWarning} onChoose={(choice) => { setDiscoverability(choice); setShowSearchWarning(false); }} />
        <Link href="/legacy-controls" className="mt-3 inline-block text-sm text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 hover:text-white">
          {m.controls}
        </Link>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-slate-200">{m.words}</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {([
            ["descriptorOne", m.first, profile.descriptorOne],
            ["descriptorTwo", m.second, profile.descriptorTwo],
            ["descriptorThree", m.third, profile.descriptorThree],
          ] as const).map(([name, label, value]) => (
            <label key={name} className="block text-xs text-slate-400">
              {label}
              <input name={name} defaultValue={value} maxLength={40} className={fieldClassName} />
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-200">
          {m.birthplace} <span className="text-slate-500">{m.optional}</span>
          <input name="birthplace" defaultValue={profile.birthplace} maxLength={120} placeholder={m.city} className={fieldClassName} />
          <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">
            {m.birthplaceHelp}
          </span>
        </label>
        <label className="block text-sm font-medium text-slate-200">
          {m.location} <span className="text-slate-500">{m.optional}</span>
          <input name="location" defaultValue={profile.location} maxLength={120} autoComplete="address-level2" placeholder={m.city} className={fieldClassName} />
        </label>
      </div>

      <label className="block text-sm font-medium text-slate-200">
        {m.birthday} <span className="text-slate-500">{m.optional}</span>
        <input name="birthDate" type="date" min="1000-01-01" autoComplete="bday" defaultValue={profile.birthDate} className={fieldClassName}
          onInvalid={(event) => event.currentTarget.setCustomValidity(m.birthdayInvalid)}
          onInput={(event) => event.currentTarget.setCustomValidity("")} />
        <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">
          {m.birthdayHelp}
        </span>
        <Link href="/family-calendar" className="mt-1 inline-block text-xs text-[color:var(--nsg-accent-light)] underline">{m.birthdaySharing}</Link>
      </label>

      <label className="block text-sm font-medium text-slate-200">
        {m.motto} <span className="text-slate-500">{m.optional}</span>
        <input name="personalMotto" defaultValue={profile.personalMotto} maxLength={120} className={fieldClassName} />
      </label>

      <div aria-live="polite" className="min-h-5 text-sm">
        {status.error && <p className="text-red-200">{status.error}</p>}
        {status.success && <p className="text-[color:var(--nsg-accent-light)]">{status.success}</p>}
      </div>
      <div className="flex flex-col gap-3 border-t border-[color:var(--nsg-border)]/10 pt-6 sm:flex-row">
        <button type="submit" disabled={isSaving} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-7 py-3 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
          {isSaving ? m.saving : m.save}
        </button>
        <Link href="/my-profile" className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/60 px-7 py-3 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:border-[color:var(--nsg-accent)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
          {m.back}
        </Link>
      </div>
    </form>
  );
}
