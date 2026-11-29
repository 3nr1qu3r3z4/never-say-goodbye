import { getCurrentUser } from "@/lib/auth";
import { getTimeCapsuleActivity } from "@/lib/family-activity";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to view family activity." }, { status: 401 });
  const activity = await getTimeCapsuleActivity(user.id);
  const unread = activity.filter((item) => item.readAt === null);
  return Response.json({
    count: unread.length,
    revision: unread.map((item) => item.id).join(","),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
