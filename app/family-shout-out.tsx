import ViewedFamilyActivity from "@/app/viewed-family-activity";
import type { FamilyBulletin } from "@/lib/family-calendar-data";

export default function FamilyShoutOut({ bulletin, notificationId }: {
  bulletin: FamilyBulletin;
  notificationId: string | null;
}) {
  return <li id={`bulletin-${bulletin.id}`} className="scroll-mt-6 rounded-xl border border-[color:var(--nsg-border)]/10 p-4">
    <ViewedFamilyActivity notificationId={notificationId}>
    <p className="font-semibold text-white">{bulletin.authorName}</p>
    <time dateTime={bulletin.createdAt} className="mt-1 block text-xs text-slate-400">
      {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(bulletin.createdAt))} UTC
    </time>
    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-200">{bulletin.message}</p>
    </ViewedFamilyActivity>
  </li>;
}
