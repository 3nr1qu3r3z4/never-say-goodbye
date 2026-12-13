import { useId, useState } from "react";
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
  const [invalid, setInvalid] = useState(false);
  const errorId = useId();
  return (
    <fieldset onInvalid={() => setInvalid(true)} onChange={() => setInvalid(false)}>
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
              aria-describedby={invalid ? errorId : undefined}
              className="accent-[color:var(--nsg-accent)]"
            />
            {text.relationshipLabels[type.value]}
          </label>
        ))}
      </div>
      {invalid && <p id={errorId} role="alert" className="mt-3 text-sm text-rose-300">{text.chooseRelationship}</p>}
      <p className="mt-3 text-xs leading-5 text-slate-400">
        {text.bothCanEdit}
      </p>
    </fieldset>
  );
}
