import { getCustomerSession } from "@/app/lib/auth";
import { clientVideo, countDeliveredThisMonth, createVideoRequest, findUser, getClientAccess, listClientVideos } from "@/app/lib/videos";
import { getOnboarding } from "@/app/lib/customer";
import { json, fail, readJson, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

const unauthorized = () => fail(401, "Please log in again.");

// The signed-in customer's videos and what they can request right now
export async function GET(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return unauthorized();
    try {
        const { user } = session;
        const [videos, access, onboarding, me, delivered] = await Promise.all([
            listClientVideos(user),
            getClientAccess(user),
            getOnboarding(user.id),
            findUser(user.id),
            countDeliveredThisMonth({ clientId: String(user.id) }),
        ]);
        const editor = me?.editorId ? await findUser(me.editorId, { name: 1, blocked: 1, role: 1 }) : null;
        return json({
            videos: videos.map(clientVideo),
            access: {
                status: access.status,
                canRequest: access.canRequest,
                formats: access.formats,
                subscriptions: access.subscriptions.map(({ id, name, planId, state, formats }) => ({ id, name, planId, state, formats })),
                packages: access.packages.map(({ id, name, videos, delivered, open, remaining, formats }) => ({ id, name, videos, delivered, open, remaining, formats })),
            },
            onboarded: Boolean(onboarding),
            deliveredThisMonth: delivered,
            editorName: editor && editor.role === "editor" && !editor.blocked ? editor.name || "" : "",
        });
    } catch (err) {
        return videoError(err, "GET /api/dashboard/videos");
    }
}

// New request: one or more videos of one type
export async function POST(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return unauthorized();
    try {
        const created = await createVideoRequest(session.user, await readJson(req));
        return json({ videos: created.map(clientVideo) }, 201);
    } catch (err) {
        return videoError(err, "POST /api/dashboard/videos");
    }
}
