import { getEditorSession } from "@/app/lib/auth";
import { editorVideo, listDeliveredHistory } from "@/app/lib/videos";
import { json, fail, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// The signed-in editor's delivered videos, newest first, 25 at a time.
// ?month=YYYY-MM (US Eastern) · ?client=<client email> · ?before=<cursor from the last page>
export async function GET(req) {
    const session = await getEditorSession(req.headers);
    if (!session) return fail(401, "Please log in again.");
    try {
        const params = req.nextUrl.searchParams;
        const scope = { editorId: String(session.user.id) };
        const client = String(params.get("client") || "").trim().toLowerCase().slice(0, 320);
        if (client) scope.clientEmail = client;
        const { items, next } = await listDeliveredHistory(scope, { month: params.get("month"), before: params.get("before"), limit: 25 });
        return json({ videos: items.map(editorVideo), next });
    } catch (err) {
        return videoError(err, "GET /api/editor/work/history");
    }
}
