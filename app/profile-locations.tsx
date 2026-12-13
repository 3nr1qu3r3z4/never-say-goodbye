export default function ProfileLocations({
  birthplace,
  location,
  bornLabel = "Born In",
  livesLabel = "Lives In",
}: {
  birthplace: string | null;
  location: string | null;
  bornLabel?: string;
  livesLabel?: string;
}) {
  const birth = birthplace?.trim();
  const current = location?.trim();
  if (!birth && !current) return null;

  return (
    <dl className="mt-4 space-y-3 text-sm">
      {birth && (
        <div>
          <dt className="font-medium text-[color:var(--nsg-accent-light)]">{bornLabel}</dt>
          <dd className="mt-1 text-slate-300">{birth}</dd>
        </div>
      )}
      {current && (
        <div>
          <dt className="font-medium text-[color:var(--nsg-accent-light)]">{livesLabel}</dt>
          <dd className="mt-1 text-slate-300">{current}</dd>
        </div>
      )}
    </dl>
  );
}
