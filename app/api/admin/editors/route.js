import { isAdminRequest } from "@/app/lib/adminAuth";
import { createEditor, listEditors } from "@/app/lib/editors";
import { json, fail, readJson, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

export async function GET(req) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        return json({ editors: await listEditors() });
    } catch (err) {
        return videoError(err, "GET /api/admin/editors");
    }
}

// New editor: { name, email, capacity }. They get an invite link to set their own password.
export async function POST(req) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        const { name, email, capacity } = await readJson(req);
        return json(await createEditor({ name, email, capacity }), 201);
    } catch (err) {
        return videoError(err, "POST /api/admin/editors");
    }
}
