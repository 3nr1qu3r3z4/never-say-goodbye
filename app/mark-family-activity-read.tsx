"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import { markFamilyFeedActivityRead } from "@/app/actions/family-activity";

export default function MarkFamilyActivityRead({ notificationIds }: { notificationIds: string[] }) {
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
  return <p role="alert" className="mt-4 text-sm text-rose-300">
    This activity could not be marked as read.{" "}
    <button type="button" className="underline" onClick={markRead}>Try again</button>
  </p>;
}
