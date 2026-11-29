"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import { markTimeCapsuleActivityRead } from "@/app/actions/family-activity";

export default function MarkActivityRead({ notificationId }: { notificationId: string | null }) {
  const [failed, setFailed] = useState(false);
  const markRead = useCallback(() => {
    if (!notificationId) return;
    startTransition(async () => {
      try {
        await markTimeCapsuleActivityRead(notificationId);
        setFailed(false);
        window.dispatchEvent(new Event("nsg:family-activity-changed"));
      } catch (error) {
        console.error("Could not mark family activity as read.", error);
        setFailed(true);
      }
    });
  }, [notificationId]);
  useEffect(() => { markRead(); }, [markRead]);
  if (!failed) return null;
  return <p role="alert" className="mt-4 text-sm text-rose-300">
    This activity could not be marked as read.{" "}
    <button type="button" onClick={markRead} className="underline">Try again</button>
  </p>;
}
