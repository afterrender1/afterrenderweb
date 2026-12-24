import { getEditorSession } from "@/app/lib/auth";
import { countDeliveredThisMonth, editorVideo, listEditorVideos } from "@/app/lib/videos";
import { json, fail, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// Videos assigned to the signed-in editor (client name and email only, no billing)
export async function GET(req) {
    const session = await getEditorSession(req.headers);
    if (!session) return fail(401, "Please log in again.");
    try {
        const [videos, deliveredThisMonth] = await Promise.all([listEditorVideos(session.user.id), countDeliveredThisMonth({ editorId: String(session.user.id) })]);
        return json({ videos: videos.map(editorVideo), deliveredThisMonth, editor: { name: session.user.name || "", email: session.user.email } });
    } catch (err) {
        return videoError(err, "GET /api/editor/work");
    }
}
