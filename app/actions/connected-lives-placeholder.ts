"use server";

import { revalidatePath } from "next/cache";
import { getCurrentSessionHash, requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";

export type PlaceholderReplacementState = { error?: string; success?: boolean };

function validId(value: FormDataEntryValue | null): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 200;
}

export async function keepConnectedLivesPlaceholder(
  _previous: PlaceholderReplacementState,
  form: FormData,
): Promise<PlaceholderReplacementState> {
  const user = await requireUser();
  const es = user.preferredLanguage === "es";
  const connectionId = form.get("connectionId");
  if (!validId(connectionId)) return { error: es ? "La conexión ya no está disponible." : "This connection is no longer available." };
  const rows = await getSql()`
    INSERT INTO connected_lives_placeholder_decisions (actor_user_id, connection_id, decision)
    SELECT ${user.id}, c.id, 'keep_both'
    FROM connected_lives c JOIN users actor ON actor.id = ${user.id} AND actor.account_status = 'active'
    WHERE c.id = ${connectionId} AND c.status = 'accepted'
      AND (c.owner_user_id = actor.id OR c.connected_user_id = actor.id)
    ON CONFLICT (actor_user_id, connection_id) DO NOTHING
    RETURNING connection_id
  `;
  if (!rows.length) return { error: es ? "La conexión ya no está disponible." : "This connection is no longer available." };
  revalidatePath("/connected-lives");
  return { success: true };
}

export async function replaceConnectedLivesPlaceholder(
  _previous: PlaceholderReplacementState,
  form: FormData,
): Promise<PlaceholderReplacementState> {
  const user = await requireUser();
  const es = user.preferredLanguage === "es";
  const connectionId = form.get("connectionId");
  const placeholderId = form.get("placeholderId");
  const unavailable = es
    ? "No se pudo reemplazar este perfil. Es posible que la conexión o el árbol hayan cambiado."
    : "This placeholder could not be replaced. The connection or tree may have changed.";
  if (!validId(connectionId) || !validId(placeholderId)) return { error: unavailable };
  const sessionHash = await getCurrentSessionHash();
  if (!sessionHash) return { error: unavailable };
  try {
    const [result] = await getSql()`
      SELECT decide_connected_lives_placeholder(${user.id}, ${sessionHash}, ${connectionId}, ${placeholderId}, 'replaced') AS status
    ` as { status: string }[];
    if (result?.status === "member_not_in_tree") return { error: es
      ? "Aún no se puede reemplazar este perfil sin cambiar la privacidad del árbol. No se realizó ningún cambio."
      : "This replacement cannot be completed yet without changing tree privacy. No changes were made." };
    if (result && ["permission_conflict", "content_visibility_conflict", "recipient_binding"].includes(result.status)) return { error: es
      ? "Hay contenido o permisos relacionados que deben conservarse antes del reemplazo. No se realizó ningún cambio."
      : "Related content or permissions must be preserved before replacement. No changes were made." };
    if (result?.status === "graph_conflict") return { error: es
      ? "La sustitución entra en conflicto con una relación del árbol. No se realizó ningún cambio."
      : "The replacement conflicts with a tree relationship. No changes were made." };
    if (result?.status !== "replaced") return { error: unavailable };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error &&
        ["23503", "23505", "23514", "P0001"].includes(String(error.code))) {
      return { error: es
        ? "La sustitución entra en conflicto con una relación del árbol. No se realizó ningún cambio."
        : "The replacement conflicts with a tree relationship. No changes were made." };
    }
    throw error;
  }
  revalidatePath("/connected-lives");
  revalidatePath("/legacy-tree");
  return { success: true };
}
