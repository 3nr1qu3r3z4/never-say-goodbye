"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { emailPattern } from "@/lib/account-validation";
import { connectionPairKey } from "@/lib/connected-lives";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { clearConnectedLivesInvitationToken, connectedLivesInvitationCookieName, findConnectedLivesInvitationByToken, hashConnectedLivesInvitationToken, linkConnectedLivesInvitationToUser, setConnectedLivesInvitationToken, type ConnectedLivesInvitation } from "@/lib/connected-lives-invitations";
import { getSql } from "@/lib/db";
import { sendConnectedLivesInvitationEmail } from "@/lib/connected-lives-invitation-email";
import { connectedLivesInvitationMessages } from "@/lib/locales/connected-lives-invitation";
import { getGuestLanguage } from "@/lib/request-language";

const invitationDurationMs = 14 * 24 * 60 * 60 * 1000;
const inviterSendLimit = 10;
const inviteeSendLimit = 5;

export type InvitationActionState = {
  error?: string;
  message?: string;
};

function refreshInvitationViews() {
  revalidatePath("/connected-lives");
  revalidatePath("/dashboard");
}

export async function clearConnectedLivesInvitationHistory(): Promise<InvitationActionState> {
  const user = await requireUser();
  const messages = connectedLivesInvitationMessages[user.preferredLanguage];
  try {
    await getSql()`
      UPDATE connected_lives_invitations
      SET history_cleared_at = CURRENT_TIMESTAMP
      WHERE inviter_user_id = ${user.id}
        AND status IN ('accepted', 'declined', 'cancelled')
        AND history_cleared_at IS NULL
    `;
  } catch (error) {
    console.error("[connected-lives-invitations] History clearing failed.", {
      errorType: error instanceof Error ? error.name : "unknown",
    });
    return { error: messages.clearHistoryFailed };
  }
  refreshInvitationViews();
  return { message: messages.historyCleared };
}

