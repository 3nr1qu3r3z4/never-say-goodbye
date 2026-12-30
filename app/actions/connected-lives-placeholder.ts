"use server";

import { revalidatePath } from "next/cache";
import { getCurrentSessionHash, requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";

export type PlaceholderReplacementState = { error?: string; success?: boolean };

function validId(value: FormDataEntryValue | null): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 200;
}

async function decidePlaceholder(
  actorId: string, sessionHash: string, connectionId: string, placeholderId: string,
  decision: "keep_both" | "replaced",
): Promise<string | undefined> {
  for (let attempt = 0; ; attempt++) {
    try {
      const [result] = await getSql()`
        SELECT decide_connected_lives_placeholder(${actorId}, ${sessionHash}, ${connectionId}, ${placeholderId}, ${decision}) AS status
      ` as { status: string }[];
      return result?.status;
    } catch (error) {
      if (attempt === 0 && error && typeof error === "object" && "code" in error &&
          (error.code === "40001" || error.code === "40P01")) continue;
      throw error;
    }
  }
}

export async function keepConnectedLivesPlaceholder(
  _previous: PlaceholderReplacementState,
  form: FormData,
): Promise<PlaceholderReplacementState> {
  const user = await requireUser();
  const es = user.preferredLanguage === "es";
  const connectionId = form.get("connectionId");
  const placeholderId = form.get("placeholderId");
  const unavailable = es ? "La conexión ya no está disponible." : "This connection is no longer available.";
  if (!validId(connectionId) || !validId(placeholderId)) return { error: unavailable };
  const sessionHash = await getCurrentSessionHash();
  if (!sessionHash || await decidePlaceholder(user.id, sessionHash, connectionId, placeholderId, "keep_both") !== "kept_both") {
    return { error: unavailable };
  }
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
  const status = await decidePlaceholder(user.id, sessionHash, connectionId, placeholderId, "replaced");
  if (status === "member_already_in_tree" || status === "association_conflict") return { error: es
    ? "Esta persona ya está representada en este árbol o el perfil ya no está disponible. No se realizó ningún cambio."
    : "This person is already represented in this tree, or the placeholder is no longer available. No changes were made." };
  if (status !== "replaced") return { error: unavailable };
  revalidatePath("/connected-lives");
  revalidatePath("/legacy-tree");
  return { success: true };
}
