import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { MAX_MOMENT_VIDEO_BYTES } from "@/lib/moment-video";
import { recordDeletedUpload } from "@/lib/account-deletion-upload";

export async function POST(request: Request) {
  let body: HandleUploadBody;
  try {
    body = await request.json() as HandleUploadBody;
  } catch {
    return new Response("Invalid upload request.", { status: 400 });
  }
  if (body?.type !== "blob.generate-client-token" && body?.type !== "blob.upload-completed") {
    return new Response("Invalid upload request.", { status: 400 });
  }
  const user = body.type === "blob.generate-client-token" ? await getCurrentUser() : null;
  if (body.type === "blob.generate-client-token" && !user) return new Response("Sign in to upload a video.", { status: 401 });

  try {
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname) => {
        if (!user) throw new Error("Sign in to upload a video.");
        const sql = getSql();
        const [video] = await sql`
          SELECT content_type AS "contentType"
          FROM moment_videos
          WHERE pathname = ${pathname} AND user_id = ${user.id}
            AND state = 'pending' AND created_at > CURRENT_TIMESTAMP - INTERVAL '1 hour'
        ` as { contentType: string }[];
        if (!video) throw new Error("This video upload is not available.");
        return {
          allowedContentTypes: [video.contentType],
          maximumSizeInBytes: MAX_MOMENT_VIDEO_BYTES,
          validUntil: Date.now() + 60 * 60 * 1000,
          addRandomSuffix: false,
          allowOverwrite: false,
        };
      },
      onUploadCompleted: async ({ blob }) => {
        await recordDeletedUpload(blob.pathname);
      },
    });
    return Response.json(result);
  } catch (error) {
    console.error("[moment-video-upload] Could not authorize upload.", error);
    return new Response("The video upload could not be processed.", {
      status: body.type === "blob.upload-completed" ? 500 : 400,
    });
  }
}
