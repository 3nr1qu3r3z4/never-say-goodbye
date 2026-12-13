import "server-only";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { getSql } from "@/lib/db";

export const connectedLivesInvitationCookieName = "nsg_connected_lives_invitation";
export const connectedLivesInvitationTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export type ConnectedLivesInvitation = {
  id: string;
  inviterUserId: string;
  inviterName: string;
  inviteeEmail: string;
  inviteeEmailNormalized: string;
  personalMessage: string | null;
  status: "pending" | "signed_up" | "accepted" | "declined" | "expired" | "cancelled";
  emailStatus: "not_sent" | "sending" | "sent" | "failed";
  recipientUserId: string | null;
  connectionId: string | null;
  expiresAt: string;
};

export function hashConnectedLivesInvitationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getConnectedLivesInvitationToken() {
  const cookieStore = await cookies();
  const token = cookieStore.get(connectedLivesInvitationCookieName)?.value ?? null;
  return token && connectedLivesInvitationTokenPattern.test(token) ? token : null;
}

export async function setConnectedLivesInvitationToken(token: string, expiresAt: string) {
  const cookieStore = await cookies();
  cookieStore.set(connectedLivesInvitationCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function clearConnectedLivesInvitationToken() {
  const cookieStore = await cookies();
  cookieStore.delete(connectedLivesInvitationCookieName);
}

export async function findConnectedLivesInvitationByToken(token: string): Promise<ConnectedLivesInvitation | null> {
  if (typeof token !== "string" || !connectedLivesInvitationTokenPattern.test(token)) return null;
  const tokenHash = hashConnectedLivesInvitationToken(token);
  const [invitation] = (await getSql()`
    SELECT invitation.id,
           invitation.inviter_user_id AS "inviterUserId",
           COALESCE(NULLIF(BTRIM(inviter.display_name), ''), 'Moment Maker') AS "inviterName",
           invitation.invitee_email AS "inviteeEmail",
           invitation.invitee_email_normalized AS "inviteeEmailNormalized",
           invitation.personal_message AS "personalMessage",
           CASE
             WHEN pending_send.id IS NOT NULL AND pending_send.expires_at > CURRENT_TIMESTAMP
               THEN CASE WHEN invitation.recipient_user_id IS NULL THEN 'pending' ELSE 'signed_up' END
             WHEN invitation.status IN ('pending', 'signed_up')
                  AND invitation.expires_at <= CURRENT_TIMESTAMP
               THEN 'expired'
             ELSE invitation.status
           END AS status,
           invitation.email_status AS "emailStatus",
           invitation.recipient_user_id AS "recipientUserId",
           invitation.connection_id AS "connectionId",
           CASE WHEN pending_send.id IS NOT NULL
             THEN pending_send.expires_at ELSE invitation.expires_at END AS "expiresAt"
    FROM connected_lives_invitations AS invitation
    JOIN users AS inviter ON inviter.id = invitation.inviter_user_id
    LEFT JOIN connected_lives_invitation_sends AS pending_send
      ON pending_send.invitation_id = invitation.id
      AND pending_send.token_hash = ${tokenHash}
      AND pending_send.status = 'sending'
    WHERE invitation.token_hash = ${tokenHash}
       OR pending_send.id IS NOT NULL
    LIMIT 1
  `) as ConnectedLivesInvitation[];
  return invitation ?? null;
}

export async function getConnectedLivesInvitationFromCookie() {
  const token = await getConnectedLivesInvitationToken();
  return token ? findConnectedLivesInvitationByToken(token) : null;
}

export type InvitationLinkResult =
  | { status: "none" | "expired" | "handled" }
  | { status: "wrong_email"; invitation: ConnectedLivesInvitation }
  | { status: "wrong_account"; invitation: ConnectedLivesInvitation }
  | { status: "linked"; invitationId: string };

export async function linkConnectedLivesInvitationToUser(
  userId: string,
  email: string,
): Promise<InvitationLinkResult> {
  const token = await getConnectedLivesInvitationToken();
  if (!token) return { status: "none" };
  const invitation = await findConnectedLivesInvitationByToken(token);
  if (!invitation) return { status: "expired" };
  if (["accepted", "declined", "cancelled"].includes(invitation.status)) {
    return { status: "handled" };
  }
  if (invitation.inviteeEmailNormalized !== email.trim().toLowerCase()) {
    return { status: "wrong_email", invitation };
  }
  if (invitation.recipientUserId && invitation.recipientUserId !== userId) {
    return { status: "wrong_account", invitation };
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
    return { status: "expired" };
  }

  const tokenHash = hashConnectedLivesInvitationToken(token);
  const rows = await getSql()`
    UPDATE connected_lives_invitations AS invitation
    SET status = 'signed_up',
        recipient_user_id = ${userId},
        signed_up_at = COALESCE(invitation.signed_up_at, CURRENT_TIMESTAMP),
        token_hash = COALESCE((
          SELECT send.token_hash
          FROM connected_lives_invitation_sends AS send
          WHERE send.invitation_id = invitation.id
            AND send.token_hash = ${tokenHash}
            AND send.status = 'sending'
          LIMIT 1
        ), invitation.token_hash),
        expires_at = GREATEST(invitation.expires_at, COALESCE((
          SELECT send.expires_at
          FROM connected_lives_invitation_sends AS send
          WHERE send.invitation_id = invitation.id
            AND send.token_hash = ${tokenHash}
            AND send.status = 'sending'
          LIMIT 1
        ), invitation.expires_at)),
        updated_at = CURRENT_TIMESTAMP
    WHERE invitation.id = ${invitation.id}
      AND invitation.invitee_email_normalized = ${email.trim().toLowerCase()}
      AND invitation.status IN ('pending', 'signed_up', 'expired')
      AND (invitation.recipient_user_id IS NULL OR invitation.recipient_user_id = ${userId})
      AND (
        (invitation.token_hash = ${tokenHash} AND invitation.expires_at > CURRENT_TIMESTAMP)
        OR EXISTS (
          SELECT 1 FROM connected_lives_invitation_sends AS send
          WHERE send.invitation_id = invitation.id
            AND send.token_hash = ${tokenHash}
            AND send.status = 'sending'
            AND send.expires_at > CURRENT_TIMESTAMP
        )
      )
    RETURNING invitation.id
  ` as { id: string }[];
  return rows.length ? { status: "linked", invitationId: rows[0].id } : { status: "expired" };
}
