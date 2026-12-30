import Link from "next/link";
import Image from "next/image";
import { createLegacyTree } from "@/app/actions/family-tree";
import { getCurrentUser } from "@/lib/auth";
import { getGuestLanguage } from "@/lib/request-language";
import type { Language } from "@/lib/language";
import { legacyTreeTemplate, legacyTreeText } from "@/lib/locales/legacy-tree";
import { getSql } from "@/lib/db";
import { anonymizedTreeRelationship, orderTreePeople, positionRelationship, treePositioningAnchor, treePositioningReference } from "@/lib/tree-positioning";
import { ownerRelationshipLabel } from "@/lib/legacy-tree-label";
import FamilyMemberForm from "./family-member-form";
import FamilyDateLink from "./family-date-link";
import PrintTreeButton from "./print-tree-button";
import TreeMilestonesPanel from "./tree-milestones-panel";
import InteractiveFamilyTree, { type TreeDisplayPerson, type TreeDisplayRelationship } from "./interactive-family-tree";
import TreeTransfer from "./tree-transfer";
import RestorePlaceholder from "./restore-placeholder";

type FamilyTree = { id: string; name: string; ownerId: string; ownerName: string; anchorUserId: string | null; anchorPlaceholderId: string | null };
type TreeTransferOffer = { id: string; treeId: string; ownerId: string; ownerName: string; recipientId: string; recipientName: string };
type FamilyLine = { linePartnerType: string | null; linePartnerId: string | null; lineReferenceUnavailable?: boolean };
type TreeMember = FamilyLine & {
  id: string;
  treeId: string;
  displayName: string;
  relationship: string;
  role: string;
  allowAdmin: boolean;
  profilePhoto: string | null;
  profileAvailable: boolean;
};
type FutureMomentMaker = FamilyLine & {
  id: string;
  treeId: string;
  name: string;
  relationship: string;
  status: string;
};
type FamilyPlaceholder = FamilyLine & {
  id: string;
  treeId: string;
  canDeleteAsCreator: boolean;
  canDeleteHonoredLife: boolean;
  name: string;
  relationship: string;
  birthYear: number | null;
  deathYear: number | null;
  notes: string | null;
  isHonored: boolean;
  honoredId: string | null;
  birthDate: string | null;
  passingDate: string | null;
  shortStory: string | null;
  profilePhoto: string | null;
  anonymizedTreeMember: boolean;
  represented: boolean;
  preservedAssociation: boolean;
  representedProfileId: string | null;
  representedProfilePhoto: string | null;
};
type LinkedMoment = {
  id: string;
  familyPlaceholderId: string;
  title: string;
  story: string | null;
  writtenMessage: string | null;
  restricted: boolean;
};
type RemovedPlaceholder = { id: string; treeId: string; name: string; relationship: string; notes: string | null; honoredId: string | null };
type TreeRelationshipRow = {
  treeId: string;
  id: string | null;
  fromKind: string;
  fromId: string;
  toKind: string;
  toId: string;
  kind: "parent" | "partner" | "sibling";
};

const cardClassName =
  "min-w-0 break-words rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-6";
const buttonClassName =
  "inline-flex min-h-12 min-w-0 max-w-full items-center justify-center break-words rounded-full border border-[color:var(--nsg-accent)]/60 px-6 py-3 text-center text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:border-[color:var(--nsg-accent)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]";

function readableDate(value: string, language: Language) {
  if (language !== "es") return value;
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(`${value}T00:00:00Z`));
}

