import { fail, ok, isAdmin, validId, handleError } from "@/app/lib/adminApi";
import { createRenewalRequest } from "@/app/lib/billing";

// Creates (or returns the open) renewal invoice for a subscription; the admin then emails it
export async function POST(req, { params }) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        if (!validId(id)) return fail(404, "Subscription not found");
        const { planId, periodId } = await req.json().catch(() => ({}));
        const { request, existing } = await createRenewalRequest(id, { planId, periodId }, "admin");
        return ok({ request: { ...request.toObject(), _id: String(request._id) }, existing });
    } catch (err) {
        return handleError(err, "POST /api/admin/subscriptions/[id]/renewal");
    }
}
