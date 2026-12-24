import { ObjectId } from "mongodb";
import { isAdminRequest } from "@/app/lib/adminAuth";
import { adminVideo, listDeliveredHistory } from "@/app/lib/videos";
import { json, fail, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// Delivered videos across clients, newest first, 30 at a time.
// ?month=YYYY-MM (US Eastern) · ?editor=<editor id>|none · ?before=<cursor from the last page>
export async function GET(req) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        const params = req.nextUrl.searchParams;
        const editor = params.get("editor") || "all";
        const scope = {};
        if (editor === "none") scope.editorId = null;
        else if (editor !== "all") {
            if (!ObjectId.isValid(editor)) return fail(400, "Unknown editor.");
            scope.editorId = editor;
        }
        const { items, next } = await listDeliveredHistory(scope, { month: params.get("month"), before: params.get("before"), limit: 30 });
        return json({ videos: items.map(adminVideo), next });
    } catch (err) {
        return videoError(err, "GET /api/admin/production/history");
    }
}
