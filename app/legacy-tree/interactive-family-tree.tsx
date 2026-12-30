"use client";

import Image from "next/image";
import { useActionState, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  addTreeRelationship,
  removeTreeRelationship,
  removeTreeMemberFromTree,
  removeFamilyPlaceholderFromTree,
  deleteTreePlaceholder,
  deleteTreeHonoredLife,
  updateLegacyTreeConnection,
  type TreeRelationshipState,
} from "@/app/actions/tree-relationships";
import type { FamilyRelationship } from "@/lib/family-relationship-graph";
import { ownerRelationshipLabel } from "@/lib/legacy-tree-label";
import { layoutFamilyTree, treeCardHeight as cardHeight, treeCardWidth as cardWidth, treeParentPath, treeRowHeight } from "@/lib/legacy-tree-layout";
import { hiddenBranchCount, treeFamilySides, treeNavigation, type GenerationView } from "@/lib/legacy-tree-navigation";
import { positionRelationship } from "@/lib/tree-positioning";
import { legacyTreeText } from "@/lib/locales/legacy-tree";
import type { Language } from "@/lib/language";

export type TreeDisplayPerson = {
  id: string;
  name: string;
  photo: string | null;
  profileHref: string | null;
  badge: "placeholder" | "honored" | null;
  legacyRelationship: string;
  legacyReference: string | null;
  legacyReferenceUnavailable?: boolean;
  anonymized?: boolean;
  represented?: boolean;
  canPermanentlyDeletePlaceholder?: boolean;
  canPermanentlyDeleteHonoredLife?: boolean;
  detail: ReactNode;
};

export type TreeDisplayRelationship = FamilyRelationship & { id: string | null };

