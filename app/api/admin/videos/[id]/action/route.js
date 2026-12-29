import { getAdminSession, isAdminRequest } from "@/app/lib/adminAuth";
import { adminVideo, adminVideoAction } from "@/app/lib/videos";
import { json, fail, readJson, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// The admin works a video like its editor, assigned or not:
// { action: "start" | "deliver" | "undo" | "complete", link?, note? } ("complete" = mark a video in review delivered)
export async function POST(req, { params }) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        const { action, link, note } = await readJson(req);
        const admin = await getAdminSession(req.headers);
        const video = await adminVideoAction(admin?.user, id, String(action || ""), { link, note });
        return json({ video: adminVideo(video) });
    } catch (err) {
        return videoError(err, "POST /api/admin/videos/[id]/action");
    }
}
