"use client";

import { useState, type ComponentProps } from "react";

type PasswordInputProps = Omit<ComponentProps<"input">, "type" | "id"> & {
  id: string;
  visibilityLabel: string;
  wrapperClassName?: string;
  showLabel?: string;
  hideLabel?: string;
};

export default function PasswordInput({ id, visibilityLabel, wrapperClassName, className, showLabel, hideLabel, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={`relative ${wrapperClassName ?? ""}`}>
      <input {...props} id={id} type={visible ? "text" : "password"} className={`password-input ${className ?? ""} pr-14`} />
      <button
        type="button"
        aria-label={visible ? (hideLabel ?? `Hide ${visibilityLabel}`) : (showLabel ?? `Show ${visibilityLabel}`)}
        aria-controls={id}
        onClick={() => setVisible((current) => !current)}
        className="absolute inset-y-0 right-1 my-auto inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/5 hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)]"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" />
          <circle cx="12" cy="12" r="2.5" />
          {!visible && <path strokeLinecap="round" d="m4 4 16 16" />}
        </svg>
      </button>
    </div>
  );
}
