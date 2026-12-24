import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import SiteNavigation from "./site-navigation";
import SiteVisitTracker from "./site-visit-tracker";
import AccountActivityTracker from "./account-activity-tracker";
import CurrentTheme from "./current-theme";
import GlobalFamilyFeed from "./global-family-feed";
import SrMomentTech from "./sr-moment-tech";
import AccountTimeZone from "./account-time-zone";
import { ErrorLanguageProvider } from "./error-language";
import { getCurrentUser } from "@/lib/auth";
import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import { getRequestLanguage } from "@/lib/request-language";
import { getTranslations, type Translation } from "@/lib/translations";
import type { Language } from "@/lib/language";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { title, motto, preserve, share } = getTranslations(await getRequestLanguage()).homepage;
  return { title, description: `${motto} ${preserve} ${share}` };
}

export const instant = false;

async function AuthenticatedFamilyFeed() {
  const user = await getCurrentUser();
  return user ? <GlobalFamilyFeed language={user.preferredLanguage} /> : null;
}

async function InitializeAccountTimeZone() {
  const user = await getCurrentUser();
  return user && !user.timeZone ? <AccountTimeZone initialize language={user.preferredLanguage} /> : null;
}

async function AuthenticatedMomentTech() {
  if (process.env.SR_MOMENT_TECH_ENABLED !== "true" || process.env.VERCEL_ENV === "production") return null;
  const user = await getCurrentUser();
  return user ? <SrMomentTech language={user.preferredLanguage} canSend={cannotOpenUntilEnabled(user.id)} /> : null;
}

function FooterLinks({ messages, language }: { messages: Translation["navigation"]; language: Language }) {
  return (
    <nav lang={language} aria-label={messages.footerNavigation} className="flex flex-wrap justify-center gap-x-6">
      {([
        ["/about", messages.about],
        ["/pricing", messages.pricing],
        ["/privacy", messages.privacy],
        ["/terms", messages.terms],
        ["/contact-support", messages.contactSupport],
      ] as const).map(([href, label]) => (
        <Link key={href} href={href} className="inline-flex min-h-11 items-center text-sm text-[color:var(--nsg-footer-link)] transition hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
          {label}
        </Link>
      ))}
    </nav>
  );
}

async function LocalizedFooter() {
  const language = await getRequestLanguage();
  return <FooterLinks messages={getTranslations(language).navigation} language={language} />;
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const language = await getRequestLanguage();
  return (
    <html
      lang={language}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Suspense fallback={null}><CurrentTheme /></Suspense>
        <Suspense fallback={null}><SiteVisitTracker /></Suspense>
        <Suspense fallback={null}><AccountActivityTracker /></Suspense>
        <Suspense fallback={null}><InitializeAccountTimeZone /></Suspense>
        <SiteNavigation />
        <div className="nsg-page-content flex-1">
          <ErrorLanguageProvider language={language}>{children}</ErrorLanguageProvider>
        </div>
        <Suspense fallback={null}><AuthenticatedFamilyFeed /></Suspense>
        <Suspense fallback={null}><AuthenticatedMomentTech /></Suspense>
        <footer className="mt-auto text-center">
          <div className="relative flex min-h-48 items-center justify-center overflow-hidden bg-[color:var(--nsg-footer-top)] px-6 py-10">
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center text-[clamp(10rem,25vw,17rem)] leading-none font-bold tracking-tight text-[color:var(--nsg-footer-watermark)]">NSG</span>
            <div className="relative">
              <p className="mt-3 text-sm text-[color:var(--nsg-footer-text)]">{getTranslations(language).homepage.footerFamily}</p>
              <p className="mt-1 text-xs text-[color:var(--nsg-footer-text)]">{getTranslations(language).homepage.footerPlatform}</p>
            </div>
          </div>
          <div className="bg-[color:var(--nsg-footer-bottom)] px-6 py-8">
            <Suspense fallback={<div aria-hidden="true" className="min-h-11" />}>
              <LocalizedFooter />
            </Suspense>
            <p className="mt-4 text-xs text-[color:var(--nsg-footer-muted)]">&copy; Never Say Goodbye LLC</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
