export type FamilyRelationship = {
  kind: "parent" | "partner" | "sibling";
  from: string;
  to: string;
};

export type RelationshipError = "missing-person" | "same-person" | "duplicate" | "ancestry-cycle";

function sameRelationship(a: FamilyRelationship, b: FamilyRelationship) {
  return a.kind === b.kind && (
    (a.from === b.from && a.to === b.to) ||
    (a.kind !== "parent" && a.from === b.to && a.to === b.from)
  );
}

function descendants(edges: readonly FamilyRelationship[], person: string) {
  const children = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.kind !== "parent") continue;
    const list = children.get(edge.from) ?? [];
    list.push(edge.to);
    children.set(edge.from, list);
  }
  const seen = new Set([person]);
  const queue = [person];
  for (let index = 0; index < queue.length; index++) {
    for (const child of children.get(queue[index]) ?? []) {
      if (!seen.has(child)) {
        seen.add(child);
        queue.push(child);
      }
    }
  }
  return seen;
}

export function validateFamilyRelationship(
  people: ReadonlySet<string>,
  edges: readonly FamilyRelationship[],
  candidate: FamilyRelationship,
): RelationshipError | null {
  if (!people.has(candidate.from) || !people.has(candidate.to)) return "missing-person";
  if (candidate.from === candidate.to) return "same-person";
  if (edges.some((edge) => sameRelationship(edge, candidate))) return "duplicate";
  if (candidate.kind === "parent" && descendants(edges, candidate.to).has(candidate.from)) return "ancestry-cycle";
  return null;
}

type Neighbor = { id: string; difference: number };

function adjacency(people: ReadonlySet<string>, edges: readonly FamilyRelationship[]) {
  const result = new Map<string, Neighbor[]>();
  for (const id of people) result.set(id, []);
  for (const edge of edges) {
    if (!people.has(edge.from) || !people.has(edge.to)) continue;
    const difference = edge.kind === "parent" ? -1 : 0;
    result.get(edge.from)?.push({ id: edge.to, difference });
    result.get(edge.to)?.push({ id: edge.from, difference: -difference });
  }
  return result;
}

export function familyGenerations(
  people: ReadonlySet<string>,
  edges: readonly FamilyRelationship[],
  focus: string,
) {
  const generations = new Map<string, number>();
  const conflicts = new Set<string>();
  if (!people.has(focus)) return { generations, conflicts };
  const neighbors = adjacency(people, edges);
  const queue = [focus];
  generations.set(focus, 0);
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index];
    const generation = generations.get(id)!;
    for (const neighbor of neighbors.get(id) ?? []) {
      const next = generation + neighbor.difference;
      const existing = generations.get(neighbor.id);
      if (existing === undefined) {
        generations.set(neighbor.id, next);
        queue.push(neighbor.id);
      } else if (existing !== next) {
        conflicts.add(id);
        conflicts.add(neighbor.id);
      }
    }
  }
  return { generations, conflicts };
}

function ancestorDistances(edges: readonly FamilyRelationship[], person: string) {
  const parents = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.kind !== "parent") continue;
    const list = parents.get(edge.to) ?? [];
    list.push(edge.from);
    parents.set(edge.to, list);
  }
  const distances = new Map([[person, 0]]);
  const queue = [person];
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index];
    for (const parent of parents.get(id) ?? []) {
      if (!distances.has(parent)) {
        distances.set(parent, distances.get(id)! + 1);
        queue.push(parent);
      }
    }
  }
  return distances;
}

export type OwnerRelationship =
  | { kind: "owner" | "partner" | "sibling" | "parent-in-law" | "family" }
  | { kind: "ancestor" | "descendant"; generations: number }
  | { kind: "aunt-uncle" | "niece-nephew"; greats: number }
  | { kind: "cousin"; degree: number; removed: number };

export function relationshipToOwner(
  edges: readonly FamilyRelationship[],
  owner: string,
  person: string,
): OwnerRelationship {
  if (owner === person) return { kind: "owner" };
  if (edges.some((edge) => edge.kind === "partner" && sameRelationship(edge, { kind: "partner", from: owner, to: person }))) {
    return { kind: "partner" };
  }
  const ownerAncestors = ancestorDistances(edges, owner);
  const personAncestors = ancestorDistances(edges, person);
  const ancestor = ownerAncestors.get(person);
  if (ancestor) return { kind: "ancestor", generations: ancestor };
  const descendant = personAncestors.get(owner);
  if (descendant) return { kind: "descendant", generations: descendant };
  if (edges.some((edge) => edge.kind === "sibling" && sameRelationship(edge, { kind: "sibling", from: owner, to: person }))) {
    return { kind: "sibling" };
  }
  const shared = Array.from(ownerAncestors, ([id, ownerDistance]) => ({
    ownerDistance, personDistance: personAncestors.get(id),
  })).filter((item): item is { ownerDistance: number; personDistance: number } =>
    item.personDistance !== undefined && item.ownerDistance > 0 && item.personDistance > 0,
  ).sort((a, b) => a.ownerDistance + a.personDistance - b.ownerDistance - b.personDistance);
  const closest = shared[0];
  if (closest) {
    const { ownerDistance, personDistance } = closest;
    if (ownerDistance === 1 && personDistance === 1) return { kind: "sibling" };
    if (personDistance === 1) return { kind: "aunt-uncle", greats: ownerDistance - 2 };
    if (ownerDistance === 1) return { kind: "niece-nephew", greats: personDistance - 2 };
    return { kind: "cousin", degree: Math.min(ownerDistance, personDistance) - 1, removed: Math.abs(ownerDistance - personDistance) };
  }
  const siblingPaths: { ownerDistance: number; personDistance: number }[] = [];
  for (const edge of edges) {
    if (edge.kind !== "sibling") continue;
    for (const [ownerSide, personSide] of [[edge.from, edge.to], [edge.to, edge.from]]) {
      const ownerDistance = ownerAncestors.get(ownerSide);
      const personDistance = personAncestors.get(personSide);
      if (ownerDistance !== undefined && personDistance !== undefined) siblingPaths.push({ ownerDistance, personDistance });
    }
  }
  siblingPaths.sort((a, b) => a.ownerDistance + a.personDistance - b.ownerDistance - b.personDistance);
  const siblingPath = siblingPaths[0];
  if (siblingPath) {
    const { ownerDistance, personDistance } = siblingPath;
    if (ownerDistance === 0 && personDistance === 0) return { kind: "sibling" };
    if (personDistance === 0) return { kind: "aunt-uncle", greats: ownerDistance - 1 };
    if (ownerDistance === 0) return { kind: "niece-nephew", greats: personDistance - 1 };
    return { kind: "cousin", degree: Math.min(ownerDistance, personDistance), removed: Math.abs(ownerDistance - personDistance) };
  }
  const partners = edges.filter((edge) => edge.kind === "partner" && (edge.from === owner || edge.to === owner))
    .map((edge) => edge.from === owner ? edge.to : edge.from);
  if (partners.some((partner) => edges.some((edge) => edge.kind === "parent" && edge.from === person && edge.to === partner))) {
    return { kind: "parent-in-law" };
  }
  return { kind: "family" };
}
