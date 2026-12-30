import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { relationshipForViewer } from "@/lib/connected-lives";
import type { DirectoryConnection, PersonTag } from "@/lib/connected-lives-directory";
import ViewedFamilyActivity from "@/app/viewed-family-activity";
import ConnectionResponse from "./connection-response";
import ConnectedLivesDirectory from "./directory";
import { connectedLivesLinkMessages } from "@/lib/locales/connected-lives-links";
import { getRequestLanguage } from "@/lib/request-language";
import InvitationManager, { type InvitationSummary } from "./invitation-manager";
import { connectedLivesInvitationMessages } from "@/lib/locales/connected-lives-invitation";
import { findConnectedLivesPlaceholderMatches } from "@/lib/connected-lives-placeholder-matches";
import PlaceholderMatches from "./placeholder-matches";

export async function generateMetadata(): Promise<Metadata> {
  const text = connectedLivesLinkMessages[await getRequestLanguage()];
  return {
    title: text.metadataTitle,
    description: text.metadataDescription,
    openGraph: { title: text.metadataTitle, description: text.metadataDescription },
    twitter: { title: text.metadataTitle, description: text.metadataDescription },
  };
}
export const instant = false;

type Connection = {
  id: string;
  status: "pending" | "accepted" | "declined";
  requesterId: string;
  recipientId: string | null;
  displayName: string;
  relationshipType: string | null;
  relationshipSubjectId: string | null;
  personId: string | null;
  acceptedAt: string | null;
  profilePhoto: string | null;
  profileVisible: boolean;
  birthYear: number | null;
  personTags: PersonTag[];
  ownTags: PersonTag[];
  createdAt: string;
};

type FutureMaker = {
  id: string;
  name: string;
  relationship: string;
  status: string;
};

type LivesNotification = {
  id: string;
  type: string;
  actorName: string | null;
  readAt: string | null;
  createdAt: string;
  entityId: string;
};

