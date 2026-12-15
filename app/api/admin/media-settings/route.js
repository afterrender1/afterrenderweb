import { fail, ok, isAdmin } from "@/app/lib/adminApi";
import { getAdminSession } from "@/app/lib/adminAuth";
import { getMediaSettings, updateMediaSettings } from "@/app/lib/mediaSettings";

export const dynamic = "force-dynamic";

export async function GET(req) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    return ok({ settings: await getMediaSettings({ fresh: true }) });
}

// { protection?: boolean, renditions?: boolean }
export async function PUT(req) {
    const session = await getAdminSession(req.headers);
    if (!session) return fail(401, "Unauthorized");
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return fail(400, "Invalid request");
    try {
        const settings = await updateMediaSettings(body, { by: session.user.email });
        return ok({ settings });
    } catch (err) {
        if (err instanceof TypeError) return fail(400, err.message);
        console.error("PUT /api/admin/media-settings:", err);
        return fail(500, "Couldn't save the media settings.");
    }
}
