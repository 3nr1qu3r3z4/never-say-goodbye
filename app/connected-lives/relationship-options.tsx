import { relationshipTypes } from "@/lib/connected-lives";
import type { Language } from "@/lib/language";
import { connectedLivesLinkMessages } from "@/lib/locales/connected-lives-links";

export default function RelationshipOptions({
  selected,
  language = "en",
}: {
  selected?: string | null;
  language?: Language;
}) {
  const text = connectedLivesLinkMessages[language];
  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-200">
        {text.howKnow}
      </legend>
      <div className="mt-3 space-y-2">
        {relationshipTypes.map((type) => (
          <label
            key={type.value}
            className="flex items-center gap-2 text-sm text-slate-300"
          >
            <input
              type="radio"
              name="relationshipType"
              value={type.value}
              defaultChecked={selected === type.value}
              required
              onInvalid={(event) => event.currentTarget.setCustomValidity(text.chooseRelationship)}
              onChange={(event) => event.currentTarget.setCustomValidity("")}
              className="accent-[color:var(--nsg-accent)]"
            />
            {text.relationshipLabels[type.value]}
          </label>
        ))}
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-400">
        {text.bothCanEdit}
      </p>
    </fieldset>
  );
}
