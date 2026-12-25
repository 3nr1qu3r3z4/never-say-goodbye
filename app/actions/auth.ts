"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { createSession, deleteCurrentSession } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { hashSecret, verifySecret } from "@/lib/password";
import { emailPattern, usernamePattern } from "@/lib/account-validation";
import { attributeSignup } from "@/lib/site-analytics";
import { getUserStartPage } from "@/lib/start-page";
import { validCalendarDate } from "@/lib/family-calendar";
import { getGuestLanguage } from "@/lib/request-language";
import { authMessages } from "@/lib/locales/auth";
import { defaultLegacyTreeName } from "@/lib/locales/legacy-tree";
import { getConnectedLivesInvitationFromCookie, linkConnectedLivesInvitationToUser } from "@/lib/connected-lives-invitations";
import { connectedLivesInvitationMessages } from "@/lib/locales/connected-lives-invitation";
import { loginFailureDetails } from "@/lib/login-diagnostics";

export type AuthFormState = { error?: string };

const memberships = ["legacy-forever"] as const;
const displayStyles = ["full-name", "first-last", "custom"] as const;
const discoverabilityOptions = ["private", "searchable", "public"] as const;

function value(formData: FormData, key: string) {
  const field = formData.get(key);
  return typeof field === "string" ? field.trim() : "";
}

export async function signupAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const preferredLanguage = await getGuestLanguage();
  const errors = authMessages[preferredLanguage].errors;
  const invitationMessages = connectedLivesInvitationMessages[preferredLanguage];
  const firstName = value(formData, "firstName");
  const middleName = value(formData, "middleName");
  const lastName = value(formData, "lastName");
  const email = value(formData, "email").toLowerCase();
  const username = value(formData, "username").toLowerCase();
  const password = formData.get("password");
  const confirmPassword = formData.get("confirmPassword");
  const displayStyle = value(formData, "displayStyle");
  const customDisplayName = value(formData, "customDisplayName");
  const membership = value(formData, "membership");
  const discoverability = value(formData, "discoverability");
  const birthDate = value(formData, "birthDate");
  const invitation = await getConnectedLivesInvitationFromCookie();

  if (invitation) {
    const activeStatus = ["pending", "signed_up"].includes(invitation.status) ||
      (invitation.status === "expired" && invitation.emailStatus === "sending");
    if (invitation.inviteeEmailNormalized !== email) {
      return { error: invitationMessages.invitationSignupEmail };
    }
    const invitationExpiry = Date.parse(invitation.expiresAt);
    if (!activeStatus || !Number.isFinite(invitationExpiry) || invitationExpiry <= Date.now()) {
      return { error: invitationMessages.invitationResendNeeded };
    }
  }

  if (birthDate && (!validCalendarDate(birthDate) || Number(birthDate.slice(0, 4)) < 1000)) {
    return { error: errors.birthday };
  }

  if (
    firstName.length < 1 ||
    firstName.length > 80 ||
    lastName.length < 1 ||
    lastName.length > 80 ||
    middleName.length > 80
  ) {
    return { error: errors.name };
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    return { error: errors.email };
  }
  if (!usernamePattern.test(username)) {
    return { error: errors.username };
  }
  if (
    typeof password !== "string" ||
    typeof confirmPassword !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    return { error: errors.password };
  }
  if (password !== confirmPassword) {
    return { error: errors.passwordMismatch };
  }
  if (!displayStyles.includes(displayStyle as (typeof displayStyles)[number])) {
    return { error: errors.displayStyle };
  }
  if (!memberships.includes(membership as (typeof memberships)[number])) {
    return { error: errors.membership };
  }
  if (
    !discoverabilityOptions.includes(
      discoverability as (typeof discoverabilityOptions)[number],
    )
  ) {
    return { error: errors.discoverability };
  }
  if (formData.get("terms") !== "on" || formData.get("visibilityAcknowledgment") !== "on") {
    return { error: errors.agreements };
  }

  const selectedStyle = displayStyle as (typeof displayStyles)[number];
  const displayName =
    selectedStyle === "custom"
      ? customDisplayName
      : selectedStyle === "first-last"
        ? `${firstName} ${lastName}`
        : [firstName, middleName, lastName].filter(Boolean).join(" ");
  if (!displayName || displayName.length > 120) {
    return { error: errors.displayName };
  }

  const userId = randomUUID();
  const treeId = randomUUID();
  const now = new Date().toISOString();

  try {
    const sql = getSql();
    const existingUsers =
      await sql`SELECT id FROM users WHERE LOWER(email) = ${email} LIMIT 1`;
    if (existingUsers.length > 0) {
      return { error: errors.existingEmail };
    }
    const passwordHash = await hashSecret(password);
    const statements = [
      sql`
        INSERT INTO users (
          id, email, username, password_hash, first_name, middle_name, last_name,
          display_name, display_style, membership, discoverability, featured,
          birth_date, share_birthday, preferred_language, created_at, updated_at
        ) VALUES (
          ${userId}, ${email}, ${username}, ${passwordHash}, ${firstName}, ${middleName || null},
          ${lastName}, ${displayName}, ${selectedStyle}, ${membership},
          ${discoverability}, ${formData.get("featured") === "on"}, ${birthDate || null}::date, ${Boolean(birthDate)}, ${preferredLanguage},
          ${now}, ${now}
        )
      `,
      sql`
        INSERT INTO beta_access_reviews (user_id, status)
        VALUES (${userId}, 'grandfathered')
      `,
      sql`
        INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
        VALUES (${treeId}, ${userId}, ${defaultLegacyTreeName(displayName, preferredLanguage)}, ${now}, ${now})
      `,
      sql`
        INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
        VALUES (${treeId}, ${userId}, 'owner', ${now})
      `,
    ];
    await sql.transaction(statements);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "23505"
    ) {
      return { error: errors.duplicate };
    }
    console.error("[auth] Registration failed.", { errorType: error instanceof Error ? error.name : "unknown" });
    return { error: errors.signupFailed };
  }

  try {
    if (invitation) {
      await linkConnectedLivesInvitationToUser(userId, email);
    }
    await attributeSignup();
    await createSession(userId);
  } catch (error) {
    console.error("[auth] Registration session failed.", { errorType: error instanceof Error ? error.name : "unknown" });
    return { error: errors.signupSessionFailed };
  }
  redirect(invitation ? "/connected-lives/invitation" : "/dashboard?welcome=1");
}

