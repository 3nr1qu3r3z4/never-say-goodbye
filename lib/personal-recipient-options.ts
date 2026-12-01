type Person = { id: string; name: string };
type RelationshipKind = "connection" | "family";

export type PersonalRecipientOption = Person & { kinds: RelationshipKind[] };

export function personalRecipientOptions(recipients: { connections: Person[]; family: Person[] }) {
  const people = new Map<string, PersonalRecipientOption>();
  for (const [kind, group] of [["connection", recipients.connections], ["family", recipients.family]] as const) {
    for (const person of group) {
      const existing = people.get(person.id);
      if (existing) existing.kinds.push(kind);
      else people.set(person.id, { ...person, kinds: [kind] });
    }
  }
  return Array.from(people.values()).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export function choosePersonalRecipient(
  options: PersonalRecipientOption[],
  id: string,
  previous: { personalRecipientId?: string; personalRecipientKind?: RelationshipKind | "" },
) {
  const person = options.find((option) => option.id === id);
  if (!person) return { personalRecipientId: "", personalRecipientKind: "" as const };
  const kind = previous.personalRecipientId === id && previous.personalRecipientKind &&
    person.kinds.includes(previous.personalRecipientKind)
    ? previous.personalRecipientKind : person.kinds[0];
  return { personalRecipientId: person.id, personalRecipientKind: kind };
}
