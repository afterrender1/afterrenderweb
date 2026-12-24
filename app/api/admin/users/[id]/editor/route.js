import { isAdminRequest } from "@/app/lib/adminAuth";
import { setClientEditor } from "@/app/lib/editors";
import { json, fail, readJson, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// Picks the client's editor: { editorId } (null or "" = none). Their unfinished videos move too.
export async function PUT(req, { params }) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        const { editorId } = await readJson(req);
        return json(await setClientEditor(id, editorId || null));
    } catch (err) {
        return videoError(err, "PUT /api/admin/users/[id]/editor");
    }
}
