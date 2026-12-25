import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { logoutAction } from "@/app/actions/auth";
import { isFounder } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { getRequestLanguage } from "@/lib/request-language";
import { momentsForUsEnabled } from "@/lib/moments-for-us-enabled";
import { canManageSuccessor } from "@/lib/successor";
import { getTranslations } from "@/lib/translations";
import LanguageNavigation from "./language-navigation";
import MobileNavigationMenu from "./mobile-navigation-menu";

const linkClassName = "inline-flex min-h-11 items-center px-3 text-sm text-slate-200 transition hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]";
const menuItemClassName = "flex min-h-11 items-center rounded-lg px-4 text-sm text-slate-200 transition hover:bg-white/5 hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]";
const navClassName = "relative z-40 border-b border-[color:var(--nsg-border)]/10 bg-[color:var(--nsg-background)] px-4 py-3 sm:px-8";

function Brand() {
  return <Link href="/" aria-label="Never Say Goodbye" className="inline-flex min-h-11 items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">
    <Image src="/logo.png" alt="" width={271} height={276} className="h-11 w-auto" />
  </Link>;
}

async function NavigationActions() {
  const user = await getCurrentUser();
  const messages = getTranslations(await getRequestLanguage()).navigation;
  if (!user) return <div className="ml-auto flex items-center">
    <Link href="/pricing" className={`${linkClassName} px-2 text-xs sm:px-3 sm:text-sm`}>{messages.pricing}</Link>
    <Link href="/login" className={linkClassName}>{messages.signIn}</Link>
  </div>;

  const successorEligible = await canManageSuccessor(user.id);
  const links = [
    ["/dashboard", messages.dashboard],
    ["/create-moment", messages.createMoment],
    ["/legacy-tree", messages.legacyTree],
    ["/family-calendar", messages.familyCalendar],
    ["/honored-lives", messages.honoredLives],
    ...(momentsForUsEnabled() ? [["/moments-for-us", messages.momentsForUs]] : []),
    ["/legacy-controls", messages.legacyControls],
    ...(successorEligible ? [["/my-profile/successor", messages.legacySuccessor]] : []),
    ["/my-profile", messages.myProfile],
    ["/my-profile/membership", messages.membership],
    ["/help", messages.helpMenu],
    ...(isFounder(user) ? [["/admin-dashboard", messages.adminDashboard]] : []),
  ];

  return <div className="ml-auto flex items-center">
    <MobileNavigationMenu label={messages.menu} summaryClassName={`${linkClassName} cursor-pointer list-none`}>
      {links.map(([href, label]) => <Link key={href} href={href} className={menuItemClassName}>{label}</Link>)}
    </MobileNavigationMenu>
    <form action={logoutAction}>
      <button type="submit" className={linkClassName}>{messages.signOut}</button>
    </form>
  </div>;
}

async function LocalizedNavigation() {
  const language = await getRequestLanguage();
  return <nav lang={language} aria-label={getTranslations(language).navigation.mainNavigation} className={navClassName}>
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between">
      <div className="flex min-w-0 items-center gap-2">
        <Brand />
        <LanguageNavigation language={language} label={getTranslations(language).navigation.language} />
      </div>
      <Suspense fallback={null}><NavigationActions /></Suspense>
    </div>
  </nav>;
}

export default function SiteNavigation() {
  return <Suspense fallback={<nav className={navClassName}><div className="mx-auto max-w-7xl"><Brand /></div></nav>}>
    <LocalizedNavigation />
  </Suspense>;
}
