import { isAdminRequest } from "@/app/lib/adminAuth";
import { adminUpdateVideo, adminVideo } from "@/app/lib/videos";
import { json, fail, readJson, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// Admin edits on one video: { dueAt?, editorId?, status?: "cancelled" | "queued" }
export async function PATCH(req, { params }) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        const { dueAt, editorId, status } = await readJson(req);
        const video = await adminUpdateVideo(id, { dueAt, editorId, status });
        return json({ video: adminVideo(video) });
    } catch (err) {
        return videoError(err, "PATCH /api/admin/videos/[id]");
    }
}
