import { isAdminRequest } from "@/app/lib/adminAuth";
import { updateEditor } from "@/app/lib/editors";
import { json, fail, readJson, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// { name?, capacity? } or { action: "invite" | "deactivate" | "reactivate", reassignTo? }
export async function PATCH(req, { params }) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        const { name, capacity, action, reassignTo } = await readJson(req);
        return json(await updateEditor(id, { name, capacity, action, reassignTo }));
    } catch (err) {
        return videoError(err, "PATCH /api/admin/editors/[id]");
    }
}
