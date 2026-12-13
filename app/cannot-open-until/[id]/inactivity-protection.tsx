"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { saveInactivityProtection } from "@/app/actions/inactivity-release";
import type { Language } from "@/lib/language";

const copy = {
  en: {
    title: "Inactivity Release Protection", label: "Release if I become inactive", days: "Days",
    description: "If you do not log in for the selected period, your Cannot Open Until messages may become accessible according to your inactivity instructions.",
    warning: "NSG will attempt to send reminders 7 days and 1 day before release. Your warning emails will be sent to the email address currently associated with your account.",
    delay: "Daily processing may delay reminders or release.", update: "Update Email Settings",
    cancel: "Cancel", enable: "Enable Protection", disable: "Disable Protection", choose: "Select a duration",
    saved: "Inactivity protection updated.", paused: "Inactivity release is paused while this Moment is archived.",
  },
  es: {
    title: "Protección de liberación por inactividad", label: "Liberar si dejo de estar activo", days: "días",
    description: "Si no inicias sesión durante el período seleccionado, tus mensajes Cannot Open Until podrían estar disponibles según tus instrucciones de inactividad.",
    warning: "NSG intentará enviar recordatorios 7 días y 1 día antes de la liberación. Los avisos se enviarán a la dirección de correo electrónico asociada actualmente con tu cuenta.",
    delay: "El procesamiento diario puede retrasar los recordatorios o la liberación.", update: "Actualizar configuración de correo",
    cancel: "Cancelar", enable: "Activar protección", disable: "Desactivar protección", choose: "Selecciona un período",
    saved: "Protección por inactividad actualizada.", paused: "La liberación por inactividad está en pausa mientras este momento esté archivado.",
  },
} as const;

export default function InactivityProtection({ momentId, email, language, enabled, duration, archived, released }: {
  momentId: string; email: string; language: Language; enabled: boolean;
  duration: number | null; archived: boolean; released: boolean;
}) {
  const text = copy[language];
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState("");
  const [state, action, pending] = useActionState(saveInactivityProtection, {});
  useEffect(() => {
    if (state.success && dialog.current?.open) dialog.current.close();
  }, [state]);
  return <section className="mt-6 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-7">
    <h2 className="font-serif text-2xl text-white">{text.title}</h2>
    {archived && <p className="mt-3 text-sm text-slate-400">{text.paused}</p>}
    <label className="mt-4 block text-sm font-semibold">{text.label}
      <select value={selected} disabled={archived || released || pending} className="mt-2 block w-full rounded-xl border border-[color:var(--nsg-border)]/20 bg-slate-950 p-3 text-white"
        onChange={(event) => {
          setSelected(event.target.value);
          if (event.target.value) dialog.current?.showModal();
        }}>
        <option value="">{enabled && duration ? `${duration} ${text.days}` : text.choose}</option>
        {[30, 60, 90, 180].map((days) => <option key={days} value={days}>{days} {text.days}</option>)}
      </select>
    </label>
    {enabled && !released && <form action={action} className="mt-4">
      <input type="hidden" name="momentId" value={momentId} />
      <input type="hidden" name="duration" value="off" />
      <button disabled={pending} className="rounded-full border border-[color:var(--nsg-accent)]/50 px-5 py-3 text-sm font-semibold text-[color:var(--nsg-accent-light)] disabled:opacity-50">{text.disable}</button>
    </form>}
    {state.error && <p role="alert" className="mt-3 text-sm text-red-300">{state.error}</p>}
    {state.success && <p role="status" className="mt-3 text-sm text-slate-300">{text.saved}</p>}
    <dialog ref={dialog} aria-labelledby="inactivity-protection-title" onClose={() => setSelected("")}
      className="m-auto w-[min(90vw,32rem)] rounded-2xl border border-[color:var(--nsg-border)]/20 bg-[color:var(--nsg-background)] p-6 text-slate-100 backdrop:bg-black/70">
      <h3 id="inactivity-protection-title" className="font-serif text-2xl text-white">{text.title}</h3>
      <p className="mt-4 text-sm leading-6">{text.description}</p>
      <p className="mt-4 text-sm leading-6">{text.warning}</p>
      <p className="mt-3 break-all font-semibold">{email}</p>
      <p className="mt-3 text-sm text-slate-300">{text.delay}</p>
      {state.error && <p role="alert" className="mt-3 text-sm text-red-300">{state.error}</p>}
      <Link href="/email-preferences" className="mt-4 inline-block text-sm text-[color:var(--nsg-accent-light)] underline">{text.update}</Link>
      <form action={action} className="mt-5 flex flex-wrap gap-3">
        <input type="hidden" name="momentId" value={momentId} />
        <input type="hidden" name="duration" value={selected} />
        <button type="button" onClick={() => dialog.current?.close()} className="rounded-full border border-white/30 px-5 py-3 text-sm">{text.cancel}</button>
        <button disabled={pending || !selected} className="rounded-full bg-[color:var(--nsg-accent)] px-5 py-3 text-sm font-semibold text-[color:var(--nsg-background)] disabled:opacity-50">{text.enable}</button>
      </form>
    </dialog>
  </section>;
}