function EmptyLegacyTree({ signedIn, language }: { signedIn: boolean; language: Language }) {
  const text = (value: string) => legacyTreeText(language, value);
  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-8">
      <section className={`${cardClassName} mx-auto max-w-3xl border-[color:var(--nsg-accent)]/25 text-center`}>
        <h2 className="font-serif text-2xl text-white sm:text-3xl">
          {text("Your Legacy Tree is waiting to be built.")}
        </h2>
        <p className="mt-4 leading-7 text-slate-400">
          {text("Connect family members, add Future Moment Makers™, and preserve family history.")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {signedIn ? (
            <form action={createLegacyTree}>
              <button type="submit" className={buttonClassName}>{text("Create My Legacy Tree")}</button>
            </form>
          ) : (
            <Link href="/signup" className={buttonClassName}>{text("Create My Legacy Tree")}</Link>
          )}
          <Link href={signedIn ? "/connected-lives" : "/login"} className={buttonClassName}>
            {text("Connect Family")}
          </Link>
        </div>
      </section>
      <section aria-labelledby="tree-showcase-heading" className="mt-16">
        <h2 id="tree-showcase-heading" className="text-center font-serif text-3xl text-white sm:text-4xl">
          {text("See What's Possible")}
        </h2>
        <p className="mt-3 text-center text-sm text-slate-400">{text("A fictional family example")}</p>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <figure className={`${cardClassName} flex flex-col`}>
            <h3 className="font-serif text-xl text-white">{text("Build Your Legacy Tree")}</h3>
            <div
              role="img"
              aria-label={text("Example tree showing Alex Rivera's parents, household, and children across three generations.")}
              className="mt-5 rounded-2xl border border-[color:var(--nsg-accent)]/25 bg-slate-950/30 p-3 sm:p-5"
            >
              <div aria-hidden="true" className="mx-auto max-w-sm text-center">
                {[
                  { label: "Alex's Parents", people: [{ name: "Daniel Rivera", detail: "Father" }, { name: "Elena Rivera", detail: "Mother" }] },
                  { label: "Your household", people: [{ name: "Alex Rivera", detail: "Tree owner" }, { name: "Jordan Rivera", detail: "Partner" }] },
                  { label: "Children", people: [{ name: "Morgan Rivera", detail: "Child" }, { name: "Sam Rivera", detail: "Child" }] },
                ].map((generation, index) => (
                  <div key={generation.label}>
                    {index > 0 && <div className="mx-auto h-4 w-px bg-[color:var(--nsg-accent)]/40" />}
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{text(generation.label)}</p>
                    <div className="relative mt-2 grid grid-cols-2 gap-2">
                      {index === 1 && <span className="absolute left-1/2 top-1/2 h-px w-2 -translate-x-1/2 bg-[color:var(--nsg-accent)]/40" />}
                      {generation.people.map((person) => (
                        <div key={person.name} className="min-w-0 rounded-xl border border-[color:var(--nsg-border)]/15 bg-white/[0.03] px-2 py-3">
                          <p className="break-words font-serif text-sm text-white sm:text-base">{person.name}</p>
                          <p className="mt-1 text-xs text-slate-400">{text(person.detail)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <figcaption className="mt-5 leading-7 text-slate-400">
              {text("Connect generations, preserve family history, and watch your family tree grow over time.")}
            </figcaption>
          </figure>
          <figure className={`${cardClassName} flex flex-col`}>
            <h3 className="font-serif text-xl text-white">{text("Export Your Family Tree PDF")}</h3>
            <a href="/images/legacy-tree-pdf-preview.png" className="mt-5 block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]" aria-label={text("View a larger image of the sample family tree PDF")}>
              <Image
                src="/images/legacy-tree-pdf-preview.png"
                alt={text("Sample Rivera family PDF keepsake showing parents, household, and children.")}
                width={1057}
                height={817}
                className="h-auto w-full rounded-xl"
              />
            </a>
            <figcaption className="mt-5 leading-7 text-slate-400">
              {text("Create a printable keepsake for family reunions, genealogy projects, memorials, and future generations.")}
            </figcaption>
          </figure>
        </div>
      </section>
    </div>
  );
}

export default async function FamilyMembers() {
  const user = await getCurrentUser();
  if (!user) return <EmptyLegacyTree signedIn={false} language={await getGuestLanguage()} />;
  return <FamilyMembersForUser userId={user.id} language={user.preferredLanguage} />;
}

async function FamilyMembersForUser({ userId, language }: { userId: string; language: Language }) {
  const text = (value: string) => legacyTreeText(language, value);
  const sql = getSql();
  const [trees, members, futureMakers, placeholders, linkedMoments, relationships, transfers, removedPlaceholders] =
    await sql.transaction([
      sql`
        SELECT lt.id, lt.name, lt.owner_user_id AS "ownerId", owner.display_name AS "ownerName",
               lt.positioning_anchor_user_id AS "anchorUserId",
               lt.positioning_anchor_placeholder_id AS "anchorPlaceholderId"
        FROM legacy_trees AS lt
        JOIN legacy_tree_members AS ltm ON ltm.tree_id = lt.id
        JOIN users AS owner ON owner.id = lt.owner_user_id
        WHERE ltm.user_id = ${userId}
        ORDER BY lt.created_at, lt.id
      `,
      sql`
        SELECT u.id, ltm.tree_id AS "treeId", u.display_name AS "displayName",
               ltm.relationship AS relationship, ltm.role, ltm.allow_milestone_admin AS "allowAdmin",
               ltm.line_partner_type AS "linePartnerType", ltm.line_partner_id AS "linePartnerId", ltm.line_reference_unavailable AS "lineReferenceUnavailable",
               CASE WHEN u.id = ${userId} OR (u.public_profile_photo AND u.discoverability IN ('searchable', 'public'))
                 THEN NULLIF(u.profile_photo_data, '') ELSE NULL END AS "profilePhoto",
               (u.id = ${userId} OR u.discoverability IN ('searchable', 'public')) AS "profileAvailable"
        FROM legacy_tree_members AS ltm
        JOIN legacy_trees AS lt ON lt.id = ltm.tree_id
        JOIN users AS u ON u.id = ltm.user_id
        WHERE lt.id IN (
          SELECT tree_id FROM legacy_tree_members WHERE user_id = ${userId}
        )
        ORDER BY u.display_name
      `,
      sql`
        SELECT fmm.id, fmm.legacy_tree_id AS "treeId", fmm.name, fmm.relationship, fmm.status,
               fmm.line_partner_type AS "linePartnerType", fmm.line_partner_id AS "linePartnerId", fmm.line_reference_unavailable AS "lineReferenceUnavailable"
        FROM future_moment_makers AS fmm
        WHERE fmm.legacy_tree_id IN (
          SELECT tree_id FROM legacy_tree_members WHERE user_id = ${userId}
        )
          AND fmm.status <> 'archived'
          AND fmm.archived_at IS NULL
        ORDER BY fmm.created_at DESC
      `,
      sql`
        SELECT fp.id, fp.legacy_tree_id AS "treeId",
               COALESCE(fp.created_by_user_id = ${userId}, FALSE) AS "canDeleteAsCreator",
               COALESCE(honored.contributor_user_id = ${userId}, FALSE) AS "canDeleteHonoredLife",
               CASE WHEN NOT fp.anonymized_tree_member THEN COALESCE(represented.display_name, fp.name) END AS name,
               fp.anonymized_tree_member AS "anonymizedTreeMember", fp.relationship,
               fp.line_partner_type AS "linePartnerType", fp.line_partner_id AS "linePartnerId", fp.line_reference_unavailable AS "lineReferenceUnavailable",
               CASE WHEN NOT fp.anonymized_tree_member THEN fp.birth_year END AS "birthYear",
               CASE WHEN NOT fp.anonymized_tree_member THEN fp.death_year END AS "deathYear",
               CASE WHEN NOT fp.anonymized_tree_member THEN fp.notes END AS notes,
               (honored.family_placeholder_id IS NOT NULL AND honored.show_on_tree) AS "isHonored",
               CASE WHEN honored.show_on_tree THEN honored.id END AS "honoredId",
               CASE WHEN NOT fp.anonymized_tree_member THEN fp.birth_date::text END AS "birthDate",
               CASE WHEN honored.show_on_tree THEN honored.passing_date::text END AS "passingDate",
               CASE WHEN honored.show_on_tree THEN honored.short_story END AS "shortStory",
               CASE WHEN honored.show_on_tree THEN honored.profile_photo_data END AS "profilePhoto",
               (represented.id IS NOT NULL) AS represented,
               (replacement.placeholder_id IS NOT NULL) AS "preservedAssociation",
               CASE WHEN represented.discoverability IN ('searchable', 'public') THEN represented.id END AS "representedProfileId",
               CASE WHEN represented.public_profile_photo AND represented.discoverability IN ('searchable', 'public')
                 THEN NULLIF(represented.profile_photo_data, '') END AS "representedProfilePhoto"
        FROM family_placeholders AS fp
        LEFT JOIN honored_lives AS honored ON honored.family_placeholder_id = fp.id AND NOT fp.anonymized_tree_member
        LEFT JOIN connected_lives_placeholder_replacements AS replacement
          ON replacement.placeholder_id = fp.id AND replacement.tree_id = fp.legacy_tree_id
          AND replacement.actor_user_id = ${userId} AND replacement.active AND replacement.attached
        LEFT JOIN connected_lives AS representation_connection
          ON representation_connection.id = replacement.connection_id
          AND representation_connection.status = 'accepted'
          AND ${userId} IN (representation_connection.owner_user_id, representation_connection.connected_user_id)
        LEFT JOIN users AS represented ON represented.id = replacement.member_user_id
          AND represented.account_status = 'active' AND representation_connection.id IS NOT NULL
        WHERE fp.legacy_tree_id IN (
          SELECT tree_id FROM legacy_tree_members WHERE user_id = ${userId}
        )
          AND (COALESCE(honored.show_on_tree, TRUE) OR replacement.placeholder_id IS NOT NULL)
        ORDER BY fp.created_at DESC
      `,
      sql`
        SELECT id, family_placeholder_id AS "familyPlaceholderId",
               title,
               access_code_hash IS NOT NULL OR kind = 'cannot-open-until' AS restricted,
               CASE WHEN access_code_hash IS NULL AND kind <> 'cannot-open-until'
                 THEN story END AS story,
               CASE WHEN access_code_hash IS NULL AND kind <> 'cannot-open-until'
                 THEN details_json::jsonb ->> 'writtenMessage' END AS "writtenMessage"
        FROM moments
        WHERE user_id = ${userId}
          AND archived_at IS NULL
          AND family_placeholder_id IS NOT NULL
        ORDER BY created_at DESC
      `,
      sql`
        SELECT tree_id AS "treeId", id, from_kind AS "fromKind", from_id AS "fromId",
               to_kind AS "toKind", to_id AS "toId", kind
        FROM legacy_tree_relationships
        WHERE tree_id IN (SELECT tree_id FROM legacy_tree_members WHERE user_id = ${userId})
        UNION ALL
        SELECT tree_id, NULL, from_kind, from_id, to_kind, to_id, kind
        FROM legacy_tree_implicit_relationships
        WHERE tree_id IN (SELECT tree_id FROM legacy_tree_members WHERE user_id = ${userId})
      `,
      sql`
        SELECT id::text AS id, tree_id AS "treeId", original_owner_user_id AS "ownerId",
               original_owner_name AS "ownerName", new_owner_user_id AS "recipientId", new_owner_name AS "recipientName"
        FROM legacy_tree_ownership_transfers
        WHERE status = 'pending' AND (${userId} = original_owner_user_id OR ${userId} = new_owner_user_id)
      `,
      sql`
        SELECT p.id, p.former_tree_id AS "treeId", p.name, p.relationship, p.notes,
               CASE WHEN h.contributor_user_id = ${userId} THEN h.id END AS "honoredId"
        FROM family_placeholders p
        JOIN legacy_trees t ON t.id = p.former_tree_id
        JOIN legacy_tree_members member ON member.tree_id = t.id AND member.user_id = ${userId}
        LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
        WHERE p.legacy_tree_id IS NULL AND p.claimed_at IS NULL AND NOT p.anonymized_tree_member
          AND (t.owner_user_id = ${userId} OR p.created_by_user_id = ${userId})
        ORDER BY p.name, p.id
      `,
    ]);

  const treeRows = trees as FamilyTree[];
  if (!treeRows.length) return <EmptyLegacyTree signedIn language={language} />;

  const memberRows = members as TreeMember[];
  const futureRows = futureMakers as FutureMomentMaker[];
  const placeholderRows = (placeholders as FamilyPlaceholder[]).map((person) => person.anonymizedTreeMember ? {
    ...person, name: text("Former family member"),
    relationship: anonymizedTreeRelationship(person.relationship),
    birthYear: null, deathYear: null, notes: null,
    isHonored: false, honoredId: null, birthDate: null, passingDate: null, shortStory: null, profilePhoto: null,
    represented: false, preservedAssociation: false, representedProfileId: null, representedProfilePhoto: null,
  } : person);
  const momentRows = linkedMoments as LinkedMoment[];
  const relationshipRows = (relationships ?? []) as TreeRelationshipRow[];
  const transferRows = (transfers ?? []) as TreeTransferOffer[];
  const removedRows = (removedPlaceholders ?? []) as RemovedPlaceholder[];
  const treeOptions = treeRows.map((tree) => {
    const anchor = treePositioningAnchor(tree);
    const names = new Map<string, string>([
      [`member:${tree.ownerId}`, tree.ownerName],
      ...memberRows.filter((person) => person.treeId === tree.id).map((person): [string, string] => [`member:${person.id}`, person.displayName]),
      ...futureRows.filter((person) => person.treeId === tree.id).map((person): [string, string] => [`future:${person.id}`, person.name]),
      ...placeholderRows.filter((person) => person.treeId === tree.id).map((person): [string, string] => [`placeholder:${person.id}`, person.name]),
    ]);
    const visiblePeople = new Set([
      `member:${tree.ownerId}`,
      ...memberRows.filter((person) => person.treeId === tree.id).map((person) => `member:${person.id}`),
      ...futureRows.filter((person) => person.treeId === tree.id).map((person) => `future:${person.id}`),
      ...placeholderRows.filter((person) => person.treeId === tree.id).map((person) => `placeholder:${person.id}`),
    ]);
    const edges = relationshipRows.filter((edge) => edge.treeId === tree.id &&
      visiblePeople.has(`${edge.fromKind}:${edge.fromId}`) && visiblePeople.has(`${edge.toKind}:${edge.toId}`)).map((edge) => ({
      from: `${edge.fromKind}:${edge.fromId}`, to: `${edge.toKind}:${edge.toId}`, kind: edge.kind,
    }));
    const option = (type: "member" | "future" | "placeholder", id: string, name: string, relationship: string, line: FamilyLine) => ({
      type, id, name,
      isPartner: !line.lineReferenceUnavailable && (line.linePartnerType && line.linePartnerId ? `${line.linePartnerType}:${line.linePartnerId}` : anchor) === `member:${tree.ownerId}` && Boolean(positionRelationship(relationship)?.partner),
      identityHint: ownerRelationshipLabel({
        id: `${type}:${id}`, legacyRelationship: relationship,
        legacyReference: line.linePartnerType && line.linePartnerId ? `${line.linePartnerType}:${line.linePartnerId}` : anchor,
        legacyReferenceUnavailable: line.lineReferenceUnavailable,
      }, `member:${tree.ownerId}`, edges, language, names),
    });
    return {
      ...tree,
      people: [
      ...memberRows.filter((member) => member.treeId === tree.id && member.id !== tree.ownerId).map((member) =>
        option("member", member.id, member.displayName, member.relationship, member)),
      ...futureRows.filter((member) => member.treeId === tree.id).map((member) =>
        option("future", member.id, member.name, member.relationship, member)),
      ...placeholderRows.filter((member) => member.treeId === tree.id).map((member) =>
        option("placeholder", member.id, member.name, member.relationship, member)),
      ],
    };
  });
  const momentsByPlaceholder = new Map<string, LinkedMoment[]>();
  for (const moment of momentRows) {
    const linked = momentsByPlaceholder.get(moment.familyPlaceholderId) ?? [];
    linked.push(moment);
    momentsByPlaceholder.set(moment.familyPlaceholderId, linked);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 pb-20 sm:px-8">
      {!treeRows.some((tree) => tree.ownerId === userId) && (
        <form action={createLegacyTree}>
          <button type="submit" className={buttonClassName}>{text("Create My Legacy Tree")}</button>
        </form>
      )}
      <div id="tree-map" className="scroll-mt-6 space-y-12">
        {treeRows.length > 1 && (
          <nav aria-label={text("Choose a tree to view")}>
            <p className="text-sm font-semibold text-slate-300">{text("Choose a tree to view")}</p>
            <ul className="mt-3 flex flex-wrap gap-3">
              {treeRows.map((tree) => (
                <li key={tree.id} className="min-w-0 max-w-full">
                  <a href={`#legacy-tree-item-${encodeURIComponent(tree.id)}`} className={buttonClassName}>{tree.name}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {treeRows.map((tree) => {
          const anchor = treePositioningAnchor(tree);
          const treeMembers = memberRows.filter((member) => member.treeId === tree.id);
          const treeFutureMakers = futureRows.filter((member) => member.treeId === tree.id);
          const treePlaceholders = placeholderRows.filter((member) => member.treeId === tree.id);
          const ownMembership = treeMembers.find((member) => member.id === userId);
          const isAdmin = ownMembership?.role === "owner" || ownMembership?.role === "admin";
          const owner = treeMembers.find((member) => member.id === tree.ownerId) ?? {
            id: tree.ownerId, treeId: tree.id, displayName: tree.ownerName,
            relationship: "", role: "owner", allowAdmin: false, profilePhoto: null, profileAvailable: tree.ownerId === userId, linePartnerType: null, linePartnerId: null,
          };
          const layout = orderTreePeople([
            ...[owner, ...treeMembers.filter((member) => member.id !== tree.ownerId)].map((member) => ({
              kind: "member" as const, data: member, name: member.displayName,
              relationship: member.relationship, isOwner: member.id === tree.ownerId,
            })),
            ...treeFutureMakers.map((member) => ({
              kind: "future" as const, data: member, name: member.name,
              relationship: member.relationship, isOwner: false,
            })),
            ...treePlaceholders.map((member) => ({
              kind: "placeholder" as const, data: member, name: member.name,
              relationship: member.relationship, isOwner: false,
            })),
          ]);
          const people = [
            ...treeMembers.map((member) => ({
              id: member.id, type: "user" as const, name: member.displayName,
              canEdit: member.id === userId || Boolean(isAdmin && member.allowAdmin),
            })),
            ...treePlaceholders.filter((member) => !member.anonymizedTreeMember).map((member) => ({
              id: member.id, type: "placeholder" as const, name: member.name, canEdit: isAdmin,
            })),
            ...treeFutureMakers.filter((member) => member.status !== "archived").map((member) => ({
              id: member.id, type: "future" as const, name: member.name, canEdit: isAdmin,
            })),
          ];
          const visiblePeople = new Set([
            ...treeMembers.map((person) => `member:${person.id}`), `member:${tree.ownerId}`,
            ...treeFutureMakers.map((person) => `future:${person.id}`),
            ...treePlaceholders.map((person) => `placeholder:${person.id}`),
          ]);
          const treeRelationships: TreeDisplayRelationship[] = relationshipRows.filter((edge) =>
            edge.treeId === tree.id && visiblePeople.has(`${edge.fromKind}:${edge.fromId}`) && visiblePeople.has(`${edge.toKind}:${edge.toId}`)
          ).map((edge) => ({
            id: edge.id, from: `${edge.fromKind}:${edge.fromId}`, to: `${edge.toKind}:${edge.toId}`, kind: edge.kind,
          }));
          const layoutPeople = [
            ...layout.generations.flatMap((generation) => generation.members),
            ...layout.unpositioned,
          ];
          const displayPeople: TreeDisplayPerson[] = layoutPeople.map((person) => ({
            id: `${person.kind}:${person.data.id}`,
            name: person.name,
            photo: person.kind === "member" ? person.data.profilePhoto
              : person.kind === "placeholder" ? person.data.representedProfilePhoto ?? person.data.profilePhoto : null,
            profileHref: person.kind === "member"
              ? person.data.id === userId ? "/my-profile" : person.data.profileAvailable ? `/moment-maker/${encodeURIComponent(person.data.id)}` : null
              : person.kind === "placeholder" && person.data.representedProfileId ? `/moment-maker/${encodeURIComponent(person.data.representedProfileId)}`
              : person.kind === "placeholder" && person.data.honoredId ? `/honored-lives/${encodeURIComponent(person.data.honoredId)}` : null,
            badge: person.kind === "placeholder" && !person.data.anonymizedTreeMember && !person.data.represented ? (person.data.isHonored ? "honored" : "placeholder") : null,
            legacyRelationship: person.relationship ?? "",
            legacyReference: treePositioningReference(person, anchor),
            legacyReferenceUnavailable: person.data.lineReferenceUnavailable,
            anonymized: person.kind === "placeholder" && person.data.anonymizedTreeMember,
            represented: person.kind === "placeholder" && person.data.represented,
            canPermanentlyDeletePlaceholder: person.kind === "placeholder" &&
              !person.data.preservedAssociation && tree.ownerId === userId && person.data.canDeleteAsCreator,
            canPermanentlyDeleteHonoredLife: person.kind === "placeholder" &&
              tree.ownerId === userId && person.data.canDeleteHonoredLife,
            detail: renderPerson(person),
          }));
          return (
            <section key={tree.id} id={`legacy-tree-item-${tree.id}`} aria-label={tree.name} className="scroll-mt-6">
              <nav aria-label={legacyTreeTemplate(language, "{name} actions", { name: tree.name })} className="flex w-fit max-w-full flex-col gap-3">
                <a href="#family-members" className={`${buttonClassName} w-full`}>{text("Add Family Member")}</a>
                <PrintTreeButton treeId={tree.id} className={`${buttonClassName} w-full`} language={language} />
              </nav>
              <div className="mx-auto mt-6 max-w-lg rounded-2xl border border-[color:var(--nsg-accent)]/50 bg-[color:var(--nsg-accent)]/[0.08] px-5 py-5 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--nsg-accent-light)]">Legacy Tree™</p>
                <h2 className="mt-2 break-words font-serif text-2xl text-white sm:text-3xl">{tree.name}</h2>
              </div>
              <div aria-hidden="true" className="mx-auto h-8 w-px bg-[color:var(--nsg-accent)]/50" />
              <InteractiveFamilyTree treeId={tree.id} owner={`member:${tree.ownerId}`} anchor={anchor} people={displayPeople} relationships={treeRelationships} canEdit={isAdmin} isTreeOwner={tree.ownerId === userId} language={language} />
              {removedRows.some((person) => person.treeId === tree.id) && <details className="mt-6 rounded-2xl border border-white/10 p-5">
                <summary className="cursor-pointer font-serif text-xl text-white">{text("Removed Family Placeholders")}</summary>
                <p className="mt-3 text-sm text-slate-400">{text("These records are saved outside the tree. Restoring one requires choosing its relationship reference; other connections must be added again.")}</p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {removedRows.filter((person) => person.treeId === tree.id).map((person) => <li key={person.id} className={cardClassName}>
                    <p className="break-words font-serif text-lg text-white">{person.name}</p>
                    <p className="mt-1 text-sm text-slate-400">{person.relationship}</p>
                    {person.notes && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-400">{person.notes}</p>}
                    {person.honoredId && <Link href={`/honored-lives/${encodeURIComponent(person.honoredId)}`} className="mt-3 inline-block text-sm text-[color:var(--nsg-accent-light)] underline">{text("View Honored Life")}</Link>}
                    {tree.ownerId === userId && <RestorePlaceholder treeId={tree.id} id={person.id} language={language}
                      options={displayPeople.filter((item) => !item.anonymized).map((item) => ({
                        value: item.id, label: `${item.name}${item.legacyRelationship ? ` — ${item.legacyRelationship}` : ""}`,
                      }))} />}
                  </li>)}
                </ul>
              </details>}
              {treeMembers.every((member) => member.id === userId) && !treeFutureMakers.length && !treePlaceholders.length && (
                <p className="mt-4 text-sm text-slate-400">{text("Add family members to begin building this tree.")}</p>
              )}
              <TreeMilestonesPanel treeId={tree.id} userId={userId} people={people} isAdmin={isAdmin} allowAdmin={ownMembership?.allowAdmin ?? false} language={language} />
              <TreeTransfer treeId={tree.id} userId={userId} ownerId={tree.ownerId} members={treeMembers}
                transfer={transferRows.find((offer) => offer.treeId === tree.id)} language={language} />
            </section>
          );

          function renderPerson(person: (typeof layout.generations)[number]["members"][number]) {
            if (person.kind === "member") {
              const member = person.data;
              return (member.id === userId || (isAdmin && member.allowAdmin))
                ? <li key={`member-${member.treeId}-${member.id}`}><FamilyDateLink treeId={tree.id} type="user" id={member.id} name={member.displayName} language={language} /></li>
                : null;
            }
            if (person.kind === "future") {
              const member = person.data;
              return (
                    <li key={`future-${member.id}`}>
                      <p className="text-xs text-[color:var(--nsg-accent-light)]">
                        {text(member.status === "claimed" ? "Claimed" : "Awaiting Claim")}
                      </p>
                      {isAdmin && <FamilyDateLink treeId={tree.id} type="future" id={member.id} name={member.name} language={language} />}
                    </li>
              );
            }
            const member = person.data;
            if (member.anonymizedTreeMember) return null;
            return (
                    <li key={`placeholder-${member.id}`} id={member.isHonored ? `honored-life-${member.id}` : undefined} className="scroll-mt-6">
                      {!member.represented && <span className="inline-flex rounded-full border border-[color:var(--nsg-accent)]/30 px-3 py-1 text-xs font-semibold text-[color:var(--nsg-accent-light)]">
                        {member.isHonored ? "🕊 Honored Life™" : "Placeholder"}
                      </span>}
                      {member.isHonored && member.profilePhoto && (
                        <Image src={member.profilePhoto} alt="" width={96} height={96} unoptimized className="mt-4 h-24 w-24 rounded-full object-cover" />
                      )}
                      {(member.birthYear || member.deathYear) && <p className="mt-1 text-sm text-slate-300">
                        {member.birthYear ?? "?"}–{member.deathYear ?? "?"}
                      </p>}
                      {member.isHonored && (member.birthDate || member.passingDate) && (
                        <p className="mt-2 text-sm text-slate-400">
                          {member.birthDate && `${text("Born:")} ${readableDate(member.birthDate, language)}`}
                          {member.birthDate && member.passingDate && " · "}
                          {member.passingDate && `${text("Passed:")} ${readableDate(member.passingDate, language)}`}
                        </p>
                      )}
                      {member.isHonored && member.shortStory && (
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">{member.shortStory}</p>
                      )}
                      {member.represented && member.honoredId && <Link href={`/honored-lives/${encodeURIComponent(member.honoredId)}`} className="mt-3 inline-block text-sm text-[color:var(--nsg-accent-light)] underline">
                        {text("View Honored Life")}
                      </Link>}
                      {member.notes && (
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-400">{member.notes}</p>
                      )}
                      {(momentsByPlaceholder.get(member.id)?.length ?? 0) > 0 && (
                        <div className="mt-4 border-t border-[color:var(--nsg-border)]/10 pt-4">
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{text("Your linked moments")}</p>
                          <ul className="mt-2 space-y-3">
                            {momentsByPlaceholder.get(member.id)?.map((moment) => (
                              <li key={moment.id}>
                                <p className="font-serif text-sm text-white">{moment.title}</p>
                                {moment.story && <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm leading-5 text-slate-400">{moment.story}</p>}
                                {moment.writtenMessage && <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm leading-5 text-slate-400">{moment.writtenMessage}</p>}
                                {moment.restricted && <p className="mt-1 text-xs text-slate-400">{text("Protected or scheduled content is not shown here.")}</p>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <Link href="/create-moment" className="mt-2 inline-block text-xs font-medium text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 hover:text-white">
                        {text("Create a moment")}
                      </Link>
                      {isAdmin && <FamilyDateLink treeId={tree.id} type="placeholder" id={member.id} name={member.name} language={language} />}
                    </li>
            );
          }
        })}
      </div>

      <section id="family-members" aria-labelledby="family-members-heading">
        <h2 id="family-members-heading" className="font-serif text-2xl text-white sm:text-3xl">{text("Add Family Member")}</h2>
        <div className={`${cardClassName} mt-5 border-[color:var(--nsg-accent)]/25`}>
          <FamilyMemberForm trees={treeOptions} userId={userId} language={language} />
        </div>
      </section>
    </div>
  );
}
