import { getEditorSession } from "@/app/lib/auth";
import { editorAction, editorVideo } from "@/app/lib/videos";
import { json, fail, readJson, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// Editor steps on a video assigned to them: { action: "start" | "deliver" | "undo", link?, note? }
export async function POST(req, { params }) {
    const session = await getEditorSession(req.headers);
    if (!session) return fail(401, "Please log in again.");
    try {
        const { id } = await params;
        const { action, link, note } = await readJson(req);
        const video = await editorAction(session.user, id, String(action || ""), { link, note });
        return json({ video: editorVideo(video) });
    } catch (err) {
        return videoError(err, "POST /api/editor/videos/[id]");
    }
}
