import { getCustomerSession } from "@/app/lib/auth";
import { clientAction, clientVideo } from "@/app/lib/videos";
import { json, fail, readJson, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// Customer steps on one of their own videos: { action: "approve" | "changes" | "cancel" | "refund", note?, method?, details?, reason? }
export async function POST(req, { params }) {
    const session = await getCustomerSession(req.headers);
    if (!session) return fail(401, "Please log in again.");
    try {
        const { id } = await params;
        const { action, note, method, details, reason } = await readJson(req);
        const video = await clientAction(session.user, id, String(action || ""), { note, method, details, reason });
        return json({ video: clientVideo(video) });
    } catch (err) {
        return videoError(err, "POST /api/dashboard/videos/[id]");
    }
}
