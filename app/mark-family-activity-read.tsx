"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import { markFamilyFeedActivityRead } from "@/app/actions/family-activity";
import type { Language } from "@/lib/language";
import { momentDetailMessages } from "@/lib/locales/moment-detail";

export default function MarkFamilyActivityRead({ notificationIds, language }: { notificationIds: string[]; language: Language }) {
  const [failed, setFailed] = useState(false);
  const ids = notificationIds.join(",");
  const markRead = useCallback(() => {
    if (!ids) return;
    startTransition(async () => {
      try {
        await Promise.all(ids.split(",").map(markFamilyFeedActivityRead));
        setFailed(false);
        window.dispatchEvent(new Event("nsg:family-activity-changed"));
      } catch (error) {
        console.error("Could not mark family activity as read.", error);
        setFailed(true);
      }
    });
  }, [ids]);
  useEffect(() => { markRead(); }, [markRead]);
  if (!failed) return null;
  const messages = momentDetailMessages[language];
  return <p role="alert" className="mt-4 text-sm text-rose-300">
    {messages.readFailed}{" "}
    <button type="button" className="underline" onClick={markRead}>{messages.tryAgain}</button>
  </p>;
}