function cleanMessage(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

async function reserveInvitationSend(
  invitationId: string,
  inviterUserId: string,
  email: string,
  tokenHash: string,
  expiresAt: string,
) {
  const sendId = randomUUID();
  const [reservation] = (await getSql()`
    WITH locks AS MATERIALIZED (
      SELECT
        pg_advisory_xact_lock(hashtext('connected-lives-invitation-sender'), hashtext(${inviterUserId})) AS sender_lock,
        pg_advisory_xact_lock(hashtext('connected-lives-invitation-recipient'), hashtext(${email})) AS recipient_lock
    ),
    counts AS MATERIALIZED (
      SELECT
        (SELECT COUNT(*)::integer FROM connected_lives_invitation_sends
          WHERE inviter_user_id = ${inviterUserId}
            AND created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') AS "senderCount",
        (SELECT COUNT(*)::integer
          FROM connected_lives_invitation_sends AS send
          JOIN connected_lives_invitations AS invitation ON invitation.id = send.invitation_id
          WHERE invitation.invitee_email_normalized = ${email}
            AND send.created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') AS "recipientCount",
        (SELECT COUNT(*)::integer FROM connected_lives_invitation_sends
          WHERE invitation_id = ${invitationId}
            AND created_at >= CURRENT_TIMESTAMP - INTERVAL '1 minute') AS "recentInvitationCount"
      FROM locks
    ),
    reserved AS (
      INSERT INTO connected_lives_invitation_sends (
        id, invitation_id, inviter_user_id, token_hash, expires_at, status
      )
      SELECT ${sendId}, ${invitationId}, ${inviterUserId}, ${tokenHash}, ${expiresAt}::timestamptz, 'sending'
      FROM counts
      WHERE "senderCount" < ${inviterSendLimit}
        AND "recipientCount" < ${inviteeSendLimit}
        AND "recentInvitationCount" = 0
      RETURNING id
    )
    SELECT counts."senderCount", counts."recipientCount", counts."recentInvitationCount",
           reserved.id AS "sendId"
    FROM counts LEFT JOIN reserved ON TRUE
  `) as {
    senderCount: number;
    recipientCount: number;
    recentInvitationCount: number;
    sendId: string | null;
  }[];
  return reservation;
}

async function sendReservedInvitation(
  invitationId: string,
  sendId: string,
  token: string,
  expiresAt: string,
  recipientEmail: string,
  inviterName: string,
  personalMessage: string | null,
  language: "en" | "es",
) {
  const sql = getSql();
  await sql`UPDATE connected_lives_invitations
    SET email_status = 'sending', updated_at = CURRENT_TIMESTAMP
    WHERE id = ${invitationId} AND status IN ('pending', 'signed_up', 'expired')`;

  try {
    await sendConnectedLivesInvitationEmail(
      recipientEmail,
      inviterName,
      personalMessage,
      token,
      language,
    );
  } catch (error) {
    console.error("[connected-lives-invitations] Email send failed.", {
      errorType: error instanceof Error ? error.name : "unknown",
    });
    await sql.transaction([
      sql`UPDATE connected_lives_invitation_sends
          SET status = 'failed'
          WHERE id = ${sendId} AND status = 'sending'`,
      sql`UPDATE connected_lives_invitations
          SET email_status = 'failed', updated_at = CURRENT_TIMESTAMP
          WHERE id = ${invitationId} AND status IN ('pending', 'signed_up', 'expired')`,
    ]);
    return false;
  }

  const sentAt = new Date().toISOString();
  await sql.transaction([
    sql`UPDATE connected_lives_invitation_sends
        SET status = 'sent', sent_at = ${sentAt}::timestamptz
        WHERE id = ${sendId} AND status = 'sending'`,
    sql`UPDATE connected_lives_invitations
        SET token_hash = ${hashConnectedLivesInvitationToken(token)},
            status = CASE WHEN recipient_user_id IS NULL THEN 'pending' ELSE 'signed_up' END,
            email_status = 'sent',
            sent_at = COALESCE(sent_at, ${sentAt}::timestamptz),
            last_sent_at = ${sentAt}::timestamptz,
            send_count = send_count + 1,
            expires_at = ${expiresAt}::timestamptz,
            updated_at = ${sentAt}::timestamptz
        WHERE id = ${invitationId}
          AND status IN ('pending', 'signed_up', 'expired')`,
  ]);
  return true;
}

export async function createConnectedLivesInvitation(
  _previousState: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  const user = await requireUser();
  const messages = connectedLivesInvitationMessages[user.preferredLanguage];
  const rawEmail = formData.get("email");
  const email = typeof rawEmail === "string" ? rawEmail.trim() : "";
  const normalizedEmail = email.toLowerCase();
  const personalMessage = cleanMessage(formData.get("personalMessage"));

  if (email.length > 254 || !emailPattern.test(email)) {
    return { error: messages.inviteEmailInvalid };
  }
  if (normalizedEmail === user.email.trim().toLowerCase()) {
    return { error: messages.inviteSelf };
  }
  if (personalMessage.length > 500) {
    return { error: messages.inviteMessageTooLong };
  }

  const sql = getSql();
  await sql`
    UPDATE connected_lives_invitations
    SET status = 'expired', updated_at = CURRENT_TIMESTAMP
    WHERE inviter_user_id = ${user.id}
      AND invitee_email_normalized = ${normalizedEmail}
      AND status IN ('pending', 'signed_up')
      AND expires_at <= CURRENT_TIMESTAMP
  `;
  const [existingInvitation] = (await sql`
    SELECT id FROM connected_lives_invitations
    WHERE inviter_user_id = ${user.id}
      AND invitee_email_normalized = ${normalizedEmail}
      AND status IN ('pending', 'signed_up')
      AND expires_at > CURRENT_TIMESTAMP
    LIMIT 1
  `) as { id: string }[];
  if (existingInvitation) return { error: messages.activeInvitationExists };

  const [existingConnection] = (await sql`
    SELECT connection.id
    FROM users AS recipient
    JOIN connected_lives AS connection
      ON ((connection.owner_user_id = ${user.id} AND connection.connected_user_id = recipient.id)
       OR (connection.owner_user_id = recipient.id AND connection.connected_user_id = ${user.id}))
    WHERE LOWER(recipient.email) = ${normalizedEmail}
      AND connection.status = 'accepted'
    LIMIT 1
  `) as { id: string }[];
  if (existingConnection) return { error: messages.alreadyConnected };

  const invitationId = randomUUID();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashConnectedLivesInvitationToken(token);
  const expiresAt = new Date(Date.now() + invitationDurationMs).toISOString();
  const inserted = await sql`
    INSERT INTO connected_lives_invitations (
      id, inviter_user_id, invitee_email, invitee_email_normalized,
      personal_message, token_hash, status, expires_at
    ) VALUES (
      ${invitationId}, ${user.id}, ${email}, ${normalizedEmail},
      ${personalMessage || null}, ${tokenHash}, 'pending', ${expiresAt}::timestamptz
    )
    ON CONFLICT DO NOTHING
    RETURNING id
  `;
  if (!inserted.length) return { error: messages.activeInvitationExists };

  const reservation = await reserveInvitationSend(
    invitationId,
    user.id,
    normalizedEmail,
    tokenHash,
    expiresAt,
  );
  if (!reservation?.sendId) {
    await sql`
      UPDATE connected_lives_invitations SET email_status = 'failed', updated_at = CURRENT_TIMESTAMP
      WHERE id = ${invitationId} AND status = 'pending'
    `;
    refreshInvitationViews();
    return { error: messages.inviteRateLimited };
  }

  const sent = await sendReservedInvitation(
    invitationId,
    reservation.sendId,
    token,
    expiresAt,
    email,
    user.displayName,
    personalMessage || null,
    user.preferredLanguage,
  );
  refreshInvitationViews();
  return sent
    ? { message: messages.invitationSent }
    : { error: messages.inviteSendFailed };
}

export async function resendConnectedLivesInvitation(
  _previousState: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  const user = await requireUser();
  const messages = connectedLivesInvitationMessages[user.preferredLanguage];
  const invitationId = formData.get("invitationId");
  if (typeof invitationId !== "string" || !invitationId || invitationId.length > 200) {
    return { error: messages.invitationUnavailable };
  }
  const [invitation] = (await getSql()`
    SELECT invitee_email AS "inviteeEmail",
           invitee_email_normalized AS "inviteeEmailNormalized",
           personal_message AS "personalMessage",
           recipient_user_id AS "recipientUserId",
           status
    FROM connected_lives_invitations
    WHERE id = ${invitationId} AND inviter_user_id = ${user.id}
    LIMIT 1
  `) as {
    inviteeEmail: string;
    inviteeEmailNormalized: string;
    personalMessage: string | null;
    recipientUserId: string | null;
    status: ConnectedLivesInvitation["status"];
  }[];
  if (!invitation || !["pending", "signed_up", "expired"].includes(invitation.status)) {
    return { error: messages.invitationUnavailable };
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashConnectedLivesInvitationToken(token);
  const expiresAt = new Date(Date.now() + invitationDurationMs).toISOString();
  const reservation = await reserveInvitationSend(
    invitationId,
    user.id,
    invitation.inviteeEmailNormalized,
    tokenHash,
    expiresAt,
  );
  if (!reservation?.sendId) return { error: messages.inviteRateLimited };

  const sent = await sendReservedInvitation(
    invitationId,
    reservation.sendId,
    token,
    expiresAt,
    invitation.inviteeEmail,
    user.displayName,
    invitation.personalMessage,
    user.preferredLanguage,
  );
  refreshInvitationViews();
  return sent
    ? { message: messages.invitationUpdated }
    : { error: messages.inviteSendFailed };
}

export async function cancelConnectedLivesInvitation(
  _previousState: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  const user = await requireUser();
  const messages = connectedLivesInvitationMessages[user.preferredLanguage];
  const invitationId = formData.get("invitationId");
  if (typeof invitationId !== "string" || !invitationId || invitationId.length > 200) {
    return { error: messages.invitationUnavailable };
  }
  const rows = await getSql()`
    UPDATE connected_lives_invitations
    SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE id = ${invitationId}
      AND inviter_user_id = ${user.id}
      AND status IN ('pending', 'signed_up', 'expired')
    RETURNING id
  `;
  if (!rows.length) return { error: messages.invitationUnavailable };
  refreshInvitationViews();
  return { message: messages.invitationUpdated };
}

export async function captureConnectedLivesInvitation(
  token: string,
): Promise<{ redirectTo?: string; error?: string }> {
  const user = await getCurrentUser();
  const language = user?.preferredLanguage ?? await getGuestLanguage();
  const messages = connectedLivesInvitationMessages[language];
  if (typeof token !== "string" || token.length !== 43) {
    return { error: messages.invitationLinkInvalid };
  }
  const invitation = await findConnectedLivesInvitationByToken(token);
  if (!invitation) return { error: messages.invitationLinkInvalid };
  const pendingResend = invitation.emailStatus === "sending";
  if (
    !["pending", "signed_up"].includes(invitation.status) &&
    !(invitation.status === "expired" && pendingResend)
  ) {
    return {
      error: invitation.status === "cancelled"
        ? messages.invitationCancelled
        : messages.invitationAlreadyHandled,
    };
  }
  const expiresAt = Date.parse(invitation.expiresAt);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    await getSql()`
      UPDATE connected_lives_invitations
      SET status = 'expired', updated_at = CURRENT_TIMESTAMP
      WHERE id = ${invitation.id}
        AND status IN ('pending', 'signed_up')
        AND expires_at <= CURRENT_TIMESTAMP
    `;
    return { error: messages.invitationExpired };
  }

  await setConnectedLivesInvitationToken(token, invitation.expiresAt);
  if (user) {
    await linkConnectedLivesInvitationToUser(user.id, user.email);
    return { redirectTo: "/connected-lives/invitation" };
  }

  const [existingUser] = (await getSql()`
    SELECT id FROM users WHERE LOWER(email) = ${invitation.inviteeEmailNormalized} LIMIT 1
  `) as { id: string }[];
  return { redirectTo: existingUser ? "/login" : "/signup" };
}

export async function respondToConnectedLivesInvitation(
  _previousState: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  const user = await requireUser();
  const messages = connectedLivesInvitationMessages[user.preferredLanguage];
  const response = formData.get("response");
  if (response !== "accept" && response !== "decline") {
    return { error: messages.invitationUnavailable };
  }
  const token = await getCookieInvitationToken();
  if (!token) return { error: messages.invitationLinkInvalid };
  const invitation = await findConnectedLivesInvitationByToken(token);
  if (
    !invitation ||
    invitation.status !== "signed_up" ||
    invitation.recipientUserId !== user.id ||
    invitation.inviteeEmailNormalized !== user.email.trim().toLowerCase()
  ) {
    return { error: messages.invitationUnavailable };
  }
  if (Date.parse(invitation.expiresAt) <= Date.now()) {
    await getSql()`
      UPDATE connected_lives_invitations
      SET status = 'expired', updated_at = CURRENT_TIMESTAMP
      WHERE id = ${invitation.id} AND status = 'signed_up'
        AND expires_at <= CURRENT_TIMESTAMP
    `;
    await clearConnectedLivesInvitationToken();
    return { error: messages.invitationExpired };
  }

  const tokenHash = hashConnectedLivesInvitationToken(token);
  const now = new Date().toISOString();
  if (response === "decline") {
    const rows = await getSql()`
      UPDATE connected_lives_invitations
      SET status = 'declined', declined_at = ${now}::timestamptz, updated_at = ${now}::timestamptz
      WHERE id = ${invitation.id}
        AND status = 'signed_up'
        AND recipient_user_id = ${user.id}
        AND token_hash = ${tokenHash}
        AND expires_at > CURRENT_TIMESTAMP
      RETURNING id
    `;
    if (!rows.length) return { error: messages.invitationUnavailable };
    await clearConnectedLivesInvitationToken();
    refreshInvitationViews();
    redirect("/connected-lives?invitation=declined");
  }

  const connectionId = randomUUID();
  const notificationId = randomUUID();
  const pairKey = connectionPairKey(invitation.inviterUserId, user.id);
  const rows = await getSql()`
    WITH valid_invitation AS MATERIALIZED (
      SELECT id, inviter_user_id
      FROM connected_lives_invitations
      WHERE id = ${invitation.id}
        AND status = 'signed_up'
        AND recipient_user_id = ${user.id}
        AND token_hash = ${tokenHash}
        AND expires_at > CURRENT_TIMESTAMP
      FOR UPDATE
    ),
    pair_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(hashtext(${pairKey}))
    ),
    existing AS MATERIALIZED (
      SELECT connection.id, connection.status
      FROM connected_lives AS connection, pair_lock, valid_invitation
      WHERE (connection.owner_user_id = ${invitation.inviterUserId}
             AND connection.connected_user_id = ${user.id})
         OR (connection.owner_user_id = ${user.id}
             AND connection.connected_user_id = ${invitation.inviterUserId})
      ORDER BY (connection.status = 'accepted') DESC, (connection.status = 'pending') DESC
      LIMIT 1
      FOR UPDATE OF connection
    ),
    updated AS (
      UPDATE connected_lives AS connection
      SET owner_user_id = ${invitation.inviterUserId},
          connected_user_id = ${user.id},
          display_name = ${user.displayName},
          relationship = 'Connected Life',
          relationship_type = NULL,
          relationship_subject_user_id = NULL,
          accepted_at = ${now}::timestamptz,
          status = 'accepted',
          updated_at = ${now}
      WHERE connection.id = (SELECT id FROM existing WHERE status IN ('pending', 'declined'))
      RETURNING connection.id
    ),
    inserted AS (
      INSERT INTO connected_lives (
        id, owner_user_id, connected_user_id, display_name, relationship,
        relationship_type, relationship_subject_user_id, accepted_at, status,
        created_at, updated_at
      )
      SELECT ${connectionId}, ${invitation.inviterUserId}, ${user.id}, ${user.displayName},
             'Connected Life', NULL, NULL, ${now}::timestamptz, 'accepted', ${now}, ${now}
      FROM valid_invitation
      WHERE NOT EXISTS (SELECT 1 FROM existing)
      RETURNING id
    ),
    resolved AS (
      SELECT id FROM updated
      UNION ALL SELECT id FROM inserted
      UNION ALL SELECT id FROM existing WHERE status = 'accepted'
    ),
    accepted AS (
      UPDATE connected_lives_invitations AS invitation
      SET status = 'accepted',
          connection_id = resolved.id,
          accepted_at = ${now}::timestamptz,
          updated_at = ${now}::timestamptz
      FROM resolved
      WHERE invitation.id = ${invitation.id}
        AND invitation.status = 'signed_up'
        AND invitation.recipient_user_id = ${user.id}
        AND invitation.token_hash = ${tokenHash}
        AND invitation.expires_at > CURRENT_TIMESTAMP
      RETURNING invitation.id, resolved.id AS "connectionId", invitation.inviter_user_id AS "inviterId"
    ),
    accepted_notification AS (
      INSERT INTO notifications (
        id, recipient_user_id, actor_user_id, type, related_entity_type,
        related_entity_id, message, created_at, updated_at
      )
      SELECT ${notificationId}, accepted."inviterId", ${user.id},
             'connected_lives_accepted', 'connected_lives', accepted."connectionId",
             CASE WHEN inviter.preferred_language = 'es'
               THEN ${`${user.displayName} aceptó tu invitación para conectar.`}
               ELSE ${`${user.displayName} accepted your invitation to connect.`}
             END,
             ${now}, ${now}
      FROM accepted
      JOIN users AS inviter ON inviter.id = accepted."inviterId"
      WHERE EXISTS (SELECT 1 FROM inserted) OR EXISTS (SELECT 1 FROM updated)
      ON CONFLICT (recipient_user_id, type, related_entity_type, related_entity_id)
      DO UPDATE SET
        id = EXCLUDED.id,
        actor_user_id = EXCLUDED.actor_user_id,
        message = EXCLUDED.message,
        read_at = NULL,
        created_at = EXCLUDED.created_at,
        updated_at = EXCLUDED.updated_at
      RETURNING id
    )
    SELECT accepted.id FROM accepted
  ` as { id: string }[];
  if (!rows.length) return { error: messages.invitationUnavailable };

  await clearConnectedLivesInvitationToken();
  refreshInvitationViews();
  redirect("/connected-lives?invitation=accepted");
}

async function getCookieInvitationToken() {
  const cookieStore = await cookies();
  return cookieStore.get(connectedLivesInvitationCookieName)?.value ?? null;
}
