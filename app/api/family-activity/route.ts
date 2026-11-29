import { getCurrentUser } from "@/lib/auth";
import { getUnreadFamilyFeedActivity } from "@/lib/family-activity";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to view family activity." }, { status: 401 });
  const unread = await getUnreadFamilyFeedActivity(user.id);
  return Response.json({
    count: unread.length,
    revision: unread.map((item) => item.id).join(","),
    activity: unread,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
