import "server-only";

import { NeonDbError } from "@neondatabase/serverless";

const databaseMessages: Record<string, string> = {
  "08001": "Database connection could not be established.",
  "08003": "Database connection is unavailable.",
  "08006": "Database connection failed.",
  "23502": "A required database value is missing.",
  "23503": "A database reference is invalid.",
  "23505": "A database value conflicts with an existing record.",
  "28000": "Database authentication was rejected.",
  "28P01": "Database authentication was rejected.",
  "3D000": "The configured database does not exist.",
  "42501": "Database permission was denied.",
  "42601": "A database query has invalid syntax.",
  "42703": "A required database column does not exist.",
  "42883": "A required database function does not exist or is incompatible.",
  "42P01": "A required database relation does not exist.",
  "57P01": "The database service is shutting down.",
};

const knownColumns = [
  "id", "email", "username", "password_hash", "default_start_page", "last_activity_at",
  "user_id", "token_hash", "expires_at", "created_at", "invitation_id", "recipient_user_id",
  "invitee_email_normalized", "status",
] as const;
const knownRelations = [
  "users", "sessions", "connected_lives_invitations", "connected_lives_invitation_sends",
] as const;
const connectionMessages: Record<string, string> = {
  ECONNREFUSED: "Database connection was refused.",
  ECONNRESET: "Database connection was reset.",
  ENOTFOUND: "Database host could not be resolved.",
  EAI_AGAIN: "Database host lookup temporarily failed.",
  ETIMEDOUT: "Database connection timed out.",
  UND_ERR_CONNECT_TIMEOUT: "Database connection timed out.",
  CERT_HAS_EXPIRED: "Database TLS certificate has expired.",
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: "Database TLS certificate could not be verified.",
};

function connectionMessage(error: NeonDbError): string | null {
  const cause = error.sourceError?.cause;
  if (!cause || typeof cause !== "object" || !("code" in cause) || typeof cause.code !== "string") return null;
  return Object.hasOwn(connectionMessages, cause.code) ? connectionMessages[cause.code] : null;
}

function missingSchemaMessage(error: NeonDbError, sqlState: string | null): string | null {
  if (sqlState === "42703") {
    const column = /^column (?:[a-z_][a-z_0-9]*\.)?"?([a-z_][a-z_0-9]*)"? does not exist$/i.exec(error.message)?.[1];
    const knownColumn = knownColumns.find((candidate) => candidate === column);
    if (knownColumn) return `Required database column ${knownColumn} does not exist.`;
  }
  if (sqlState === "42P01") {
    const relation = /^relation "(?:public\.)?([a-z_][a-z_0-9]*)" does not exist$/i.exec(error.message)?.[1];
    const knownRelation = knownRelations.find((candidate) => candidate === relation);
    if (knownRelation) return `Required database relation ${knownRelation} does not exist.`;
  }
  return null;
}

// Database errors can contain credentials or member data, so only emit vetted descriptions.
export function loginFailureDetails(error: unknown) {
  if (error instanceof NeonDbError) {
    const sqlState = typeof error.code === "string" && /^[0-9A-Z]{5}$/.test(error.code)
      ? error.code : null;
    return {
      errorName: "NeonDbError",
      sqlState,
      message: missingSchemaMessage(error, sqlState) ??
        connectionMessage(error) ??
        (sqlState ? databaseMessages[sqlState] : undefined) ??
        "Database operation failed; details withheld.",
    };
  }
  const knownNames = ["Error", "TypeError", "RangeError", "AbortError", "TimeoutError"] as const;
  const errorName = error instanceof Error
    ? knownNames.find((name) => name === error.name) ?? "Error"
    : "UnknownError";
  return { errorName, sqlState: null, message: "Sign-in operation failed; details withheld." };
}
