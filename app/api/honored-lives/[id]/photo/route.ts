import { getCurrentUser } from "@/lib/auth";
import { getHonoredLifePhoto } from "@/lib/moments-for-us";
import { validatePhoto } from "@/lib/profile-photo";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Not found.", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const { id } = await params;
  const photoData = await getHonoredLifePhoto(user.id, id);
  if (!photoData) return new Response("Not found.", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const photo = validatePhoto(photoData);
  if (typeof photo !== "string") {
    console.error("[honored-life-photo] Stored photo is invalid.", { id });
    return new Response("Photo is temporarily unavailable.", { status: 500, headers: { "Cache-Control": "private, no-store" } });
  }
  const [header, encoded] = photo.split(",");
  return new Response(new Uint8Array(Buffer.from(encoded, "base64")), {
    headers: {
      "Content-Type": header.slice(5, header.indexOf(";")),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