export default async function ConnectedLivesPage({ searchParams }: { searchParams: Promise<{ activity?: string; invitation?: string }> }) {
  const user = await requireUser();
  const links = connectedLivesLinkMessages[user.preferredLanguage];
  const text = links;
  const params = await searchParams;
  const activityId = params.activity;
  const invitationText = connectedLivesInvitationMessages[user.preferredLanguage];
  const sql = getSql();
  const [connectionRows, notificationRows, futureRows, invitationRows, invitationHistoryRows, placeholderMatches] = await Promise.all([
    sql`
      SELECT cl.id, cl.status,
             cl.owner_user_id AS "requesterId",
             cl.connected_user_id AS "recipientId",
             CASE
               WHEN cl.owner_user_id = ${user.id}
                 THEN COALESCE(NULLIF(BTRIM(recipient.display_name), ''), cl.display_name)
               ELSE COALESCE(NULLIF(BTRIM(requester.display_name), ''), cl.display_name)
             END AS "displayName",
             cl.relationship_type AS "relationshipType",
             cl.relationship_subject_user_id AS "relationshipSubjectId",
             person.id AS "personId",
             to_char(cl.accepted_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "acceptedAt",
             (person.discoverability IN ('searchable', 'public')) IS TRUE AS "profileVisible",
             CASE WHEN person.public_profile_photo AND person.discoverability IN ('searchable', 'public')
               THEN NULLIF(person.profile_photo_data, '') ELSE NULL END AS "profilePhoto",
             CASE WHEN person.share_birthday AND person.share_birthday_year AND EXISTS (
               SELECT 1 FROM legacy_tree_members viewer_tree
               JOIN legacy_tree_members person_tree ON person_tree.tree_id = viewer_tree.tree_id
               WHERE viewer_tree.user_id = ${user.id} AND person_tree.user_id = person.id
             ) THEN COALESCE(person.birth_year, EXTRACT(YEAR FROM person.birth_date)::int) ELSE NULL END AS "birthYear",
             COALESCE((SELECT json_agg(json_build_object('id', tag.id, 'label', tag.label) ORDER BY tag.label)
               FROM connected_lives_person_tags tag
               WHERE tag.connection_id = cl.id AND tag.subject_user_id = person.id), '[]'::json) AS "personTags",
             COALESCE((SELECT json_agg(json_build_object('id', tag.id, 'label', tag.label) ORDER BY tag.label)
               FROM connected_lives_person_tags tag
               WHERE tag.connection_id = cl.id AND tag.subject_user_id = ${user.id}), '[]'::json) AS "ownTags",
             cl.created_at AS "createdAt"
      FROM connected_lives AS cl
      LEFT JOIN users AS requester ON requester.id = cl.owner_user_id
      LEFT JOIN users AS recipient ON recipient.id = cl.connected_user_id
      LEFT JOIN users AS person ON person.id = CASE WHEN cl.owner_user_id = ${user.id}
        THEN cl.connected_user_id ELSE cl.owner_user_id END
      WHERE cl.owner_user_id = ${user.id}
         OR cl.connected_user_id = ${user.id}
      ORDER BY cl.updated_at DESC, cl.created_at DESC
    `,
    sql`
      SELECT n.id, n.type, NULLIF(BTRIM(actor.display_name), '') AS "actorName", n.read_at AS "readAt",
             n.created_at AS "createdAt", n.related_entity_id AS "entityId"
      FROM notifications n JOIN connected_lives cl
        ON n.related_entity_type = 'connected_lives' AND cl.id = n.related_entity_id
      LEFT JOIN users actor ON actor.id = n.actor_user_id
      WHERE n.recipient_user_id = ${user.id} AND (
        (n.type = 'connected_lives_request' AND cl.status = 'pending'
          AND cl.connected_user_id = ${user.id} AND cl.owner_user_id = n.actor_user_id)
        OR (n.type = 'connected_lives_accepted' AND cl.status = 'accepted'
          AND cl.owner_user_id = ${user.id} AND cl.connected_user_id = n.actor_user_id)
        OR (n.type = 'connected_lives_declined' AND cl.status = 'declined'
          AND cl.owner_user_id = ${user.id} AND cl.connected_user_id = n.actor_user_id)
      )
        AND (n.read_at IS NULL OR n.id = ${activityId ?? null} OR n.id IN (
          SELECT recent.id FROM notifications recent
          WHERE recent.recipient_user_id = ${user.id} AND recent.read_at IS NOT NULL
            AND recent.type IN ('connected_lives_request', 'connected_lives_accepted', 'connected_lives_declined')
          ORDER BY recent.created_at DESC LIMIT 20
        ))
      ORDER BY (n.id = ${activityId ?? null}) DESC NULLS LAST, n.created_at DESC
    `,
    sql`
      SELECT id, name, relationship, status
      FROM future_moment_makers
      WHERE owner_user_id = ${user.id} AND status <> 'archived' AND archived_at IS NULL
      ORDER BY name, id
    `,
    sql`
      SELECT id,
             invitee_email AS "email",
             CASE WHEN status IN ('pending', 'signed_up') AND expires_at <= CURRENT_TIMESTAMP
               THEN 'expired' ELSE status END AS status,
             email_status AS "emailStatus"
      FROM connected_lives_invitations
      WHERE inviter_user_id = ${user.id} AND history_cleared_at IS NULL
      ORDER BY created_at DESC
      LIMIT 20
    `,
    sql`
      SELECT EXISTS (
        SELECT 1 FROM connected_lives_invitations
        WHERE inviter_user_id = ${user.id}
          AND status IN ('accepted', 'declined', 'cancelled')
          AND history_cleared_at IS NULL
      ) AS "hasCompleted"
    `,
    findConnectedLivesPlaceholderMatches(user.id),
  ]);
  const rows = connectionRows as Connection[];
  const notifications = notificationRows as LivesNotification[];

  const incoming = rows.filter(
    (connection) =>
      connection.status === "pending" &&
      connection.recipientId === user.id,
  );
  const sent = rows.filter(
    (connection) =>
      connection.status === "pending" &&
      connection.requesterId === user.id,
  );
  const connected = rows.filter(
    (connection) => connection.status === "accepted",
  ).map((connection): DirectoryConnection => ({
    id: connection.id,
    personId: connection.personId,
    displayName: connection.displayName,
    relationshipType: relationshipForViewer(connection.relationshipType, connection.relationshipSubjectId, user.id),
    acceptedAt: connection.acceptedAt,
    profilePhoto: connection.profilePhoto,
    profileVisible: connection.profileVisible,
    birthYear: connection.birthYear,
    personTags: connection.personTags,
    ownTags: connection.ownTags,
  }));
  const futureMakers = futureRows as FutureMaker[];
  const invitations = invitationRows as InvitationSummary[];
  const declined = rows.filter(
    (connection) => connection.status === "declined",
  );
  const cardClassName =
    "rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-6";

  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-6 py-12 text-slate-100 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
          {text.eyebrow}
        </p>
        <h1 className="mt-3 font-serif text-4xl text-white sm:text-5xl">
          {text.title}
        </h1>
        <Link
          href="/search"
          className="mt-4 inline-flex min-h-12 items-center rounded-full border border-[color:var(--nsg-accent)]/60 px-6 font-semibold text-[color:var(--nsg-accent-light)] transition hover:bg-[color:var(--nsg-accent)]/10"
        >
          {links.find}
        </Link>
        {params.invitation === "accepted" && (
          <p role="status" className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-100">
            {invitationText.invitationAccepted}
          </p>
        )}
        {params.invitation === "declined" && (
          <p role="status" className="mt-5 rounded-xl border border-[color:var(--nsg-border)]/15 bg-white/[0.03] p-4 text-sm text-slate-300">
            {invitationText.invitationDeclined}
          </p>
        )}
        <PlaceholderMatches matches={placeholderMatches} language={user.preferredLanguage} />
        {incoming.length > 0 && (
          <section className="mt-6 rounded-2xl border border-[color:var(--nsg-accent)]/50 bg-[color:var(--nsg-accent)]/[0.08] p-5 sm:p-6" aria-labelledby="requests-heading">
            <h2 id="requests-heading" className="flex flex-wrap items-center gap-3 font-serif text-2xl text-white sm:text-3xl">
              {links.pending}
              <span className="rounded-full bg-[color:var(--nsg-accent)] px-3 py-1 font-sans text-sm font-semibold text-[color:var(--nsg-background)]">
                {incoming.length}
              </span>
            </h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {incoming.map((connection) => (
                <li key={connection.id} id={`request-${connection.id}`} className={cardClassName}>
                  <ViewedFamilyActivity connectedLives notificationId={notifications.find((notification) =>
                    notification.type === "connected_lives_request" && notification.entityId === connection.id && !notification.readAt)?.id ?? null}>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">
                    ❤️ {text.connectionRequest}
                  </p>
                  <h3 className="mt-2 break-words font-serif text-xl text-white">
                    {connection.displayName}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-300">
                    {text.requestBody(connection.displayName)}
                  </p>
                  <ConnectionResponse requestId={connection.id} language={user.preferredLanguage} />
                  </ViewedFamilyActivity>
                </li>
              ))}
            </ul>
          </section>
        )}
        <InvitationManager invitations={invitations} hasCompleted={invitationHistoryRows[0]?.hasCompleted === true} language={user.preferredLanguage} />
        <ConnectedLivesDirectory connections={connected} viewerId={user.id} language={user.preferredLanguage} />

        <section className="mt-10" aria-labelledby="future-heading">
          <h2 id="future-heading" className="font-serif text-2xl text-white sm:text-3xl">{text.futureHeading}</h2>
          <p className="mt-3 text-sm text-slate-400">{text.futureDescription}</p>
          {futureMakers.length ? <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {futureMakers.map((maker) => <li key={maker.id} className={cardClassName}>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">{text.futureMaker}</p>
              <h3 className="mt-2 break-words font-serif text-xl text-white">{maker.name}</h3>
              <p className="mt-2 text-sm text-slate-300">{maker.relationship} · {maker.status === "awaiting-claim" ? text.awaitingClaim : maker.status === "claimed" ? text.claimed : maker.status}</p>
              <Link href={`/future-moment-maker/${encodeURIComponent(maker.id)}`} className="mt-4 inline-flex min-h-11 items-center rounded-full border border-[color:var(--nsg-accent)]/50 px-5 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10">{text.viewRecord}</Link>
            </li>)}
          </ul> : <p className="mt-5 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-sm text-slate-400">{text.futureEmpty}</p>}
        </section>

        <section className="mt-10" aria-labelledby="activity-heading">
          <h2
            id="activity-heading"
            className="font-serif text-2xl text-white sm:text-3xl"
          >
            {text.notificationsHeading}
          </h2>
          {notifications.length ? (
            <ul className="mt-5 space-y-3">
              {notifications.map((notification) => (
                <li
                  key={notification.id}
                  id={`notification-${notification.id}`}
                  className={`${cardClassName} ${notification.readAt ? "opacity-75" : "border-[color:var(--nsg-accent)]/30"}`}
                >
                  <ViewedFamilyActivity connectedLives notificationId={notification.readAt ? null : notification.id}>
                  <p className="text-sm leading-6 text-slate-200">
                    {notification.type === "connected_lives_request"
                      ? notification.actorName ? text.notificationRequest(notification.actorName) : text.notificationRequestUnknown
                      : notification.type === "connected_lives_accepted"
                        ? notification.actorName ? text.notificationAccepted(notification.actorName) : text.notificationAcceptedUnknown
                        : text.notificationDeclined}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    {notification.type === "connected_lives_request"
                      ? text.notificationRequestType
                      : notification.type === "connected_lives_accepted"
                        ? text.notificationAcceptedType
                        : text.notificationDeclinedType}
                  </p>
                  </ViewedFamilyActivity>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-slate-400">
              {text.notificationsEmpty}
            </p>
          )}
        </section>

        <section className="mt-10" aria-labelledby="sent-heading">
          <h2
            id="sent-heading"
            className="font-serif text-2xl text-white sm:text-3xl"
          >
            {text.requestsSent}
          </h2>
          {sent.length ? (
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {sent.map((connection) => (
                <li key={connection.id} className={cardClassName}>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                    {text.requestSent}
                  </p>
                  <h3 className="mt-2 font-serif text-xl text-white">
                    {connection.displayName}
                  </h3>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-slate-400">
              {text.noSentRequests}
            </p>
          )}
        </section>

        {declined.length > 0 && (
          <section className="mt-10" aria-labelledby="past-heading">
            <h2 id="past-heading" className="font-serif text-2xl text-white">
              {text.pastRequests}
            </h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {declined.map((connection) => (
                <li key={connection.id} className={cardClassName}>
                  <h3 className="font-serif text-lg text-white">
                    {connection.displayName}
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">{text.requestDeclined}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

      </div>
    </main>
  );
}