const translations = {
  en: {
    controls: "Tree controls", zoomOut: "Zoom out", zoomIn: "Zoom in", generation: "Generation View",
    mine: "My Generation", "one-back": "One Generation Back", "one-each": "One Back, One Forward",
    "two-each": "Two Back, Two Forward", all: "Entire Family", return: "Return to My Tree",
    focus: "Focus Tree Here", close: "Close", tree: "Family tree, scroll to explore",
    help: "Scroll or swipe in any direction. Use the arrow keys when the tree is focused.",
    review: "Relationships to review", reviewHelp: "These people remain visible while their placement needs review.",
    placeholder: "Placeholder", honored: "Honored Life™", owner: "Tree owner", partner: "Partner",
    sibling: "Sibling", parent: "Parent", grandparent: "Grandparent", child: "Child", grandchild: "Grandchild",
    inlaw: "Parent-in-law", aunt: "Aunt or uncle", greataunt: "Great-aunt or great-uncle",
    niece: "Niece or nephew", greatniece: "Great-niece or great-nephew", family: "Family member",
    ancestor: "Ancestor", descendant: "Descendant", cousin: "Cousin", generations: "generations",
    degree: "degree", removed: "generations removed", collapse: "Collapse branch", expand: "Expand branch",
    more: "more relatives in this branch", connect: "Add another connection",
    relatedTo: "Who is this person related to?", relation: "How are they related?", select: "Select a family member",
    save: "Add connection", remove: "Remove connection", saving: "Saving…", connections: "Recorded connections",
    parentOf: "Parent of", childOf: "Child of", partnerOf: "Partner of", siblingOf: "Sibling of",
    hideMine: "Hide My Family", showMine: "Show My Family", hidePartner: "Hide Partner's Family", showPartner: "Show Partner's Family",
    edit: "Edit recorded relationship", update: "Save relationship", choose: "Choose a relationship",
    profile: "View profile", delete: "Delete", removeMember: "Remove from Legacy Tree",
    removeMemberWarning: "This removes the selected person and their recorded family-tree relationships from this Legacy Tree. It does not delete their account or separate Connected Lives connection. Their tree milestones are kept but hidden while they are not a member.",
    removalMemberTitle: "Remove this account from the Legacy Tree?",
    removalPlaceholderTitle: "Choose what to do with this placeholder",
    removalPlaceholderOnlyTitle: "Remove this placeholder from the Legacy Tree?",
    removalMemberIntro: "This action affects only this Legacy Tree, not the person's account.",
    removalPlaceholderIntro: "Choose whether to remove this person from the tree or permanently delete an item you created.",
    removalPlaceholderOnlyIntro: "You can remove this placeholder from the tree, but only its creator can permanently delete it.",
    removalRepresentedTitle: "Remove this person from the Legacy Tree?",
    removalRepresentedIntro: "This action affects only this Legacy Tree, not the person's account or Connected Lives connection.",
    removeRepresentedWarning: "This removes the person and their recorded tree connections. Their original family information, Honored Life, milestones, and linked Moments remain saved. You can restore the family record from Removed Family Placeholders.",
    removingMember: "Removing…",
    removePlaceholder: "Remove from Legacy Tree",
    removePlaceholderWarning: "This removes the Family Placeholder from this tree and clears its recorded tree connections. The placeholder, any attached Honored Life, tree milestones, and linked Moments remain saved. Find it under Removed Family Placeholders to restore it.",
    removingPlaceholder: "Removing…",
    deletePlaceholder: "Permanently delete Family Placeholder",
    deletePlaceholderWarning: "This permanently deletes the placeholder and its tree milestones. Any attached Honored Life is preserved separately, and linked Moments remain in your account but are unlinked. Only the tree owner who created the placeholder can choose this option. Placeholders used as Cannot Open Until recipients cannot be deleted.",
    deletingPlaceholder: "Deleting…",
    deleteHonoredLife: "Permanently delete Honored Life",
    deleteHonoredLifeWarning: "This permanently deletes your Honored Life. The Family Placeholder, its tree connections, and other people's content remain.",
    cancel: "Cancel",
  },
  es: {
    controls: "Controles del árbol", zoomOut: "Alejar", zoomIn: "Acercar", generation: "Vista de generaciones",
    mine: "Mi generación", "one-back": "Una generación atrás", "one-each": "Una atrás y una adelante",
    "two-each": "Dos atrás y dos adelante", all: "Toda la familia", return: "Volver a mi árbol",
    focus: "Centrar el árbol aquí", close: "Cerrar", tree: "Árbol familiar; desplázate para explorarlo",
    help: "Desliza en cualquier dirección. Usa las flechas cuando el árbol tenga el foco.",
    review: "Relaciones por revisar", reviewHelp: "Estas personas siguen visibles mientras se revisa su ubicación.",
    placeholder: "Placeholder", honored: "Honored Life™", owner: "Propietario del árbol", partner: "Pareja",
    sibling: "Hermano/a", parent: "Padre o madre", grandparent: "Abuelo/a", child: "Hijo/a", grandchild: "Nieto/a",
    inlaw: "Suegro/a", aunt: "Tío/a", greataunt: "Tío/a abuelo/a",
    niece: "Sobrino/a", greatniece: "Sobrino/a nieto/a", family: "Familiar",
    ancestor: "Antepasado/a", descendant: "Descendiente", cousin: "Primo/a", generations: "generaciones",
    degree: "grado", removed: "generaciones de diferencia", collapse: "Contraer rama", expand: "Expandir rama",
    more: "familiares más en esta rama", connect: "Añadir otra conexión",
    relatedTo: "¿Con quién está relacionada esta persona?", relation: "¿Qué parentesco tienen?", select: "Selecciona un familiar",
    save: "Añadir conexión", remove: "Eliminar conexión", saving: "Guardando…", connections: "Conexiones registradas",
    parentOf: "Padre o madre de", childOf: "Hijo/a de", partnerOf: "Pareja de", siblingOf: "Hermano/a de",
    hideMine: "Ocultar mi familia", showMine: "Mostrar mi familia", hidePartner: "Ocultar familia de mi pareja", showPartner: "Mostrar familia de mi pareja",
    edit: "Editar relación registrada", update: "Guardar relación", choose: "Elige una relación",
    profile: "Ver perfil", delete: "Eliminar", removeMember: "Quitar del Árbol Familiar",
    removeMemberWarning: "Esto quita a la persona seleccionada y sus relaciones familiares registradas de este Árbol Familiar. No elimina su cuenta ni su conexión separada de Connected Lives. Sus hitos del árbol se conservan, pero permanecen ocultos mientras no sea miembro.",
    removalMemberTitle: "¿Quitar esta cuenta del Árbol Familiar?",
    removalPlaceholderTitle: "Elige qué hacer con este marcador",
    removalPlaceholderOnlyTitle: "¿Quitar este marcador del Árbol Familiar?",
    removalMemberIntro: "Esta acción solo afecta a este Árbol Familiar, no a la cuenta de la persona.",
    removalPlaceholderIntro: "Elige si quieres quitar a esta persona del árbol o eliminar permanentemente un elemento que creaste.",
    removalPlaceholderOnlyIntro: "Puedes quitar este marcador del árbol, pero solo su creador puede eliminarlo permanentemente.",
    removalRepresentedTitle: "¿Quitar a esta persona del Árbol Familiar?",
    removalRepresentedIntro: "Esta acción solo afecta a este Árbol Familiar, no a la cuenta ni a la conexión de Connected Lives de la persona.",
    removeRepresentedWarning: "Esto quita a la persona y sus conexiones registradas del árbol. Su información familiar original, Honored Life, hitos y Momentos vinculados se conservan. Puedes restaurar el registro desde Marcadores familiares retirados.",
    removingMember: "Quitando…",
    removePlaceholder: "Quitar del Árbol Familiar",
    removePlaceholderWarning: "Esto quita el Marcador Familiar de este árbol y elimina sus conexiones registradas. El marcador, cualquier Honored Life asociado, los hitos del árbol y los Momentos vinculados se conservan. Puedes restaurarlo desde Marcadores familiares retirados.",
    removingPlaceholder: "Quitando…",
    deletePlaceholder: "Eliminar permanentemente el Marcador Familiar",
    deletePlaceholderWarning: "Esto elimina permanentemente el marcador y sus hitos del árbol. Cualquier Honored Life asociado se conserva por separado y los Momentos vinculados permanecen en tu cuenta, pero se desvinculan. Solo el propietario del árbol que creó el marcador puede elegir esta opción. No se pueden eliminar marcadores usados como destinatarios de Cannot Open Until.",
    deletingPlaceholder: "Eliminando…",
    deleteHonoredLife: "Eliminar Honored Life permanentemente",
    deleteHonoredLifeWarning: "Esto elimina permanentemente tu Honored Life. El Marcador Familiar, sus conexiones del árbol y el contenido de otras personas se conservan.",
    cancel: "Cancelar",
  },
} as const;

