import "server-only";

export function momentsForUsEnabled() {
  return process.env.MOMENTS_FOR_US_ENABLED === "true";
}
