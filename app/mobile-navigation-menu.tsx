"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export default function MobileNavigationMenu({ children, label = "Menu", summaryClassName }: {
  children: ReactNode;
  label?: string;
  summaryClassName: string;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [pathname, search]);

  useEffect(() => {
    function close() {
      if (menu.current) menu.current.open = false;
    }
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) close();
    }
    document.addEventListener("pointerdown", closeOutside);
    window.addEventListener("popstate", close);
    window.addEventListener("hashchange", close);
    window.addEventListener("pageshow", close);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      window.removeEventListener("popstate", close);
      window.removeEventListener("hashchange", close);
      window.removeEventListener("pageshow", close);
    };
  }, []);

  return <details ref={menu} className="relative sm:hidden"
    onClick={(event) => {
      if (event.target instanceof Element && event.target.closest("a")) {
        event.currentTarget.open = false;
      }
    }}
    onSubmit={(event) => { event.currentTarget.open = false; }}>
    <summary className={summaryClassName}>{label}</summary>
    <div className="absolute right-0 top-full mt-2 w-max min-w-44 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-[color:var(--nsg-surface)] p-2 shadow-xl">
      {children}
    </div>
  </details>;
}
