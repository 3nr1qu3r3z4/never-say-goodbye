import Link from "next/link";
import Image from "next/image";
import { Fragment } from "react";
import { createLegacyTree } from "@/app/actions/family-tree";
import { getCurrentUser } from "@/lib/auth";
import { getGuestLanguage } from "@/lib/request-language";
import type { Language } from "@/lib/language";
import { legacyTreeSectionTitle, legacyTreeTemplate, legacyTreeText } from "@/lib/locales/legacy-tree";
import { getSql } from "@/lib/db";
import { groupTreeGeneration, orderTreePeople, positionRelationship, treeReferenceKey } from "@/lib/tree-positioning";
import FamilyMemberForm from "./family-member-form";
import FamilyDateLink from "./family-date-link";
import PrintTreeButton from "./print-tree-button";
import TreeMilestonesPanel from "./tree-milestones-panel";
import TreeTransfer from "./tree-transfer";
import { treeTransferMessages } from "@/lib/locales/tree-transfer";

type FamilyTree = { id: string; name: string; ownerId: string; ownerName: string; anchorId: string | null; anchorPlaceholderId: string | null };
type TreeTransferOffer = { id: string; treeId: string; ownerId: string; ownerName: string; recipientId: string; recipientName: string };
type FamilyLine = { linePartnerType: string | null; linePartnerId: string | null };
type TreeMember = FamilyLine & {
  id: string;
  treeId: string;
  displayName: string;
  relationship: string;
  role: string;
  allowAdmin: boolean;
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
  name: string;
  relationship: string;
  birthYear: number | null;
  deathYear: number | null;
  notes: string | null;
  isHonored: boolean;
  birthDate: string | null;
  passingDate: string | null;
  shortStory: string | null;
  profilePhoto: string | null;
  anonymized: boolean;
};
type LinkedMoment = {
  id: string;
  familyPlaceholderId: string;
  title: string;
  story: string | null;
  writtenMessage: string | null;
  restricted: boolean;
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
  const [trees, members, futureMakers, placeholders, linkedMoments, transfers] =
    await sql.transaction([
      sql`
        SELECT lt.id, lt.name, lt.owner_user_id AS "ownerId", owner.display_name AS "ownerName",
               lt.positioning_anchor_user_id AS "anchorId", lt.positioning_anchor_placeholder_id AS "anchorPlaceholderId"
        FROM legacy_trees AS lt
        JOIN legacy_tree_members AS ltm ON ltm.tree_id = lt.id
        JOIN users AS owner ON owner.id = lt.owner_user_id
        WHERE ltm.user_id = ${userId}
        ORDER BY lt.created_at, lt.id
      `,
      sql`
        SELECT u.id, ltm.tree_id AS "treeId", u.display_name AS "displayName",
               ltm.relationship AS relationship, ltm.role, ltm.allow_milestone_admin AS "allowAdmin",
               ltm.line_partner_type AS "linePartnerType", ltm.line_partner_id AS "linePartnerId"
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
               fmm.line_partner_type AS "linePartnerType", fmm.line_partner_id AS "linePartnerId"
        FROM future_moment_makers AS fmm
        WHERE fmm.legacy_tree_id IN (
          SELECT tree_id FROM legacy_tree_members WHERE user_id = ${userId}
        )
          AND fmm.status <> 'archived'
          AND fmm.archived_at IS NULL
        ORDER BY fmm.created_at DESC
      `,
      sql`
        SELECT fp.id, fp.legacy_tree_id AS "treeId", fp.name, fp.relationship,
               fp.line_partner_type AS "linePartnerType", fp.line_partner_id AS "linePartnerId",
               fp.birth_year AS "birthYear", fp.death_year AS "deathYear",
               fp.notes, fp.anonymized_tree_member AS anonymized, (honored.family_placeholder_id IS NOT NULL) AS "isHonored",
               fp.birth_date::text AS "birthDate", honored.passing_date::text AS "passingDate",
               honored.short_story AS "shortStory", honored.profile_photo_data AS "profilePhoto"
        FROM family_placeholders AS fp
        LEFT JOIN honored_lives AS honored ON honored.family_placeholder_id = fp.id
        WHERE fp.legacy_tree_id IN (
          SELECT tree_id FROM legacy_tree_members WHERE user_id = ${userId}
        )
          AND COALESCE(honored.show_on_tree, TRUE)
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
        SELECT id::text AS id, tree_id AS "treeId", original_owner_user_id AS "ownerId",
               original_owner_name AS "ownerName", new_owner_user_id AS "recipientId", new_owner_name AS "recipientName"
        FROM legacy_tree_ownership_transfers
        WHERE status = 'pending' AND (${userId} = original_owner_user_id OR ${userId} = new_owner_user_id)
      `,
    ]);

  const treeRows = trees as FamilyTree[];
  if (!treeRows.length) return <EmptyLegacyTree signedIn language={language} />;

  const memberRows = members as TreeMember[];
  const futureRows = futureMakers as FutureMomentMaker[];
  const placeholderRows = (placeholders as FamilyPlaceholder[]).map((person) =>
    person.anonymized && person.name === "Former family member"
      ? { ...person, name: treeTransferMessages[language].formerMember } : person);
  const momentRows = linkedMoments as LinkedMoment[];
  const transferRows = transfers as TreeTransferOffer[];
  const treeOptions = treeRows.map((tree) => ({
    ...tree,
    people: [
      ...memberRows.filter((member) => member.treeId === tree.id && member.id !== tree.ownerId).map((member) => ({
        type: "member", id: member.id, name: member.displayName,
        isPartner: !member.linePartnerType && Boolean(positionRelationship(member.relationship)?.partner),
      })),
      ...futureRows.filter((member) => member.treeId === tree.id).map((member) => ({
        type: "future", id: member.id, name: member.name,
        isPartner: !member.linePartnerType && Boolean(positionRelationship(member.relationship)?.partner),
      })),
      ...placeholderRows.filter((member) => member.treeId === tree.id).map((member) => ({
        type: "placeholder", id: member.id, name: member.name,
        isPartner: !member.linePartnerType && Boolean(positionRelationship(member.relationship)?.partner),
      })),
    ],
  }));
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
          const treeMembers = memberRows.filter((member) => member.treeId === tree.id);
          const treeFutureMakers = futureRows.filter((member) => member.treeId === tree.id);
          const treePlaceholders = placeholderRows.filter((member) => member.treeId === tree.id);
          const ownMembership = treeMembers.find((member) => member.id === userId);
          const isAdmin = ownMembership?.role === "owner" || ownMembership?.role === "admin";
          const anchorPresent = treeMembers.some((member) => member.id === tree.anchorId) ||
            treePlaceholders.some((member) => member.id === tree.anchorPlaceholderId);
          const anchorPlaceholder = treePlaceholders.find((member) => member.id === tree.anchorPlaceholderId);
          const anchorName = treeMembers.find((member) => member.id === tree.anchorId)?.displayName ??
            anchorPlaceholder?.name ?? tree.ownerName;
          const owner = treeMembers.find((member) => member.id === tree.ownerId) ?? {
            id: tree.ownerId, treeId: tree.id, displayName: tree.ownerName,
            relationship: "", role: "owner", allowAdmin: false, linePartnerType: null, linePartnerId: null,
          };
          const layout = orderTreePeople([
            ...[owner, ...treeMembers.filter((member) => member.id !== tree.ownerId)].map((member) => ({
              kind: "member" as const, data: member, name: member.displayName,
              relationship: member.relationship, isOwner: member.id === tree.anchorId,
            })),
            ...treeFutureMakers.map((member) => ({
              kind: "future" as const, data: member, name: member.name,
              relationship: member.relationship, isOwner: false,
            })),
            ...treePlaceholders.map((member) => ({
              kind: "placeholder" as const, data: member, name: member.name,
              relationship: member.relationship, isOwner: member.id === tree.anchorPlaceholderId,
            })),
          ]);
          const household = layout.generations.find((group) => group.generation === 0)?.members.filter((person) => person.isOwner || !treeReferenceKey(person)) ?? [];
          const ownerIndex = household.findIndex((person) => person.isOwner);
          const partners = household.filter((person) => !person.isOwner && positionRelationship(person.relationship)?.partner);
          const hasHouseholdConnector = partners.length === 1 && ownerIndex >= 0 &&
            household[ownerIndex + 1] === partners[0];
          const hasChildren = layout.generations.some((group) => group.generation === -1 && group.members.some((person) => !treeReferenceKey(person)));
          const leftCount = hasHouseholdConnector ? ownerIndex : 0;
          const rightCount = hasHouseholdConnector ? household.length - ownerIndex - 2 : 0;
          const namesByPerson = new Map<string, string>([
            ...treeMembers.map((member) => [`member:${member.id}`, member.displayName] as const),
            ...treeFutureMakers.map((member) => [`future:${member.id}`, member.name] as const),
            ...treePlaceholders.map((member) => [`placeholder:${member.id}`, member.name] as const),
          ]);
          const people = [
            ...treeMembers.map((member) => ({
              id: member.id, type: "user" as const, name: member.displayName,
              canEdit: member.id === userId || Boolean(isAdmin && member.allowAdmin),
            })),
            ...treePlaceholders.map((member) => ({
              id: member.id, type: "placeholder" as const, name: member.name, canEdit: isAdmin,
            })),
            ...treeFutureMakers.filter((member) => member.status !== "archived").map((member) => ({
              id: member.id, type: "future" as const, name: member.name, canEdit: isAdmin,
            })),
          ];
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
              {!anchorPresent && <p className="mb-4 text-sm text-slate-400">{treeTransferMessages[language].anchorMissing}</p>}
              <div className="rounded-3xl border border-[color:var(--nsg-accent)]/25 bg-slate-950/20 p-4 sm:p-6">
                <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={text("Family generations")}>
                  <div className="w-max min-w-full">
                    {layout.generations.map(({ generation, members }, index) => {
                      const { ownerGroup, relativeGroups } = groupTreeGeneration(generation, members);
                      const renderRelativeGroups = () => relativeGroups.size > 0 && (
                        <div className="mx-auto mt-4 flex w-max items-start gap-6">
                          {Array.from(relativeGroups.entries()).sort(([a, first], [b, second]) =>
                            Number(Boolean(first.reference)) - Number(Boolean(second.reference)) || a.localeCompare(b)
                          ).map(([key, group]) => (
                            <div key={key}>
                              <h3 className="text-center text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                                {legacyTreeSectionTitle(language, `${group.reference ? namesByPerson.get(group.reference) ?? text("Family member") : anchorName}'s ${group.label}`)}
                              </h3>
                              <ul className="mt-3 flex w-max gap-3">
                                {group.people.map((person) => renderPerson(person, false))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      );
                      const renderOwnerGroup = () => ownerGroup.length > 0 && (
                          <>
                            <h3 className={`${generation === -1 && hasHouseholdConnector ? "" : "mt-4 "}text-center text-xs font-semibold uppercase tracking-[0.12em] text-slate-400`}>
                              {text(generation === 0 ? "Your household" : generation === -1 ? "Children" : "Grandchildren")}
                            </h3>
                            {generation === -1 && hasHouseholdConnector && <div aria-hidden="true" className="mx-auto h-3 w-px bg-[color:var(--nsg-accent)]/40" />}
                            <ul className={`mx-auto ${generation === -1 && hasHouseholdConnector ? "" : "mt-3 "}flex w-max gap-3`}>
                              {generation === 0 && hasHouseholdConnector && Array.from({ length: Math.max(0, rightCount - leftCount) }, (_, i) => (
                                <li key={`left-spacer-${i}`} aria-hidden="true" className="w-40 shrink-0 sm:w-56" />
                              ))}
                              {ownerGroup.map((person, memberIndex) => (
                                <Fragment key={`${person.kind}-${person.data.id}`}>
                                  {generation === 0 && hasHouseholdConnector && memberIndex === ownerIndex + 1 && (
                                    <li data-tree-connector="household" aria-hidden="true" className="relative w-0 shrink-0">
                                      <span className="absolute -left-3 -right-3 top-1/2 h-px bg-[color:var(--nsg-accent)]/40" />
                                      {hasChildren && <span data-tree-connector="children" className="absolute bottom-0 left-0 top-1/2 w-px bg-[color:var(--nsg-accent)]/40" />}
                                    </li>
                                  )}
                                  {renderPerson(person, false)}
                                </Fragment>
                              ))}
                              {generation === 0 && hasHouseholdConnector && Array.from({ length: Math.max(0, leftCount - rightCount) }, (_, i) => (
                                <li key={`right-spacer-${i}`} aria-hidden="true" className="w-40 shrink-0 sm:w-56" />
                              ))}
                            </ul>
                          </>
                      );
                      return (
                        <div key={generation}>
                          {index > 0 && <div aria-hidden="true" className="mx-auto h-6 w-px bg-[color:var(--nsg-accent)]/40" />}
                          {generation === 0 && relativeGroups.size > 0 ? (
                            <div className="grid w-max min-w-full grid-cols-[1fr_auto_1fr] items-end">
                              <div>{renderRelativeGroups()}</div>
                              <div>{renderOwnerGroup()}</div>
                              <div aria-hidden="true" />
                            </div>
                          ) : (
                            <>
                              {renderOwnerGroup()}
                              {renderRelativeGroups()}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                {layout.unpositioned.length > 0 && (
                  <div className="mt-8">
                    <h3 className="text-center text-sm font-semibold text-slate-300">{text("Relationships to review")}</h3>
                    <p className="mt-2 text-center text-sm text-slate-400">{text("These labels could not be positioned confidently. Everyone remains visible here.")}</p>
                    <ul className="mt-3 flex flex-wrap justify-center gap-3">
                      {layout.unpositioned.map((person) => renderPerson(person, true))}
                    </ul>
                  </div>
                )}
                {treeMembers.every((member) => member.id === userId) && !treeFutureMakers.length && !treePlaceholders.length && (
                  <p className="mt-4 text-sm text-slate-400">{text("Add family members to begin building this tree.")}</p>
                )}
              </div>
              <TreeMilestonesPanel treeId={tree.id} userId={userId} people={people} isAdmin={isAdmin} allowAdmin={ownMembership?.allowAdmin ?? false} language={language} />
              <TreeTransfer treeId={tree.id} userId={userId} ownerId={tree.ownerId} members={treeMembers}
                transfer={transferRows.find((offer) => offer.treeId === tree.id)} language={language} />
            </section>
          );

          function renderPerson(person: (typeof layout.generations)[number]["members"][number], needsReview: boolean) {
            const autoNotice = !person.isOwner && !needsReview && (
              <p className="mt-1 text-xs text-slate-400">{text("Auto Placed")}</p>
            );
            const reviewNotice = !person.isOwner && needsReview && (
              <p className="mt-3 text-xs leading-5 text-slate-400">
                {text("Relationship needs review.")}
              </p>
            );
            if (person.kind === "member") {
              const member = person.data;
              return (
                    <li key={`member-${member.treeId}-${member.id}`} className={`${cardClassName} w-40 shrink-0 sm:w-56`}>
                      <span className="inline-flex rounded-full border border-[color:var(--nsg-border)]/15 px-3 py-1 text-xs font-semibold text-slate-300">
                        {text("Moment Maker™")}
                      </span>
                      <p className="mt-3 font-serif text-lg text-white">{member.displayName}</p>
                      <p className="mt-1 text-sm text-slate-400">
                        {member.id === tree.ownerId ? (member.id === userId ? text("Tree owner · You") : text("Tree owner")) : member.id === userId ? `${text("You")} · ${text(member.relationship || "Family Member")}` : text(member.relationship || "Family Member")}
                      </p>
                      {autoNotice}
                      {reviewNotice}
                      {(member.id === userId || (isAdmin && member.allowAdmin)) && <FamilyDateLink treeId={tree.id} type="user" id={member.id} name={member.displayName} language={language} />}
                    </li>
              );
            }
            if (person.kind === "future") {
              const member = person.data;
              return (
                    <li key={`future-${member.id}`} className={`${cardClassName} w-40 shrink-0 sm:w-56`}>
                      <span className="inline-flex rounded-full border border-[color:var(--nsg-accent)]/30 px-3 py-1 text-xs font-semibold text-[color:var(--nsg-accent-light)]">
                        Future Moment Maker™
                      </span>
                      <p className="mt-3 font-serif text-lg text-white">{member.name}</p>
                      <p className="mt-1 text-sm text-slate-400">{text(member.relationship)}</p>
                      {autoNotice}
                      <p className="mt-2 text-xs text-[color:var(--nsg-accent-light)]">
                        {text(member.status === "claimed" ? "Claimed" : "Awaiting Claim")}
                      </p>
                      {reviewNotice}
                      {isAdmin && <FamilyDateLink treeId={tree.id} type="future" id={member.id} name={member.name} language={language} />}
                    </li>
              );
            }
            const member = person.data;
            return (
                    <li key={`placeholder-${member.id}`} id={member.isHonored ? `honored-life-${member.id}` : undefined} className={`${cardClassName} w-40 shrink-0 scroll-mt-6 sm:w-56`}>
                      <span className="inline-flex rounded-full border border-[color:var(--nsg-accent)]/30 px-3 py-1 text-xs font-semibold text-[color:var(--nsg-accent-light)]">
                        {member.isHonored ? "🕊 Honored Life™" : text("Family Placeholder")}
                      </span>
                      {member.isHonored && member.profilePhoto && (
                        <Image src={member.profilePhoto} alt="" width={96} height={96} unoptimized className="mt-4 h-24 w-24 rounded-full object-cover" />
                      )}
                      <p className="mt-3 font-serif text-lg text-white">{member.name}</p>
                      <p className="mt-1 text-sm text-slate-300">
                        {text(member.relationship)}
                        {member.birthYear || member.deathYear
                          ? ` · ${member.birthYear ?? "?"}–${member.deathYear ?? "?"}` : ""}
                      </p>
                      {autoNotice}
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
                      {reviewNotice}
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
