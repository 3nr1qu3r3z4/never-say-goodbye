import type { FamilyRelationship } from "./family-relationship-graph";

export type GenerationView = "mine" | "one-back" | "one-each" | "two-each" | "all";
export type LegacyTreeLink = { person: string; reference: string; generation: number };

const generationRanges: Record<GenerationView, readonly [number, number]> = {
  mine: [0, 0],
  "one-back": [0, 1],
  "one-each": [-1, 1],
  "two-each": [-2, 2],
  all: [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY],
};

function reachable(
  people: ReadonlySet<string>,
  edges: readonly FamilyRelationship[],
  focus: string,
  collapsed: ReadonlySet<string>,
  legacyLinks: readonly LegacyTreeLink[],
) {
  const neighbors = new Map<string, string[]>();
  for (const edge of edges) {
    if (!people.has(edge.from) || !people.has(edge.to)) continue;
    for (const [from, to] of [[edge.from, edge.to], [edge.to, edge.from]]) {
      const list = neighbors.get(from) ?? [];
      list.push(to);
      neighbors.set(from, list);
    }
  }
  for (const link of legacyLinks) {
    if (!people.has(link.person) || !people.has(link.reference)) continue;
    for (const [from, to] of [[link.person, link.reference], [link.reference, link.person]]) {
      const list = neighbors.get(from) ?? [];
      list.push(to);
      neighbors.set(from, list);
    }
  }
  const result = new Set<string>();
  if (!people.has(focus)) return result;
  const queue = [focus];
  result.add(focus);
  for (let index = 0; index < queue.length; index++) {
    const person = queue[index];
    if (collapsed.has(person)) continue;
    for (const next of neighbors.get(person) ?? []) {
      if (!result.has(next)) {
        result.add(next);
        queue.push(next);
      }
    }
  }
  return result;
}

function navigationGenerations(
  people: ReadonlySet<string>, edges: readonly FamilyRelationship[], focus: string, legacyLinks: readonly LegacyTreeLink[],
) {
  const neighbors = new Map<string, { id: string; offset: number }[]>();
  const connect = (from: string, to: string, offset: number) => {
    if (!people.has(from) || !people.has(to)) return;
    const list = neighbors.get(from) ?? [];
    list.push({ id: to, offset });
    neighbors.set(from, list);
  };
  for (const edge of edges) {
    const difference = edge.kind === "parent" ? -1 : 0;
    connect(edge.from, edge.to, difference);
    connect(edge.to, edge.from, -difference);
  }
  for (const link of legacyLinks) {
    connect(link.reference, link.person, link.generation);
    connect(link.person, link.reference, -link.generation);
  }
  const generations = new Map<string, number>();
  const distances = new Map<string, number>();
  const conflicts = new Set<string>();
  if (!people.has(focus)) return { generations, conflicts };
  const queue = [focus];
  generations.set(focus, 0);
  distances.set(focus, 0);
  for (let index = 0; index < queue.length; index++) {
    const person = queue[index];
    for (const neighbor of neighbors.get(person) ?? []) {
      const generation = generations.get(person)! + neighbor.offset;
      const distance = distances.get(person)! + 1;
      const existing = generations.get(neighbor.id);
      if (existing === undefined) {
        generations.set(neighbor.id, generation);
        distances.set(neighbor.id, distance);
        queue.push(neighbor.id);
      } else if (distances.get(neighbor.id) === distance && existing !== generation) {
        conflicts.add(neighbor.id);
      }
      if (distances.get(neighbor.id) === distance && conflicts.has(person)) conflicts.add(neighbor.id);
    }
  }
  return { generations, conflicts };
}

