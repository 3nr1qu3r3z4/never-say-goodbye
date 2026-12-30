export function isTreeIdentityConflict(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  return (error.code === "23505" && "message" in error && typeof error.message === "string" &&
      error.message.includes("Account is already represented in this tree")) ||
    (error.code === "23514" && "constraint" in error && error.constraint === "connected_lives_tree_identity_slots_check");
}
