"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { markFamilyFeedActivityRead } from "@/app/actions/family-activity";
import { markLivesNotificationViewed } from "@/app/actions/connected-lives";
import type { Language } from "@/lib/language";
import { familyFeedMessages } from "@/lib/locales/family-feed";

export default function ViewedFamilyActivity({ notificationId, children, connectedLives = false, language = "en" }: {
  notificationId: string | null;
  children: ReactNode;
  connectedLives?: boolean;
  language?: Language;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!notificationId || !ref.current) return;
    let active = true;
    let pending = false;
    const observer = new IntersectionObserver((entries) => {
      if (pending || !entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5)) return;
      pending = true;
      void (connectedLives ? markLivesNotificationViewed(notificationId) : markFamilyFeedActivityRead(notificationId)).then(() => {
        if (!active) return;
        observer.disconnect();
        window.dispatchEvent(new Event("nsg:family-activity-changed"));
      }).catch((error) => {
        console.error("Could not mark family activity as read.", error);
        if (active) setFailed(true);
      });
    }, { threshold: 0.5 });
    observer.observe(ref.current);
    return () => { active = false; observer.disconnect(); };
  }, [notificationId, connectedLives]);

  return <div ref={ref}>
    {children}
    {failed && <p role="alert" className="mt-2 text-sm text-rose-300">{familyFeedMessages[language].readFailed}</p>}
  </div>;
}
