import type { FamilyRelationship } from "./family-relationship-graph";
import type { LegacyTreeLink } from "./legacy-tree-navigation";

type Person = { id: string; name: string; generation: number };
type Point = { x: number; y: number };

export const treeCardWidth = 160;
export const treeCardHeight = 140;
export const treeRowHeight = 185;
const columnWidth = 174;
const branchColumns = 12;

export function treeParentPath(parent: Point, child: Point, detourX?: number) {
  const startX = parent.x + treeCardWidth / 2;
  const endX = child.x + treeCardWidth / 2;
  const startY = parent.y + treeCardHeight;
  if (detourX !== undefined) {
    return `M ${startX} ${startY} V ${startY + 8} H ${detourX} V ${child.y - 8} H ${endX} V ${child.y}`;
  }
  const middleY = (startY + child.y) / 2;
  return `M ${startX} ${startY} V ${middleY} H ${endX} V ${child.y}`;
}

export function layoutFamilyTree(
  people: readonly Person[], edges: readonly FamilyRelationship[], focus: string, legacyLinks: readonly LegacyTreeLink[] = [],
  sides?: { owner: ReadonlySet<string>; partner: ReadonlySet<string> },
) {
  const rows = new Map<number, Person[]>();
  for (const person of people) {
    const row = rows.get(person.generation) ?? [];
    row.push(person);
    rows.set(person.generation, row);
  }
  const generationOrder = [...rows.keys()].sort((a, b) => b - a);
  const placementOrder = [...generationOrder].sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
  const positions = new Map<string, Point>();
  const focusPartners = new Set(edges.filter((edge) => edge.kind === "partner" && (edge.from === focus || edge.to === focus))
    .map((edge) => edge.from === focus ? edge.to : edge.from));
  const comparePeople = (a: Person, b: Person) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

  for (const generation of placementOrder) {
    const row = rows.get(generation)!;
    if (generation === 0) {
      const center = row.filter((person) => person.id === focus || focusPartners.has(person.id))
        .sort((a, b) => Number(b.id === focus) - Number(a.id === focus) || comparePeople(a, b));
      const others = row.filter((person) => person.id !== focus && !focusPartners.has(person.id)).sort(comparePeople);
      const ownerSide = others.filter((person) => sides?.owner.has(person.id) && !sides.partner.has(person.id));
      const partnerSide = others.filter((person) => sides?.partner.has(person.id) && !sides.owner.has(person.id));
      const neutral = others.filter((person) => !ownerSide.includes(person) && !partnerSide.includes(person));
      const middle = Math.ceil(neutral.length / 2);
      const left = [...ownerSide, ...neutral.slice(0, middle)];
      const right = [...neutral.slice(middle), ...partnerSide];
      if (row.length <= branchColumns * 2) {
        const ordered = [...left, ...center, ...right];
        ordered.forEach((person, index) => positions.set(person.id, { x: (index - (ordered.length - 1) / 2) * columnWidth, y: 0 }));
      } else {
        const centralPeople = new Set([focus, ...focusPartners]);
        const centralChildren = new Set(edges.filter((edge) => edge.kind === "parent" && centralPeople.has(edge.from))
          .map((edge) => edge.to));
        const childHalfWidth = Math.min(branchColumns, Math.ceil((centralChildren.size - 1) / 2));
        center.forEach((person, index) => positions.set(person.id, { x: index * columnWidth, y: 0 }));
        left.reverse().forEach((person, index) => positions.set(person.id, {
          x: -(index % branchColumns + Math.max(1, childHalfWidth + 1)) * columnWidth, y: Math.floor(index / branchColumns),
        }));
        right.forEach((person, index) => positions.set(person.id, {
          x: (center.length + Math.max(0, childHalfWidth) + index % branchColumns) * columnWidth, y: Math.floor(index / branchColumns),
        }));
      }
      continue;
    }
    const anchored = row.map((person) => {
      const relevant = edges.filter((edge) => edge.kind === "parent" && (
        generation > 0 ? edge.from === person.id && positions.has(edge.to) : edge.to === person.id && positions.has(edge.from)
      )).map((edge) => positions.get(generation > 0 ? edge.to : edge.from)!.x);
      for (const link of legacyLinks) {
        const other = link.person === person.id ? link.reference : link.reference === person.id ? link.person : null;
        if (other && positions.has(other)) relevant.push(positions.get(other)!.x);
      }
      return { person, desired: relevant.length ? relevant.reduce((sum, value) => sum + value, 0) / relevant.length : 0 };
    }).sort((a, b) => a.desired - b.desired || comparePeople(a.person, b.person));
    if (anchored.length > branchColumns * 2) {
      const origin = positions.get(focus)?.x ?? 0;
      const occupied: Set<number>[] = [];
      const closestFirst = [...anchored].sort((a, b) => Math.abs(a.desired - origin) - Math.abs(b.desired - origin) || comparePeople(a.person, b.person));
      for (const item of closestFirst) {
        let level = occupied.findIndex((slots) => slots.size < branchColumns * 2);
        if (level < 0) { level = occupied.length; occupied.push(new Set()); }
        const slots = occupied[level];
        let best = -branchColumns;
        let distance = Number.POSITIVE_INFINITY;
        for (let slot = -branchColumns; slot < branchColumns; slot++) {
          const candidateDistance = Math.abs(origin + slot * columnWidth - item.desired);
          if (!slots.has(slot) && candidateDistance < distance) { best = slot; distance = candidateDistance; }
        }
        slots.add(best);
        positions.set(item.person.id, { x: origin + best * columnWidth, y: level });
      }
      continue;
    }
    const assigned: number[] = [];
    for (const item of anchored) assigned.push(assigned.length ? Math.max(item.desired, assigned[assigned.length - 1] + columnWidth) : item.desired);
    const adjustment = anchored.length
      ? (assigned.reduce((sum, x) => sum + x, 0) - anchored.reduce((sum, item) => sum + item.desired, 0)) / anchored.length
      : 0;
    anchored.forEach((item, index) => positions.set(item.person.id, { x: assigned[index] - adjustment, y: 0 }));
  }

  const placed = new Set<string>();
  const occupied: Point[] = [];
  let height = treeCardHeight + 40;
  for (const generation of generationOrder) {
    const row = [...rows.get(generation)!].sort((a, b) =>
      Number(b.id === focus || focusPartners.has(b.id)) - Number(a.id === focus || focusPartners.has(a.id)) ||
      Math.abs(positions.get(a.id)!.x - (positions.get(focus)?.x ?? 0)) - Math.abs(positions.get(b.id)!.x - (positions.get(focus)?.x ?? 0)) ||
      comparePeople(a, b));
    for (const person of row) {
      const point = positions.get(person.id)!;
      let y = 20 + (generationOrder.indexOf(generation) + point.y) * treeRowHeight;
      for (const edge of edges) {
        if (edge.kind === "parent" && edge.to === person.id && placed.has(edge.from)) {
          y = Math.max(y, positions.get(edge.from)!.y + treeRowHeight);
        }
      }
      while (occupied.some((other) => Math.abs(point.x - other.x) < treeCardWidth && Math.abs(y - other.y) < treeCardHeight)) {
        y += treeRowHeight;
      }
      point.y = y;
      placed.add(person.id);
      occupied.push(point);
      height = Math.max(height, y + treeCardHeight + 20);
    }
  }
  const points = [...positions.values()];
  const minimum = points.length ? Math.min(...points.map((point) => point.x)) : 0;
  const maximum = points.length ? Math.max(...points.map((point) => point.x)) : 0;
  const width = Math.max(400, maximum - minimum + treeCardWidth + 32);
  for (const point of points) point.x += (width - (maximum - minimum + treeCardWidth)) / 2 - minimum;
  return { positions, width, height: Math.max(treeCardHeight + 40, height) };
}
