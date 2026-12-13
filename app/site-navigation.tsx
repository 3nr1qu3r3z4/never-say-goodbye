import Link from "next/link";
import { Suspense } from "react";
import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { getRequestLanguage } from "@/lib/request-language";
import { getTranslations } from "@/lib/translations";
import LanguageNavigation from "./language-navigation";
import MobileNavigationMenu from "./mobile-navigation-menu";

const interactionClassName =
  "transition-colors hover:text-[color:var(--nsg-accent-light)] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]";
const brandTypographyClassName = "font-serif font-normal text-base sm:text-lg";
const linkClassName =
  `inline-flex min-h-11 cursor-pointer items-center px-3 text-slate-200 ${interactionClassName}`;
const menuItemClassName =
  `flex min-h-11 w-full cursor-pointer items-center rounded-lg px-4 text-left text-slate-200 hover:bg-white/5 ${interactionClassName}`;
const navClassName =
  "relative z-40 border-b border-[color:var(--nsg-border)]/10 bg-[color:var(--nsg-background)] px-4 py-3 text-slate-100 sm:px-8";
const brandClassName = `inline-flex min-h-11 items-center text-white ${brandTypographyClassName} ${interactionClassName}`;

async function NavigationActions() {
  const user = await getCurrentUser();
  const messages = getTranslations(await getRequestLanguage()).navigation;
  return (
    <>
      <div className="hidden items-center gap-2 sm:flex">
        {user ? (
          <>
            <Link href="/dashboard" className={`${linkClassName} ${brandTypographyClassName}`}>
              {messages.myLegacy}
            </Link>
            <form action={logoutAction}>
              <button type="submit" className={`${linkClassName} ${brandTypographyClassName}`}>
                {messages.signOut}
              </button>
            </form>
          </>
        ) : (
          <>
            <Link href="/signup" className={`${linkClassName} ${brandTypographyClassName}`}>
              {messages.createLegacy}
            </Link>
            <Link href="/login" className={`${linkClassName} ${brandTypographyClassName}`}>
              {messages.signIn}
            </Link>
          </>
        )}
      </div>
      <MobileNavigationMenu label={messages.menu} summaryClassName={`${linkClassName} cursor-pointer list-none font-medium text-sm`}>
          {user ? (
            <>
              <Link
                href="/dashboard"
                className={`${menuItemClassName} ${brandTypographyClassName}`}
              >
                {messages.myLegacy}
              </Link>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className={`${menuItemClassName} ${brandTypographyClassName}`}
                >
                  {messages.signOut}
                </button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/signup"
                className={`${menuItemClassName} ${brandTypographyClassName}`}
              >
                {messages.createLegacy}
              </Link>
              <Link
                href="/login"
                className={`${menuItemClassName} ${brandTypographyClassName}`}
              >
                {messages.signIn}
              </Link>
            </>
          )}
      </MobileNavigationMenu>
    </>
  );
}

async function NavigationBrand() {
  const language = await getRequestLanguage();
  return <LanguageNavigation language={language} label={getTranslations(language).navigation.language}
    className={brandClassName} />;
}

async function LocalizedNavigation() {
  const language = await getRequestLanguage();
  const messages = getTranslations(language).navigation;
  return (
    <nav lang={language} aria-label={messages.mainNavigation} className={navClassName}>
      <div className="mx-auto flex max-w-7xl items-center justify-between">
        <Suspense fallback={<Link href="/" className={brandClassName}>Never Say Goodbye</Link>}>
          <NavigationBrand />
        </Suspense>
        <Suspense fallback={null}>
          <NavigationActions />
        </Suspense>
      </div>
    </nav>
  );
}

export default function SiteNavigation() {
  return (
    <Suspense fallback={<nav className={navClassName}><div className="mx-auto flex max-w-7xl items-center justify-between">
      <Link href="/" className={brandClassName}>Never Say Goodbye</Link>
    </div></nav>}>
      <LocalizedNavigation />
    </Suspense>
  );
}
