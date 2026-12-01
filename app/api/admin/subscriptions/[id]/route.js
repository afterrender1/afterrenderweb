import { fail, ok, isAdmin, validId, handleError } from "@/app/lib/adminApi";
import { adminSubscriptionAction } from "@/app/lib/billing";

// Extend, cancel (now / at period end), resume, or change plan
export async function POST(req, { params }) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        if (!validId(id)) return fail(404, "Subscription not found");
        const sub = await adminSubscriptionAction(id, await req.json().catch(() => ({})));
        return ok({ subscription: { ...sub.toObject(), _id: String(sub._id) } });
    } catch (err) {
        return handleError(err, "POST /api/admin/subscriptions/[id]");
    }
}
