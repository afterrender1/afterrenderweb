import { fail, ok, isAdmin, handleError } from "@/app/lib/adminApi";
import { renewalCatalog } from "@/app/lib/billing";

export const dynamic = "force-dynamic";

// Every plan × billing period at today's website price (renewal and change-plan pickers)
export async function GET(req) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        return ok({ catalog: await renewalCatalog() });
    } catch (err) {
        return handleError(err, "GET /api/admin/catalog");
    }
}
