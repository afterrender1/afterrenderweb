import { isAdminRequest } from "@/app/lib/adminAuth";
import { getProductionBoard } from "@/app/lib/production";
import { json, fail, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// Every video on the production board, plus the editors
export async function GET(req) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        return json(await getProductionBoard());
    } catch (err) {
        return videoError(err, "GET /api/admin/production");
    }
}
