import Image from "next/image";
import Link from "next/link";
import type { NavigationProfile } from "@/lib/frequent-visits";
import type { Language } from "@/lib/language";
import { dashboardMessages } from "@/lib/locales/dashboard";

const spanishRelationships: Record<string, string> = {
  Family: "Familia", Parent: "Padre o madre", Child: "Hijo o hija", Sibling: "Hermano o hermana",
  "Spouse/Partner": "Cónyuge o pareja", "Close Friend": "Amigo cercano", Mentor: "Mentor", Other: "Otro",
};

function ProfileCards({ profiles, language }: { profiles: NavigationProfile[]; language: Language }) {
  return (
    <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {profiles.map((profile) => (
        <li key={profile.id}>
          <Link
            href={`/moment-maker/${encodeURIComponent(profile.id)}`}
            className="flex h-full items-center gap-4 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-4 transition hover:border-[color:var(--nsg-accent)]/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
          >
            <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[color:var(--nsg-accent)]/30 bg-slate-900 font-serif text-lg text-[color:var(--nsg-accent-light)]">
              {profile.profilePhoto ? (
                <Image src={profile.profilePhoto} alt="" fill unoptimized sizes="56px" className="object-cover" />
              ) : (
                <span aria-hidden="true">{profile.displayName.slice(0, 1).toUpperCase()}</span>
              )}
            </span>
            <span className="min-w-0">
              <span className="block break-words font-serif text-lg text-white">{profile.displayName}</span>
              <span className="mt-1 block text-sm text-slate-400">{language === "es" ? spanishRelationships[profile.relationship] ?? profile.relationship : profile.relationship}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function FrequentVisits({ visited, suggested, language }: {
  visited: NavigationProfile[];
  suggested: NavigationProfile[];
  language: Language;
}) {
  const text = dashboardMessages[language];
  return (
    <div className="space-y-10">
      <section aria-labelledby="frequently-visited-heading">
        <h2 id="frequently-visited-heading" className="font-serif text-2xl text-white sm:text-3xl">
          {text.frequent}
        </h2>
        {visited.length ? <ProfileCards profiles={visited} language={language} /> : (
          <p className="mt-4 text-sm text-slate-400">
            {text.noVisits}
          </p>
        )}
      </section>
      {suggested.length > 0 && (
        <section aria-labelledby="suggested-connections-heading">
          <h2 id="suggested-connections-heading" className="font-serif text-2xl text-white sm:text-3xl">
            {text.suggested}
          </h2>
          <p className="mt-2 text-sm text-slate-400">{text.suggestedIntro}</p>
          <ProfileCards profiles={suggested} language={language} />
        </section>
      )}
    </div>
  );
}