const actionMessages: Record<string, string> = {
  "Sign in to manage family relationships.": "Inicia sesión para administrar las relaciones familiares.",
  "Sign in to manage family-tree members.": "Inicia sesión para administrar los familiares del árbol.",
  "Choose a valid family member to remove.": "Elige un familiar válido para eliminar.",
  "This family member could not be removed from the tree. Check your tree administrator access and that they are not the tree owner.": "No se pudo quitar a este familiar del árbol. Verifica que seas propietario o administrador y que no sea el propietario del árbol.",
  "Family member removed from this Legacy Tree. Their account and Connected Lives connection remain.": "El familiar se quitó de este Árbol Familiar. Su cuenta y conexión de Connected Lives permanecen.",
  "Choose a valid family placeholder to remove.": "Elige un marcador familiar válido para quitar.",
  "This family placeholder could not be removed from the tree. Only the tree owner can remove it.": "No se pudo quitar este marcador familiar del árbol. Solo el propietario del árbol puede hacerlo.",
  "Family Placeholder removed from this Legacy Tree. Its Honored Life, milestones, and linked Moments remain saved.": "El Marcador Familiar se quitó de este Árbol Familiar. Su Honored Life, hitos y Momentos vinculados se conservan.",
  "Person removed from this Legacy Tree. Their family information, Honored Life, milestones, and linked Moments remain saved.": "La persona se quitó de este Árbol Familiar. Su información familiar, Honored Life, hitos y Momentos vinculados se conservan.",
  "Choose a valid family placeholder to delete.": "Elige un marcador familiar válido para eliminar.",
  "This placeholder cannot be deleted. Only the tree owner who created it can delete it, and it cannot be a Cannot Open Until recipient.": "No se puede eliminar este marcador. Solo el propietario del árbol que lo creó puede eliminarlo y no puede ser destinatario de Cannot Open Until.",
  "Family Placeholder deleted. Any attached Honored Life is preserved separately, and linked Moments remain in your account but are unlinked.": "El Marcador Familiar se eliminó. Cualquier Honored Life asociado se conserva por separado y los Momentos vinculados permanecen en tu cuenta, pero se desvinculan.",
  "Choose a valid Honored Life to delete.": "Elige un Honored Life válido para eliminar.",
  "This Honored Life is unavailable or you are not the tree owner who created it.": "Este Honored Life no está disponible o no eres el propietario del árbol que lo creó.",
  "This Honored Life cannot be deleted because dependent content cannot be safely preserved.": "No se puede eliminar este Honored Life porque no se puede conservar de forma segura su contenido dependiente.",
  "Honored Life deleted. The Family Placeholder and linked content remain saved.": "Se eliminó el Honored Life. El Marcador Familiar y el contenido vinculado se conservan.",
  "Choose two family members and a relationship.": "Elige dos familiares y una relación.",
  "Only a tree owner or admin can manage these relationships.": "Solo el propietario o administrador puede administrar estas relaciones.",
  "This relationship already exists.": "Esta relación ya existe.",
  "Choose people who belong to this tree.": "Elige personas que pertenezcan a este árbol.",
  "This relationship is invalid or would create circular ancestry.": "Esta relación no es válida o crearía una ascendencia circular.",
  "Family relationship added.": "Relación familiar añadida.",
  "Choose a relationship to remove.": "Elige una relación para eliminar.",
  "This relationship is unavailable or you do not have permission to remove it.": "Esta relación no está disponible o no tienes permiso para eliminarla.",
  "Family relationship removed.": "Relación familiar eliminada.",
  "Family relationship updated.": "Relación familiar actualizada.",
  "Add a connection to the tree owner instead.": "Añade una conexión con el propietario del árbol.",
};

const control = "min-h-11 rounded-full border border-[color:var(--nsg-accent)]/60 px-4 py-2 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)] disabled:opacity-50";
const field = "min-h-11 max-w-full rounded-xl border border-[color:var(--nsg-border)]/20 bg-slate-950 px-3 text-sm text-white";
const legacyRelationships = ["Parent", "Mother", "Father", "Sibling", "Brother", "Sister", "Child", "Son", "Daughter", "Spouse", "Partner", "Grandmother", "Grandfather", "Grandchild", "Aunt", "Uncle", "Cousin"];

