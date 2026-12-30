"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { signupAction } from "@/app/actions/auth";
import SearchabilityWarning from "@/app/searchability-warning";
import PasswordInput from "@/app/password-input";
import { membershipPlans, membershipPrice } from "@/lib/membership-plans";
import type { Language } from "@/lib/language";
import { signupMessages } from "@/lib/locales/signup";
import { authMessages } from "@/lib/locales/auth";
import { connectedLivesInvitationMessages } from "@/lib/locales/connected-lives-invitation";
import { getTranslations } from "@/lib/translations";
import { PendingVerification } from "@/app/verify-email/verification-form";

const inputClassName =
  "min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20";

const displayOptions = [
  { value: "full-name", label: "fullName" },
  { value: "first-last", label: "firstLast" },
  { value: "custom", label: "customName" },
] as const;

export default function SignupForm({ checkoutEnabled, language, invitationEmail }: { checkoutEnabled: boolean; language: Language; invitationEmail?: string }) {
  const messages = signupMessages[language];
  const navigation = getTranslations(language).navigation;
  const errors = authMessages[language].errors;
  const invitationMessages = connectedLivesInvitationMessages[language];
  const [formState, formAction, isPending] = useActionState(signupAction, {});
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [customDisplayName, setCustomDisplayName] = useState("");
  const [displayStyle, setDisplayStyle] =
    useState<(typeof displayOptions)[number]["value"]>("full-name");
  const [selectedPlan, setSelectedPlan] = useState("free");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [discoverability, setDiscoverability] = useState<"private" | "searchable" | "public">("searchable");
  const [showSearchWarning, setShowSearchWarning] = useState(false);

  const accountName = [firstName.trim(), lastName.trim()]
    .filter(Boolean)
    .join(" ");
  const fullName = [firstName.trim(), middleName.trim(), lastName.trim()]
    .filter(Boolean)
    .join(" ");
  const profileName =
    displayStyle === "custom"
      ? customDisplayName.trim() || accountName || messages.yourName
      : displayStyle === "full-name"
        ? fullName || messages.yourName
        : accountName || messages.yourName;

  if (formState.verificationPending) {
    return <PendingVerification language={language} deliveryFailed={Boolean(formState.deliveryFailed)} />;
  }

  return (
    <main lang={language} className="relative min-h-screen overflow-hidden bg-[color:var(--nsg-background)] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--nsg-accent)_12%,transparent),transparent_58%)]"
      />

      <div className="relative mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
        <Link
          href="/"
          className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400 transition hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
        >
          Never Say Goodbye
        </Link>

        <header className="mx-auto mt-12 max-w-2xl text-center sm:mt-16">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
            {messages.tagline}
          </p>
          <h1 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-white sm:text-5xl md:text-6xl">
            {messages.title}
          </h1>
          <p className="mx-auto mt-5 max-w-xl leading-7 text-slate-400 sm:text-lg sm:leading-8">
            {messages.introduction}
          </p>
        </header>

        <form
          action={formAction}
          className="mx-auto mt-10 max-w-3xl space-y-8 rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 shadow-2xl shadow-black/20 sm:mt-12 sm:space-y-10 sm:p-9"
        >
          <section aria-labelledby="account-heading">
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--nsg-accent)]">
                {messages.begin}
              </p>
              <h2
                id="account-heading"
                className="mt-2 font-serif text-2xl text-white sm:text-3xl"
              >
                {messages.account}
              </h2>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="first-name"
                  className="mb-2 block text-sm text-slate-300"
                >
                  {messages.firstName}
                </label>
                <input
                  id="first-name"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  required
                  onInvalid={(event) => event.currentTarget.setCustomValidity(errors.name)}
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  className={inputClassName}
                />
              </div>
              <div>
                <label
                  htmlFor="last-name"
                  className="mb-2 block text-sm text-slate-300"
                >
                  {messages.lastName}
                </label>
                <input
                  id="last-name"
                  name="lastName"
                  type="text"
                  autoComplete="family-name"
                  required
                  onInvalid={(event) => event.currentTarget.setCustomValidity(errors.name)}
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  className={inputClassName}
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="username"
                  className="mb-2 block text-sm text-slate-300"
                >
                  {messages.username}
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  minLength={3}
                  maxLength={40}
                  pattern="[A-Za-z0-9_]{3,40}"
                  required
                  onInvalid={(event) => event.currentTarget.setCustomValidity(errors.username)}
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                  className={inputClassName}
                />
                <p className="mt-2 text-xs text-slate-400">
                  {messages.usernameHint}
                </p>
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm text-slate-300"
                >
                  {messages.email}
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  defaultValue={invitationEmail}
                  readOnly={Boolean(invitationEmail)}
                  placeholder={messages.emailPlaceholder}
                  required
                  onInvalid={(event) => event.currentTarget.setCustomValidity(errors.email)}
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                  className={inputClassName}
                />
                {invitationEmail && (
                  <p className="mt-2 text-xs text-[color:var(--nsg-accent-light)]">
                    {invitationMessages.invitationSignupEmail}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm text-slate-300"
                >
                  {messages.password}
                </label>
                <PasswordInput id="password" name="password" visibilityLabel="password" showLabel={messages.showPassword} hideLabel={messages.hidePassword}
                  autoComplete="new-password" minLength={8} required onInvalid={(event) => event.currentTarget.setCustomValidity(errors.password)} onInput={(event) => event.currentTarget.setCustomValidity("")} className={inputClassName} />
              </div>
              <div>
                <label
                  htmlFor="confirm-password"
                  className="mb-2 block text-sm text-slate-300"
                >
                  {messages.confirmPassword}
                </label>
                <PasswordInput id="confirm-password" name="confirmPassword" visibilityLabel="confirm password" showLabel={messages.showConfirm} hideLabel={messages.hideConfirm}
                  autoComplete="new-password" minLength={8} required onInvalid={(event) => event.currentTarget.setCustomValidity(errors.password)} onInput={(event) => event.currentTarget.setCustomValidity("")} className={inputClassName} />
              </div>
            </div>
          </section>

          <section aria-labelledby="birthday-heading" className="border-t border-[color:var(--nsg-border)]/10 pt-7">
            <h2 id="birthday-heading" className="font-serif text-xl text-white sm:text-2xl">{messages.birthdayHeading}</h2>
            <label htmlFor="birth-date" className="mt-4 mb-2 block text-sm text-slate-300">{messages.birthday} <span className="text-slate-500">{messages.optional}</span></label>
            <input id="birth-date" name="birthDate" type="date" min="1000-01-01" autoComplete="bday" onInvalid={(event) => event.currentTarget.setCustomValidity(errors.birthday)} onInput={(event) => event.currentTarget.setCustomValidity("")} className={inputClassName} />
            <p className="mt-2 text-sm text-slate-400">{messages.birthdayHint}</p>
          </section>

          <section
            aria-labelledby="display-name-heading"
            className="border-t border-[color:var(--nsg-border)]/10 pt-7"
          >
            <h2
              id="display-name-heading"
              className="font-serif text-xl text-white sm:text-2xl"
            >
              {messages.displayHeading}
            </h2>
            <fieldset className="mt-4 grid gap-3 sm:grid-cols-3">
              <legend className="sr-only">{messages.displayLegend}</legend>
              {displayOptions.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4 text-sm text-slate-200 transition hover:border-[color:var(--nsg-accent)]/30"
                >
                  <input
                    type="radio"
                    aria-label={messages.private}
                    name="displayStyle"
                    value={option.value}
                    checked={displayStyle === option.value}
                    onChange={() => setDisplayStyle(option.value)}
                    className="h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                  />
                  {messages[option.label]}
                </label>
              ))}
            </fieldset>
            {displayStyle === "custom" && (
              <div className="mt-4">
                <label
                  htmlFor="custom-display-name"
                  className="mb-2 block text-sm text-slate-300"
                >
                  {messages.customName}
                </label>
                <input
                  id="custom-display-name"
                  name="customDisplayName"
                  type="text"
                  value={customDisplayName}
                  onChange={(event) =>
                    setCustomDisplayName(event.target.value)
                  }
                  placeholder={messages.customPlaceholder}
                  className={inputClassName}
                />
              </div>
            )}
            {displayStyle === "full-name" && (
              <div className="mt-4">
                <label
                  htmlFor="middle-name"
                  className="mb-2 block text-sm text-slate-300"
                >
                  {messages.middleName} <span className="text-slate-500">{messages.optional}</span>
                </label>
                <input
                  id="middle-name"
                  name="middleName"
                  type="text"
                  value={middleName}
                  onChange={(event) => setMiddleName(event.target.value)}
                  placeholder={messages.middlePlaceholder}
                  className={inputClassName}
                />
              </div>
            )}
            <div
              aria-live="polite"
              className="mt-4 rounded-xl border border-[color:var(--nsg-accent)]/20 bg-[color:var(--nsg-accent)]/[0.05] p-4"
            >
              <p className="text-sm text-slate-400">
                {messages.profilePreview}
              </p>
              <p className="mt-1 font-serif text-xl text-[color:var(--nsg-accent-light)]">
                {profileName}
              </p>
            </div>
          </section>

          <section
            aria-labelledby="discoverability-heading"
            className="border-t border-[color:var(--nsg-border)]/10 pt-7"
          >
            <h2
              id="discoverability-heading"
              className="font-serif text-xl text-white sm:text-2xl"
            >
              {messages.discoverHeading}
            </h2>
            <fieldset className="mt-4 space-y-3">
              <legend className="sr-only">{messages.discoverLegend}</legend>
              <label className={optionClassName}>
                <input
                  type="radio"
                  aria-label={messages.searchable}
                  name="discoverability"
                  value="private"
                  checked={discoverability === "private"}
                  onChange={() => { setDiscoverability("private"); setShowSearchWarning(true); }}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  <span className="block font-medium">{messages.private}</span>
                  <span className="mt-1 block leading-6 text-slate-400">
                    {messages.privateHint}
                  </span>
                </span>
              </label>
              <label className={optionClassName}>
                <input
                  type="radio"
                  aria-label={messages.public}
                  name="discoverability"
                  value="searchable"
                  checked={discoverability === "searchable"}
                  onChange={() => setDiscoverability("searchable")}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  <span className="block font-medium">{messages.searchable}</span>
                  <span className="mt-1 block leading-6 text-slate-400">
                    {messages.searchableHint}
                  </span>
                </span>
              </label>
              <label className={optionClassName}>
                <input
                  type="radio"
                  name="discoverability"
                  value="public"
                  checked={discoverability === "public"}
                  onChange={() => setDiscoverability("public")}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  <span className="block font-medium">{messages.public}</span>
                  <span className="mt-1 block leading-6 text-slate-400">
                    {messages.publicHint}
                  </span>
                </span>
              </label>
            </fieldset>
            <SearchabilityWarning language={language} open={showSearchWarning} onChoose={(choice) => { setDiscoverability(choice); setShowSearchWarning(false); }} />
            <div className="mt-5">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4">
                <input
                  type="checkbox"
                  aria-label={messages.featureProfile}
                  name="featured"
                  defaultChecked
                  className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  <span className="block text-sm font-medium text-white">
                    {messages.featureProfile}
                  </span>
                  <span className="mt-1 block text-sm leading-6 text-slate-400">
                    {messages.featureHint}
                  </span>
                  <span className="mt-2 block text-xs text-slate-500">
                    {messages.featureLater}
                  </span>
                </span>
              </label>
            </div>
          </section>

          <section
            aria-labelledby="membership-heading"
            className="border-t border-[color:var(--nsg-border)]/10 pt-7"
          >
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--nsg-accent)]">
                {messages.membershipIntro}
              </p>
              <h2
                id="membership-heading"
                className="mt-2 font-serif text-2xl text-white sm:text-3xl"
              >
                {messages.membershipHeading}
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                {checkoutEnabled ? messages.checkoutEnabled : messages.checkoutDisabled} {messages.grandfathered}{" "}
                <Link href="/pricing" className="font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4">{messages.compare}</Link>
              </p>
            </div>
            <fieldset className="grid gap-4 md:grid-cols-2">
              <legend className="sr-only">{messages.membershipLegend}</legend>
              {membershipPlans.map((plan) => (
                <div
                  key={plan.id}
                  aria-disabled={!plan.available || undefined}
                  className={`relative flex flex-col rounded-2xl border bg-slate-950/40 p-5 transition ${
                    plan.mostPopular
                      ? "border-[color:var(--nsg-accent)]/70 shadow-lg shadow-[color:var(--nsg-accent)]/10"
                      : "border-[color:var(--nsg-border)]/10"
                  } ${selectedPlan === plan.id ? "bg-[color:var(--nsg-accent)]/[0.08]" : ""} ${
                    !plan.available ? "opacity-70" : ""
                  }`}
                >
                  <div className="mb-3 flex flex-wrap gap-2">
                    {plan.mostPopular && <span className="rounded-full bg-[color:var(--nsg-accent)]/15 px-3 py-1 text-xs font-semibold text-[color:var(--nsg-accent-light)]">{messages.popular}</span>}
                    {!plan.available && <span className="rounded-full border border-[color:var(--nsg-border)]/15 px-3 py-1 text-xs font-semibold text-slate-300">{checkoutEnabled ? messages.afterSignup : messages.unavailable}</span>}
                  </div>
                  <label
                    className={`flex items-center gap-3 ${
                      !plan.available ? "cursor-not-allowed" : "cursor-pointer"
                    }`}
                  >
                    <input
                      type="radio"
                      aria-label={plan.name}
                      name="membership"
                      value={plan.id}
                      checked={selectedPlan === plan.id}
                      onChange={() => setSelectedPlan(plan.id)}
                      disabled={!plan.available}
                      className="h-4 w-4 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                    />
                    <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--nsg-accent)]">
                      {plan.name}
                    </span>
                  </label>
                  <p className="mt-3 font-semibold text-[color:var(--nsg-accent-light)]">{membershipPrice(plan, { free: messages.priceFree, monthly: messages.priceMonthly, oneTime: messages.priceOneTime })}</p>
                  <p className="mt-3 flex-1 text-sm leading-6 text-slate-300">{messages.planTaglines[plan.id]}</p>
                  <button
                    type="button"
                    aria-pressed={selectedPlan === plan.id}
                    disabled={!plan.available}
                    onClick={() => {
                      if (!plan.available) return;
                      setSelectedPlan(plan.id);
                      document
                        .getElementById("terms-and-conditions")
                        ?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                    className={`mt-5 min-h-11 w-full rounded-full border px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] disabled:cursor-not-allowed disabled:border-[color:var(--nsg-border)]/10 disabled:text-slate-500 disabled:hover:border-[color:var(--nsg-border)]/10 disabled:hover:text-slate-500 ${
                      selectedPlan === plan.id
                        ? "border-[color:var(--nsg-accent)] bg-[color:var(--nsg-accent)]/15 text-[color:var(--nsg-accent-light)]"
                        : "border-[color:var(--nsg-border)]/15 text-slate-300 hover:border-[color:var(--nsg-accent)]/60 hover:text-[color:var(--nsg-accent-light)]"
                    }`}
                  >
                    {plan.available ? messages.startFree : checkoutEnabled ? messages.afterSignup : messages.unavailable}
                  </button>
                </div>
              ))}
            </fieldset>
          </section>

          <section
            id="terms-and-conditions"
            aria-labelledby="agreements-heading"
            className="scroll-mt-24 border-t border-[color:var(--nsg-border)]/10 pt-7"
          >
            <h2 id="agreements-heading" className="sr-only">
              {messages.agreements}
            </h2>
            <div className="space-y-3">
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-300">
                <input
                  type="checkbox"
                  name="terms"
                  required
                  onInvalid={(event) => event.currentTarget.setCustomValidity(errors.agreements)}
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                  checked={termsAccepted}
                  onChange={(event) => setTermsAccepted(event.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>{messages.terms}</span>
              </label>
              <div className="flex flex-wrap gap-x-6 pl-7 text-sm">
                <Link href="/terms" className="inline-flex min-h-11 items-center text-[color:var(--nsg-accent-light)] underline underline-offset-4">{navigation.terms}</Link>
                <Link href="/privacy" className="inline-flex min-h-11 items-center text-[color:var(--nsg-accent-light)] underline underline-offset-4">{navigation.privacy}</Link>
              </div>
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-300">
                <input
                  type="checkbox"
                  name="visibilityAcknowledgment"
                  required
                  onInvalid={(event) => event.currentTarget.setCustomValidity(errors.agreements)}
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                  className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  {messages.visibility}
                </span>
              </label>
            </div>
          </section>

          <p id="terms-requirement" aria-live="polite" className="text-center text-sm text-slate-400">
            {termsAccepted
              ? messages.termsAccepted
              : messages.termsRequired}
          </p>
          <button
            type="submit"
            disabled={isPending || !termsAccepted}
            aria-describedby="terms-requirement"
            className="min-h-14 w-full rounded-full bg-[color:var(--nsg-accent)] px-8 py-4 text-sm font-semibold tracking-wide text-[color:var(--nsg-background)] shadow-lg shadow-[color:var(--nsg-accent)]/10 transition hover:bg-[color:var(--nsg-accent-hover)] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300 disabled:shadow-none disabled:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] sm:text-base"
          >
            {isPending ? messages.creating : messages.title}
          </button>
          {formState.error && (
            <p role="alert" className="text-center text-sm text-rose-300">
              {formState.error}
            </p>
          )}
          <p className="text-center text-xs leading-5 text-slate-500">
            {messages.memories}
          </p>
        </form>

        <div className="py-10 text-center">
          <p className="mt-4 text-sm text-slate-400">
            {messages.already}{" "}
            <Link
              href="/login"
              className="text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 hover:text-white"
            >
              {messages.signIn}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

const optionClassName =
  "flex cursor-pointer items-start gap-3 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4 text-sm text-white transition hover:border-[color:var(--nsg-accent)]/30";
