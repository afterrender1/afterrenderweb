import { getCustomerSession } from "@/app/lib/auth";
import { clientVideo, listDeliveredHistory } from "@/app/lib/videos";
import { json, fail, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// The signed-in customer's delivered videos, newest first, 10 at a time (?before=<cursor from the last page>)
export async function GET(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return fail(401, "Please log in again.");
    try {
        const params = req.nextUrl.searchParams;
        const { items, next } = await listDeliveredHistory({ clientId: String(session.user.id) }, { before: params.get("before"), limit: 10 });
        return json({ videos: items.map(clientVideo), next });
    } catch (err) {
        return videoError(err, "GET /api/dashboard/videos/history");
    }
}
