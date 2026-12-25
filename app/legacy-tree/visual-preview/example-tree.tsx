"use client";

import { useEffect, useRef, useState } from "react";
import { examplePeople, generationShade, type ExamplePerson } from "./family-example";

const cardWidth = 160;
const cardHeight = 120;
const rowHeight = 155;
const canvasWidth = 1960;
const highestGeneration = Math.max(...examplePeople.map((person) => person.generation));
const lowestGeneration = Math.min(...examplePeople.map((person) => person.generation));
const canvasHeight = (highestGeneration - lowestGeneration) * rowHeight + cardHeight + 40;
const xOf = (person: ExamplePerson) => canvasWidth / 2 + person.x * 0.88;
const yOf = (person: ExamplePerson) => 20 + (highestGeneration - person.generation) * rowHeight;
const controlClass = "min-h-11 rounded-full border border-[color:var(--nsg-accent)]/60 px-4 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]";

export default function ExampleTree() {
  const [zoom, setZoom] = useState(0.8);
  const [showLeft, setShowLeft] = useState(true);
  const [showRight, setShowRight] = useState(true);
  const [selected, setSelected] = useState<ExamplePerson | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const previousZoom = useRef(zoom);
  const visible = examplePeople.filter((person) =>
    person.side === "center" || (person.side === "left" ? showLeft : showRight));
  const visibleById = new Map(visible.map((person) => [person.id, person]));

  useEffect(() => {
    if (viewport.current) {
      viewport.current.scrollLeft = (viewport.current.scrollWidth - viewport.current.clientWidth) / 2;
      viewport.current.scrollTop = Math.max(0, yOf(examplePeople.find((person) => person.id === "owner")!) * 0.8 - viewport.current.clientHeight / 2);
    }
  }, []);

  useEffect(() => {
    const element = viewport.current;
    if (element && previousZoom.current !== zoom) {
      const ratio = zoom / previousZoom.current;
      element.scrollLeft = (element.scrollLeft + element.clientWidth / 2) * ratio - element.clientWidth / 2;
      element.scrollTop = (element.scrollTop + element.clientHeight / 2) * ratio - element.clientHeight / 2;
    }
    previousZoom.current = zoom;
  }, [zoom]);

  return (
    <section aria-labelledby="example-heading" className="mx-auto max-w-6xl px-4 pb-20 sm:px-8">
      <div className="rounded-2xl border border-[color:var(--nsg-accent)]/25 bg-white/[0.03] p-5 text-center sm:p-6">
        <h2 id="example-heading" className="font-serif text-2xl text-white sm:text-3xl">A fictional family example</h2>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          This read-only design preview uses fictional people and does not access or change your family records.
          Lines show only the parent relationships included in this example. The children are grouped together
          without a connecting line so the grouping does not imply shared parentage.
        </p>
      </div>
      <div className="mt-5 flex flex-col items-center gap-2" aria-label="Tree controls">
        <div className="flex items-center justify-center gap-2">
          <button type="button" className={`${controlClass} w-11`} onClick={() => setZoom((value) => Math.max(0.4, +(value - 0.1).toFixed(1)))} disabled={zoom <= 0.4} aria-label="Zoom out">−</button>
          <span aria-live="polite" className="min-w-14 text-center text-sm text-slate-300">{Math.round(zoom * 100)}%</span>
          <button type="button" className={`${controlClass} w-11`} onClick={() => setZoom((value) => Math.min(1.2, +(value + 0.1).toFixed(1)))} disabled={zoom >= 1.2} aria-label="Zoom in">+</button>
        </div>
        <div className="grid w-full max-w-[26rem] grid-cols-1 gap-2 min-[440px]:grid-cols-2">
          <button type="button" className={controlClass} aria-expanded={showLeft} onClick={() => setShowLeft(!showLeft)}>{showLeft ? "Hide" : "Show"} My Family</button>
          <button type="button" className={controlClass} aria-expanded={showRight} onClick={() => setShowRight(!showRight)}>{showRight ? "Hide" : "Show"} Partner&apos;s Family</button>
        </div>
      </div>
      <p className="mt-3 text-center text-sm text-slate-400">Scroll or swipe in any direction to explore the tree. Use the arrow keys when the tree is focused.</p>
      <div ref={viewport} tabIndex={0} role="region" aria-label="Fictional family tree, scroll to explore" className="mt-4 max-h-[70vh] overflow-auto rounded-3xl border border-[color:var(--nsg-accent)]/25 bg-slate-950/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">
        <div style={{ width: canvasWidth * zoom, height: canvasHeight * zoom, position: "relative" }}>
          <div style={{ width: canvasWidth, height: canvasHeight, transform: `scale(${zoom})`, transformOrigin: "top left", position: "absolute" }}>
            <svg aria-hidden="true" width={canvasWidth} height={canvasHeight} className="pointer-events-none absolute inset-0">
              {visible.flatMap((person) => (person.generation === -1 ? [] : person.parents ?? []).map((parentId) => {
                const parent = visibleById.get(parentId);
                if (!parent) return null;
                const x1 = xOf(parent);
                const y1 = yOf(parent) + cardHeight;
                const x2 = xOf(person);
                const y2 = yOf(person);
                const middle = (y1 + y2) / 2;
                return <path key={`${parentId}-${person.id}`} d={`M ${x1} ${y1} V ${middle} H ${x2} V ${y2}`} fill="none" stroke="var(--nsg-accent)" strokeOpacity=".4" />;
              }))}
              <line x1={xOf(examplePeople.find((person) => person.id === "owner")!) + cardWidth / 2} x2={xOf(examplePeople.find((person) => person.id === "partner")!) - cardWidth / 2} y1={yOf(examplePeople.find((person) => person.id === "owner")!) + cardHeight / 2} y2={yOf(examplePeople.find((person) => person.id === "partner")!) + cardHeight / 2} stroke="var(--nsg-accent)" strokeOpacity=".4" />
            </svg>
            {visible.map((person) => (
              <article key={person.id} style={{ position: "absolute", left: xOf(person) - cardWidth / 2, top: yOf(person), width: cardWidth, height: cardHeight, backgroundColor: person.generation === 0 ? undefined : `color-mix(in srgb, var(--nsg-background), var(--nsg-footer-text) ${generationShade(person.generation)}%)` }} className="min-w-0 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-[color:var(--nsg-background)] text-center">
                <button type="button" onClick={() => setSelected(person)} aria-label={`View fictional details for ${person.name}`} className="h-full w-full rounded-2xl p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">
                  <span className={`${person.side === "center" && person.generation === 0 ? "h-10 w-10 text-sm" : "h-6 w-6 text-xs"} inline-flex items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/30 text-[color:var(--nsg-accent-light)]`}>
                    {person.name.split(" ").map((part) => part[0]).join("")}
                  </span>
                  <span className="mt-1 block break-words font-serif text-base text-white">{person.name}</span>
                  <span className="mt-1 block text-sm text-slate-400">{person.label}</span>
                </button>
              </article>
            ))}
          </div>
        </div>
      </div>
      {selected && (
        <div role="status" className="mt-4 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5">
          <div className="flex items-start justify-between gap-4">
            <div><h3 className="font-serif text-xl text-white">{selected.name}</h3><p className="mt-1 text-sm text-slate-400">{selected.label} · Fictional example</p></div>
            <button type="button" className={controlClass} onClick={() => setSelected(null)} aria-label="Close fictional details">Close</button>
          </div>
          <p className="mt-3 text-sm text-slate-400">{selected.parents?.length ? `Recorded example parent${selected.parents.length === 1 ? "" : "s"}: ${selected.parents.map((id) => examplePeople.find((person) => person.id === id)?.name).join(", ")}.` : "No parent relationships are specified for this example person."}</p>
        </div>
      )}
    </section>
  );
}
