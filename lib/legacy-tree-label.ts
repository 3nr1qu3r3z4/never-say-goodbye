import { relationshipToOwner, type FamilyRelationship } from "./family-relationship-graph";
import { legacyTreeText } from "./locales/legacy-tree";
import type { Language } from "./language";

type Person = { id: string; legacyRelationship: string; legacyReference: string | null; legacyReferenceUnavailable?: boolean };

const words = {
  en: {
    owner: "Tree owner", partner: "Partner", sibling: "Sibling", parent: "Parent", grandparent: "Grandparent",
    child: "Child", grandchild: "Grandchild", inlaw: "Parent-in-law", aunt: "Aunt or uncle",
    greataunt: "Great-aunt or great-uncle", niece: "Niece or nephew", greatniece: "Great-niece or great-nephew",
    family: "Family member", ancestor: "Ancestor", descendant: "Descendant", cousin: "Cousin",
    generations: "generations", degree: "degree", removed: "generations removed",
  },
  es: {
    owner: "Propietario del árbol", partner: "Pareja", sibling: "Hermano/a", parent: "Padre o madre", grandparent: "Abuelo/a",
    child: "Hijo/a", grandchild: "Nieto/a", inlaw: "Suegro/a", aunt: "Tío/a",
    greataunt: "Tío/a abuelo/a", niece: "Sobrino/a", greatniece: "Sobrino/a nieto/a",
    family: "Familiar", ancestor: "Antepasado/a", descendant: "Descendiente", cousin: "Primo/a",
    generations: "generaciones", degree: "grado", removed: "generaciones de diferencia",
  },
} as const;

export function ownerRelationshipLabel(
  person: Person,
  owner: string,
  edges: readonly FamilyRelationship[],
  language: Language,
  names?: ReadonlyMap<string, string>,
) {
  const t = words[language];
  if (person.id === owner) return t.owner;
  const recorded = person.legacyRelationship?.trim() ?? "";
  if (person.legacyReferenceUnavailable) {
    const review = language === "es" ? "parentesco por revisar" : "relationship needs review";
    return recorded ? `${legacyTreeText(language, recorded)} · ${review}` : review;
  }
  if (recorded && recorded.toLowerCase() !== "family member") {
    const reference = person.legacyReference ?? owner;
    if (reference === owner) return legacyTreeText(language, recorded);
    const referenceName = names?.get(reference);
    if (referenceName && reference !== person.id) {
      return `${legacyTreeText(language, recorded)} ${language === "es" ? "de" : "of"} ${referenceName}`;
    }
  }
  const relation = relationshipToOwner(edges, owner, person.id);
  if (relation.kind === "owner") return t.owner;
  if (relation.kind === "partner") return t.partner;
  if (relation.kind === "sibling") return t.sibling;
  if (relation.kind === "parent-in-law") return t.inlaw;
  if (relation.kind === "ancestor") return relation.generations === 1 ? t.parent : relation.generations === 2 ? t.grandparent : `${t.ancestor} · ${relation.generations} ${t.generations}`;
  if (relation.kind === "descendant") return relation.generations === 1 ? t.child : relation.generations === 2 ? t.grandchild : `${t.descendant} · ${relation.generations} ${t.generations}`;
  if (relation.kind === "aunt-uncle") return relation.greats === 0 ? t.aunt : relation.greats === 1 ? t.greataunt : `${t.aunt} · ${relation.greats} ${t.generations}`;
  if (relation.kind === "niece-nephew") return relation.greats === 0 ? t.niece : relation.greats === 1 ? t.greatniece : `${t.niece} · ${relation.greats} ${t.generations}`;
  if (relation.kind === "cousin") return `${t.cousin} · ${t.degree} ${relation.degree}${relation.removed ? ` · ${relation.removed} ${t.removed}` : ""}`;
  if ((!person.legacyReference || person.legacyReference === owner) && person.legacyRelationship) return legacyTreeText(language, person.legacyRelationship);
  return t.family;
}