export async function loginAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const errors = authMessages[await getGuestLanguage()].errors;
  const identifier = value(formData, "identifier").toLowerCase();
  const password = formData.get("password");
  if (
    identifier.length > 254 ||
    (!emailPattern.test(identifier) && !usernamePattern.test(identifier)) ||
    typeof password !== "string" ||
    !password
  ) {
    return { error: errors.loginMissing };
  }

  let startPage: string;
  let operation = "database-configuration";
  try {
    const sql = getSql();
    operation = "lookup-user";
    const [user] = (await sql`
      SELECT id, email, password_hash AS "passwordHash"
      FROM users
      WHERE LOWER(email) = ${identifier} OR LOWER(username) = ${identifier}
      LIMIT 1
    `) as { id: string; email: string; passwordHash: string }[];
    operation = "verify-password";
    if (!user || !(await verifySecret(password, user.passwordHash))) {
      return { error: errors.loginIncorrect };
    }
    operation = "link-invitation";
    const invitationResult = await linkConnectedLivesInvitationToUser(user.id, user.email);
    operation = "load-start-page";
    startPage = invitationResult.status === "none"
      ? await getUserStartPage(user.id, sql)
      : "/connected-lives/invitation";
    operation = "create-session";
    await createSession(user.id, (sessionOperation) => { operation = sessionOperation; });
  } catch (error) {
    console.error("[auth] Sign-in failed.", { operation, ...loginFailureDetails(error) });
    return { error: errors.loginFailed };
  }
  redirect(startPage);
}

export async function logoutAction() {
  await deleteCurrentSession();
  redirect("/");
}