// IDs need locale-independent ordering for stable relationship keys and connector lanes.
const compareIds = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export default function InteractiveFamilyTree({
  treeId, owner, anchor = owner, people, relationships, canEdit, isTreeOwner, language,
}: {
  treeId: string;
  owner: string;
  anchor?: string;
  people: TreeDisplayPerson[];
  relationships: TreeDisplayRelationship[];
  canEdit: boolean;
  isTreeOwner: boolean;
  language: Language;
}) {
  const t = translations[language];
  const [focus, setFocus] = useState(owner);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<GenerationView>("all");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(0.8);
  const [showMine, setShowMine] = useState(true);
  const [showPartner, setShowPartner] = useState(true);
  const [actionScope, setActionScope] = useState<{ person: string; kind: "add" | "remove" | "remove-member" | "remove-placeholder" | "delete-placeholder" | "delete-honored" | "update" } | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [addState, addAction, adding] = useActionState<TreeRelationshipState, FormData>(addTreeRelationship, {});
  const [removeState, removeAction, removing] = useActionState<TreeRelationshipState, FormData>(removeTreeRelationship, {});
  const [memberRemovalState, memberRemovalAction, removingMember] = useActionState<TreeRelationshipState, FormData>(removeTreeMemberFromTree, {});
  const [placeholderRemovalState, placeholderRemovalAction, removingPlaceholder] = useActionState<TreeRelationshipState, FormData>(removeFamilyPlaceholderFromTree, {});
  const [placeholderDeletionState, placeholderDeletionAction, deletingPlaceholder] = useActionState<TreeRelationshipState, FormData>(deleteTreePlaceholder, {});
  const [honoredDeletionState, honoredDeletionAction, deletingHonored] = useActionState<TreeRelationshipState, FormData>(deleteTreeHonoredLife, {});
  const [updateState, updateAction, updating] = useActionState<TreeRelationshipState, FormData>(updateLegacyTreeConnection, {});
  const viewport = useRef<HTMLDivElement>(null);
  const personButtons = useRef(new Map<string, HTMLButtonElement>());
  const removalDialog = useRef<HTMLDialogElement>(null);
  const removalButton = useRef<HTMLButtonElement>(null);
  const removalDialogId = useId();
  const removalTitleId = useId();
  const removalMessageId = useId();
  const byId = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
  const ids = useMemo(() => new Set(byId.keys()), [byId]);
  const edges = useMemo(() => {
    const unique = new Map<string, TreeDisplayRelationship>();
    for (const edge of relationships) {
      if (!ids.has(edge.from) || !ids.has(edge.to)) continue;
      const endpoints = edge.kind === "parent" ? [edge.from, edge.to] : [edge.from, edge.to].sort(compareIds);
      const key = JSON.stringify([edge.kind, ...endpoints]);
      if (!unique.has(key) || edge.id) unique.set(key, edge);
    }
    return [...unique.values()];
  }, [relationships, ids]);
  const legacyLinks = useMemo(() => people.flatMap((person) => {
    const position = positionRelationship(person.legacyRelationship);
    if (person.legacyReferenceUnavailable) return [];
    const reference = person.legacyReference ?? anchor;
    if (!position || Math.abs(position.generation) < 2 || person.id === reference) return [];
    return [{ person: person.id, reference, generation: position.generation }];
  }), [people, anchor]);
  const navigation = useMemo(() => treeNavigation(ids, edges, focus, view, collapsed, legacyLinks), [ids, edges, focus, view, collapsed, legacyLinks]);
  const sides = useMemo(() => treeFamilySides(owner, edges, legacyLinks), [owner, edges, legacyLinks]);
  const showPerson = (id: string) => id === focus ||
    !((!showMine && sides.owner.has(id) && (!sides.partner.has(id) || !showPartner)) ||
      (!showPartner && sides.partner.has(id) && (!sides.owner.has(id) || !showMine)));
  const labels = useMemo(() => {
    const names = new Map(people.map((person) => [person.id, person.name]));
    return new Map(people.map((person) => [person.id, ownerRelationshipLabel(person, owner, edges, language, names)]));
  }, [people, owner, edges, language]);
  const { positions, width, height } = layoutFamilyTree(
    people.filter((person) => showPerson(person.id) && navigation.visible.has(person.id))
      .map((person) => ({ id: person.id, name: person.name, generation: navigation.generations.get(person.id) ?? 0 })),
    edges,
    focus,
    legacyLinks,
    focus === owner ? sides : treeFamilySides(focus, edges, legacyLinks),
  );
  const focusX = positions.get(focus)?.x ?? 0;
  const focusY = positions.get(focus)?.y ?? 0;
  const detourParents = [...new Set(edges.flatMap((edge) => {
    const parent = positions.get(edge.from);
    const child = positions.get(edge.to);
    return edge.kind === "parent" && parent && child && child.y - parent.y > treeRowHeight ? [edge.from] : [];
  }))].sort(compareIds);
  const canvasWidth = width + (detourParents.length ? 24 + detourParents.length * 8 : 0);
  const leftInset = Math.max(0, viewportWidth / 2 - (focusX + cardWidth / 2) * zoom);
  const rightInset = Math.max(0, viewportWidth / 2 - (canvasWidth - focusX - cardWidth / 2) * zoom);
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const update = () => setViewportWidth(element.clientWidth);
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!viewport.current) return;
    viewport.current.scrollLeft = Math.max(0, leftInset + (focusX + cardWidth / 2) * zoom - viewport.current.clientWidth / 2);
    viewport.current.scrollTop = Math.max(0, (focusY + cardHeight / 2) * zoom - viewport.current.clientHeight / 2);
  }, [focus, focusX, focusY, zoom, leftInset]);
  const selectedPerson = selected ? byId.get(selected) : undefined;
  const selectedIsIndependentMember = Boolean(selectedPerson?.id.startsWith("member:") && selectedPerson.id !== owner);
  const selectedIsPlaceholder = Boolean(selectedPerson?.id.startsWith("placeholder:") && !selectedPerson.anonymized);
  const canRemoveSelectedMember = canEdit && selectedIsIndependentMember;
  const canManageSelectedPlaceholder = isTreeOwner && selectedIsPlaceholder;
  const canOpenRemovalDialog = canRemoveSelectedMember || canManageSelectedPlaceholder;
  const removalPending = removingMember || removingPlaceholder || deletingPlaceholder || deletingHonored;
  const isRemovalAction = actionScope?.person === selected &&
    (actionScope.kind === "remove-member" || actionScope.kind === "remove-placeholder" || actionScope.kind === "delete-placeholder" || actionScope.kind === "delete-honored");
  const branchCount = selected ? hiddenBranchCount(ids, edges, focus, selected, legacyLinks) : 0;
  const selectedEdges = selected ? edges.filter((edge) => edge.from === selected || edge.to === selected) : [];
  const currentState = actionScope?.person === selected
    ? actionScope.kind === "add" ? addState : actionScope.kind === "remove" ? removeState : actionScope.kind === "remove-member" ? memberRemovalState : actionScope.kind === "remove-placeholder" ? placeholderRemovalState : actionScope.kind === "delete-placeholder" ? placeholderDeletionState : actionScope.kind === "delete-honored" ? honoredDeletionState : updateState
    : {};
  const actionMessage = (message?: string) => message && (language === "es" ? actionMessages[message] ?? message : message);
  const nameFor = (id: string) => byId.get(id)?.name ?? t.family;
  const optionLabel = (person: TreeDisplayPerson) => {
    const sameName = people.filter((item) => item.name === person.name);
    const distinction = sameName.length > 1 ? ` · ${t.family} ${sameName.findIndex((item) => item.id === person.id) + 1}` : "";
    return `${person.name} — ${labels.get(person.id)}${distinction}`;
  };

  function changeFocus(id: string) {
    setFocus(id);
    setCollapsed(new Set());
    setSelected(null);
    if (viewport.current) {
      viewport.current.scrollLeft = 0;
      viewport.current.scrollTop = 0;
      viewport.current.focus({ preventScroll: true });
    }
  }

  return (
    <div>
      <div aria-label={t.controls} className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" className={control} aria-label={t.zoomOut} disabled={zoom <= 0.4} onClick={() => setZoom((value) => Math.max(0.4, +(value - 0.1).toFixed(1)))}>−</button>
        <span aria-live="polite" className="min-w-12 text-center text-sm text-slate-300">{Math.round(zoom * 100)}%</span>
        <button type="button" className={control} aria-label={t.zoomIn} disabled={zoom >= 1.2} onClick={() => setZoom((value) => Math.min(1.2, +(value + 0.1).toFixed(1)))}>+</button>
        <button type="button" className={control} aria-expanded={showMine} onClick={() => setShowMine((value) => !value)}>{showMine ? t.hideMine : t.showMine}</button>
        <button type="button" className={control} aria-expanded={showPartner} onClick={() => setShowPartner((value) => !value)}>{showPartner ? t.hidePartner : t.showPartner}</button>
        <label className={`flex items-center gap-2 text-sm text-slate-300 ${people.length >= 75 ? "rounded-xl border border-[color:var(--nsg-accent)]/40 p-2" : ""}`}>
          {t.generation}
          <select className={field} value={view} onChange={(event) => setView(event.target.value as GenerationView)}>
            {(["mine", "one-back", "one-each", "two-each", "all"] as const).map((value) => <option key={value} value={value}>{t[value]}</option>)}
          </select>
        </label>
        {focus !== owner && <button type="button" className={control} onClick={() => changeFocus(owner)}>{t.return}</button>}
      </div>
      <p className="mt-3 text-center text-sm text-slate-400">{t.help}</p>
      <div ref={viewport} tabIndex={0} role="region" aria-label={t.tree} className="mt-4 max-h-[70vh] overflow-auto rounded-3xl border border-[color:var(--nsg-accent)]/25 bg-slate-950/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">
        <div style={{ width: canvasWidth * zoom + leftInset + rightInset, height: height * zoom, position: "relative" }}>
          <div style={{ width: canvasWidth, height, left: leftInset, transform: `scale(${zoom})`, transformOrigin: "top left", position: "absolute" }}>
            <svg aria-hidden="true" width={canvasWidth} height={height} className="pointer-events-none absolute inset-0">
              {edges.filter((edge) => edge.kind === "parent").map((edge) => {
                const parent = positions.get(edge.from);
                const child = positions.get(edge.to);
                if (!parent || !child || child.y <= parent.y) return null;
                const detour = child.y - parent.y > treeRowHeight ? width + 12 + detourParents.indexOf(edge.from) * 8 : undefined;
                return <path key={`${edge.from}-${edge.to}`} d={treeParentPath(parent, child, detour)} fill="none" stroke="var(--nsg-accent)" strokeOpacity=".4" />;
              })}
              {edges.filter((edge) => edge.kind === "partner").map((edge) => {
                const first = positions.get(edge.from);
                const second = positions.get(edge.to);
                if (!first || !second || first.y !== second.y || Math.abs(first.x - second.x) > cardWidth + 20) return null;
                const left = first.x < second.x ? first : second;
                const right = left === first ? second : first;
                return <line key={`partner-${edge.from}-${edge.to}`} x1={left.x + cardWidth} x2={right.x} y1={left.y + cardHeight / 2} y2={right.y + cardHeight / 2} stroke="var(--nsg-accent)" strokeOpacity=".4" />;
              })}
            </svg>
            {people.filter((person) => positions.has(person.id)).map((person) => {
              const position = positions.get(person.id)!;
              const generation = navigation.generations.get(person.id) ?? 0;
              const prominent = generation === -1 || person.id === focus || edges.some((edge) => edge.kind === "partner" && ((edge.from === focus && edge.to === person.id) || (edge.to === focus && edge.from === person.id)));
              const placeholder = person.badge === "placeholder" && !person.anonymized;
              return (
                <article key={person.id} style={{ position: "absolute", left: position.x, top: position.y, width: cardWidth, height: cardHeight, backgroundColor: generation === 0 ? undefined : `color-mix(in srgb, var(--nsg-background), var(--nsg-footer-text) ${Math.min(10, Math.abs(generation) * 2)}%)` }} className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-[color:var(--nsg-background)] text-center">
                  <button type="button" ref={(element) => { if (element) personButtons.current.set(person.id, element); else personButtons.current.delete(person.id); }} aria-label={`${optionLabel(person)}${person.badge === "honored" ? ` — ${t.honored}` : placeholder ? ` — ${t.placeholder}` : ""}`} aria-pressed={selected === person.id} onClick={() => setSelected(person.id)} className="flex h-full w-full flex-col items-center justify-center rounded-2xl p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">
                    {person.photo ? <Image src={person.photo} alt="" width={48} height={48} unoptimized className={`${prominent ? "h-10 w-10" : "h-7 w-7"} rounded-full object-cover`} /> : <span className={`${prominent ? "h-10 w-10" : "h-7 w-7"} inline-flex items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/30 text-xs text-[color:var(--nsg-accent-light)]`}>{person.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</span>}
                    {placeholder && <span className="mt-1 text-[10px] text-[color:var(--nsg-accent-light)]">{t.placeholder}</span>}
                    <span className="mt-1 line-clamp-2 max-w-full break-words font-serif text-base leading-tight text-white">{person.name}</span>
                    <span className="mt-1 line-clamp-2 text-xs text-slate-400">{labels.get(person.id)}</span>
                    {person.badge === "honored" && <span className="mt-1 text-[10px] text-[color:var(--nsg-accent-light)]">{t.honored}</span>}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </div>
      {people.some((person) => navigation.unpositioned.has(person.id) && showPerson(person.id)) && <div className="mt-5">
        <h3 className="text-sm font-semibold text-slate-300">{t.review}</h3>
        <p className="mt-1 text-sm text-slate-400">{t.reviewHelp}</p>
        <div className="mt-2 flex flex-wrap gap-2">{people.filter((person) => navigation.unpositioned.has(person.id) && showPerson(person.id)).map((person) => <button key={person.id} type="button" ref={(element) => { if (element) personButtons.current.set(person.id, element); else personButtons.current.delete(person.id); }} aria-pressed={selected === person.id} className={control} onClick={() => setSelected(person.id)}>{person.badge === "placeholder" && !person.anonymized && <span className="block text-[10px] text-[color:var(--nsg-accent-light)]">{t.placeholder}</span>}{optionLabel(person)}{person.badge === "honored" && ` — ${t.honored}`}</button>)}</div>
      </div>}
      {selectedPerson && <section aria-label={selectedPerson.name} className="mt-4 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h3 className="font-serif text-xl text-white">{selectedPerson.name}</h3><p className="text-sm text-slate-400">{labels.get(selectedPerson.id)}</p></div>
          <button type="button" className={control} onClick={() => { personButtons.current.get(selectedPerson.id)?.focus({ preventScroll: true }); setSelected(null); }}>{t.close}</button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {selected !== focus && <button type="button" className={control} onClick={() => changeFocus(selectedPerson.id)}>{t.focus}</button>}
          {selectedPerson.profileHref && <a className={control} href={selectedPerson.profileHref}>{t.profile}</a>}
          {canOpenRemovalDialog && <button
            ref={removalButton}
            type="button"
            aria-haspopup="dialog"
            aria-controls={removalDialogId}
            onClick={() => {
              setActionScope(null);
              removalDialog.current?.showModal();
            }}
            className={`${control} border-rose-300/50 text-rose-200 hover:bg-rose-300/10`}
          >
            {t.delete}
          </button>}
          {branchCount > 0 && <button type="button" className={control} aria-expanded={!collapsed.has(selectedPerson.id)} onClick={() => setCollapsed((previous) => {
            const next = new Set(previous);
            if (next.has(selectedPerson.id)) next.delete(selectedPerson.id); else next.add(selectedPerson.id);
            return next;
          })}>{collapsed.has(selectedPerson.id) ? t.expand : t.collapse} · {branchCount} {t.more}</button>}
        </div>
        <ul className="mt-3">{selectedPerson.detail}</ul>
        {selectedEdges.length > 0 && <div className="mt-4"><h4 className="text-sm font-semibold text-slate-300">{t.connections}</h4>
          <ul className="mt-2 space-y-2">{selectedEdges.map((edge) => {
            const isFrom = edge.from === selected;
            const relation = edge.kind === "parent" ? (isFrom ? t.parentOf : t.childOf) : edge.kind === "partner" ? t.partnerOf : t.siblingOf;
            return <li key={`${edge.from}-${edge.kind}-${edge.to}`} className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
              <span>{relation} {nameFor(isFrom ? edge.to : edge.from)}</span>
              {canEdit && edge.id && <form action={removeAction} onSubmit={() => setActionScope({ person: selectedPerson.id, kind: "remove" })}><input type="hidden" name="treeId" value={treeId} /><input type="hidden" name="relationshipId" value={edge.id} /><button type="submit" className={control} disabled={removing}>{t.remove}</button></form>}
            </li>;
          })}</ul>
        </div>}
        {canEdit && <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold text-[color:var(--nsg-accent-light)]">
            {!selectedPerson.anonymized && !(selectedPerson.id === owner && owner === anchor) ? t.edit : t.connect}
          </summary>
          {!selectedPerson.anonymized && !(selectedPerson.id === owner && owner === anchor) && <form action={updateAction} onSubmit={() => setActionScope({ person: selectedPerson.id, kind: "update" })} className="mt-3 flex flex-wrap items-end gap-3">
            <input type="hidden" name="treeId" value={treeId} /><input type="hidden" name="person" value={selectedPerson.id} />
            <label className="flex min-w-0 max-w-full flex-col gap-1 text-sm text-slate-300">{t.relatedTo}
              <select name="relatedTo" required defaultValue={selectedPerson.legacyReferenceUnavailable ? "" : selectedPerson.legacyReference ?? anchor} className={field}>
                <option value="" disabled>{t.select}</option>{people.filter((person) => person.id !== selectedPerson.id).map((person) => <option key={person.id} value={person.id}>{optionLabel(person)}</option>)}
              </select>
            </label>
            <label className="flex min-w-0 max-w-full flex-col gap-1 text-sm text-slate-300">{t.relation}
              <select name="relationship" required defaultValue={selectedPerson.legacyRelationship} className={field}>
                <option value="" disabled>{t.choose}</option>
                {selectedPerson.legacyRelationship && !legacyRelationships.includes(selectedPerson.legacyRelationship) && <option value={selectedPerson.legacyRelationship}>{legacyTreeText(language, selectedPerson.legacyRelationship)}</option>}
                {legacyRelationships.map((relation) => <option key={relation} value={relation}>{legacyTreeText(language, relation)}</option>)}
              </select>
            </label>
            <button type="submit" className={control} disabled={updating}>{updating ? t.saving : t.update}</button>
          </form>}
          <form action={addAction} onSubmit={() => setActionScope({ person: selectedPerson.id, kind: "add" })} className="mt-4 flex flex-wrap items-end gap-3">
            <input type="hidden" name="treeId" value={treeId} /><input type="hidden" name="person" value={selectedPerson.id} />
            <label className="flex min-w-0 max-w-full flex-col gap-1 text-sm text-slate-300">{t.relatedTo}<select name="relatedTo" required defaultValue="" className={field}>
              <option value="" disabled>{t.select}</option>{people.filter((person) => person.id !== selectedPerson.id).map((person) => <option key={person.id} value={person.id}>{optionLabel(person)}</option>)}
            </select></label>
            <label className="flex min-w-0 max-w-full flex-col gap-1 text-sm text-slate-300">{t.relation}<select name="relation" className={field}><option value="parent">{t.parentOf}</option><option value="child">{t.childOf}</option><option value="partner">{t.partnerOf}</option><option value="sibling">{t.siblingOf}</option></select></label>
            <button type="submit" className={control} disabled={adding}>{adding ? t.saving : t.save}</button>
          </form>
        </details>}
        {canOpenRemovalDialog && <dialog
          ref={removalDialog}
          id={removalDialogId}
          aria-labelledby={removalTitleId}
          aria-describedby={removalMessageId}
          onCancel={(event) => { if (removalPending) event.preventDefault(); }}
          onClose={() => removalButton.current?.focus()}
          className="fixed inset-0 m-auto max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-rose-300/30 bg-[color:var(--nsg-background)] p-6 text-slate-100 shadow-2xl backdrop:bg-slate-950/80"
        >
          <h2 id={removalTitleId} className="font-serif text-2xl text-white">
            {selectedPerson.represented ? t.removalRepresentedTitle : selectedIsPlaceholder
              ? selectedPerson.canPermanentlyDeletePlaceholder || selectedPerson.canPermanentlyDeleteHonoredLife ? t.removalPlaceholderTitle : t.removalPlaceholderOnlyTitle
              : t.removalMemberTitle}
          </h2>
          <p id={removalMessageId} className="mt-3 text-sm leading-6 text-slate-300">
            {selectedPerson.represented ? t.removalRepresentedIntro : selectedIsPlaceholder
              ? selectedPerson.canPermanentlyDeletePlaceholder || selectedPerson.canPermanentlyDeleteHonoredLife ? t.removalPlaceholderIntro : t.removalPlaceholderOnlyIntro
              : t.removalMemberIntro}
          </p>
          {canRemoveSelectedMember && <form action={memberRemovalAction} onSubmit={() => setActionScope({ person: selectedPerson.id, kind: "remove-member" })} className="mt-5 rounded-xl border border-rose-300/20 p-4">
            <p className="text-sm leading-6 text-rose-100/80">{t.removeMemberWarning}</p>
            <input type="hidden" name="treeId" value={treeId} /><input type="hidden" name="person" value={selectedPerson.id} />
            <button type="submit" className="mt-3 min-h-11 rounded-full bg-rose-800 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50" disabled={removalPending}>
              {removingMember ? t.removingMember : t.removeMember}
            </button>
          </form>}
          {canManageSelectedPlaceholder && <div className="mt-5 space-y-4">
            <form action={placeholderRemovalAction} onSubmit={() => setActionScope({ person: selectedPerson.id, kind: "remove-placeholder" })} className="rounded-xl border border-rose-300/20 p-4">
              <p className="text-sm leading-6 text-rose-100/80">{selectedPerson.represented ? t.removeRepresentedWarning : t.removePlaceholderWarning}</p>
              <input type="hidden" name="treeId" value={treeId} /><input type="hidden" name="person" value={selectedPerson.id} />
              <button type="submit" className="mt-3 min-h-11 rounded-full bg-rose-800 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50" disabled={removalPending}>
                {removingPlaceholder ? t.removingPlaceholder : t.removeMember}
              </button>
            </form>
            {selectedPerson.canPermanentlyDeletePlaceholder && <form action={placeholderDeletionAction} onSubmit={() => setActionScope({ person: selectedPerson.id, kind: "delete-placeholder" })} className="rounded-xl border border-red-500/30 p-4">
              <p className="text-sm leading-6 text-rose-100/80">{t.deletePlaceholderWarning}</p>
              <input type="hidden" name="treeId" value={treeId} /><input type="hidden" name="person" value={selectedPerson.id} />
              <button type="submit" className="mt-3 min-h-11 rounded-full bg-red-800 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50" disabled={removalPending}>
                {deletingPlaceholder ? t.deletingPlaceholder : t.deletePlaceholder}
              </button>
            </form>}
            {selectedPerson.canPermanentlyDeleteHonoredLife && <form action={honoredDeletionAction} onSubmit={() => setActionScope({ person: selectedPerson.id, kind: "delete-honored" })} className="rounded-xl border border-red-500/30 p-4">
              <p className="text-sm leading-6 text-rose-100/80">{t.deleteHonoredLifeWarning}</p>
              <input type="hidden" name="treeId" value={treeId} /><input type="hidden" name="person" value={selectedPerson.id} />
              <button type="submit" className="mt-3 min-h-11 rounded-full bg-red-800 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50" disabled={removalPending}>
                {deletingHonored ? t.deletingPlaceholder : t.deleteHonoredLife}
              </button>
            </form>}
          </div>}
          {isRemovalAction && currentState.error && <p role="alert" className="mt-4 text-sm text-rose-300">{actionMessage(currentState.error)}</p>}
          {isRemovalAction && currentState.success && <p role="status" className="mt-4 text-sm text-[color:var(--nsg-accent-light)]">{actionMessage(currentState.success)}</p>}
          <div className="mt-6 flex justify-end">
            <button type="button" className="min-h-11 rounded-full border border-[color:var(--nsg-border)]/15 px-5 text-sm font-semibold text-slate-300 disabled:opacity-50" disabled={removalPending} onClick={() => removalDialog.current?.close()}>
              {t.cancel}
            </button>
          </div>
        </dialog>}
        {!isRemovalAction && currentState.error && <p role="alert" className="mt-2 text-sm text-rose-300">{actionMessage(currentState.error)}</p>}
        {!isRemovalAction && currentState.success && <p role="status" className="mt-2 text-sm text-[color:var(--nsg-accent-light)]">{actionMessage(currentState.success)}</p>}
      </section>}
    </div>
  );
}