export function treeNavigation(
  people: ReadonlySet<string>,
  edges: readonly FamilyRelationship[],
  focus: string,
  view: GenerationView,
  collapsed: ReadonlySet<string>,
  legacyLinks: readonly LegacyTreeLink[] = [],
) {
  const { generations, conflicts } = navigationGenerations(people, edges, focus, legacyLinks);
  const connected = reachable(people, edges, focus, new Set(), legacyLinks);
  const expanded = reachable(people, edges, focus, collapsed, legacyLinks);
  const [minimum, maximum] = generationRanges[view];
  const visible = new Set<string>();
  const unpositioned = new Set<string>();
  for (const person of people) {
    if (!connected.has(person)) {
      unpositioned.add(person);
      continue;
    }
    if (!expanded.has(person)) continue;
    const generation = generations.get(person);
    if (person === focus) {
      visible.add(person);
    } else if (generation === undefined || conflicts.has(person)) {
      unpositioned.add(person);
    } else if (generation >= minimum && generation <= maximum) {
      visible.add(person);
    }
  }
  return { generations, visible, unpositioned, connected };
}

export function hiddenBranchCount(
  people: ReadonlySet<string>,
  edges: readonly FamilyRelationship[],
  focus: string,
  branch: string,
  legacyLinks: readonly LegacyTreeLink[] = [],
) {
  if (focus === branch) return 0;
  const all = reachable(people, edges, focus, new Set(), legacyLinks);
  const shortened = reachable(people, edges, focus, new Set([branch]), legacyLinks);
  let count = 0;
  for (const person of all) if (!shortened.has(person)) count++;
  return count;
}

export function treeFamilySides(owner: string, edges: readonly FamilyRelationship[], legacyLinks: readonly LegacyTreeLink[] = []) {
  const partners = edges.filter((edge) => edge.kind === "partner" && (edge.from === owner || edge.to === owner))
    .map((edge) => edge.from === owner ? edge.to : edge.from);
  const protectedPeople = new Set([owner, ...partners]);
  const protectedQueue = [...protectedPeople];
  for (let index = 0; index < protectedQueue.length; index++) {
    for (const edge of edges) {
      if (edge.kind === "parent" && edge.from === protectedQueue[index] && !protectedPeople.has(edge.to)) {
        protectedPeople.add(edge.to);
        protectedQueue.push(edge.to);
      }
    }
  }
  function side(roots: readonly string[]) {
    const ancestors = new Set(roots);
    const queue = [...roots];
    for (let index = 0; index < queue.length; index++) {
      for (const edge of edges) {
        if (edge.kind === "parent" && edge.to === queue[index] && !ancestors.has(edge.from)) {
          ancestors.add(edge.from);
          queue.push(edge.from);
        }
      }
    }
    const branch = new Set(ancestors);
    for (const edge of edges) {
      if (edge.kind !== "sibling") continue;
      if (ancestors.has(edge.from)) branch.add(edge.to);
      if (ancestors.has(edge.to)) branch.add(edge.from);
    }
    const descendants = [...branch];
    for (let index = 0; index < descendants.length; index++) {
      const person = descendants[index];
      if (protectedPeople.has(person) && !roots.includes(person)) continue;
      for (const edge of edges) {
        if (edge.kind === "parent" && edge.from === person && !branch.has(edge.to)) {
          branch.add(edge.to);
          descendants.push(edge.to);
        }
      }
    }
    const directBranch = new Set(branch);
    for (const edge of edges) {
      if (edge.kind !== "partner") continue;
      if (directBranch.has(edge.from)) branch.add(edge.to);
      if (directBranch.has(edge.to)) branch.add(edge.from);
    }
    for (const person of protectedPeople) branch.delete(person);
    return branch;
  }
  const ownerSide = side([owner]);
  const partnerSide = side(partners);
  let changed = true;
  while (changed) {
    changed = false;
    for (const link of legacyLinks) {
      if (protectedPeople.has(link.person)) continue;
      const ownerMatch = ownerSide.has(link.reference) || (link.reference === owner && link.generation > 0);
      const partnerMatch = partnerSide.has(link.reference) || (partners.includes(link.reference) && link.generation > 0);
      if (ownerMatch && !ownerSide.has(link.person)) { ownerSide.add(link.person); changed = true; }
      if (partnerMatch && !partnerSide.has(link.person)) { partnerSide.add(link.person); changed = true; }
    }
  }
  return { owner: ownerSide, partner: partnerSide };
}
