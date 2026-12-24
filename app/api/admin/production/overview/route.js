import { isAdminRequest } from "@/app/lib/adminAuth";
import { getProductionOverview } from "@/app/lib/production";
import { testEditStats } from "@/app/lib/testEdits";
import { json, fail, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

// Dashboard numbers: MRR, active clients, due today, late, turnaround, editor load, live activity and $15 test edits
export async function GET(req) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        const [overview, testEdits] = await Promise.all([getProductionOverview(), testEditStats()]);
        return json({ overview: { ...overview, testEdits } });
    } catch (err) {
        return videoError(err, "GET /api/admin/production/overview");
    }
}
