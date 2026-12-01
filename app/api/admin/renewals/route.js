import dbConnect from "@/app/lib/db";
import Subscription from "@/app/models/Subscription";
import PaymentRequest from "@/app/models/PaymentRequest";
import { fail, ok, isAdmin, handleError } from "@/app/lib/adminApi";
import { syncBilling } from "@/app/lib/billing";
import { addDays, EXPIRING_SOON_DAYS, needsRenewalAttention, subscriptionState } from "@/app/lib/subscriptions";

export const dynamic = "force-dynamic";

// Subscriptions that need attention: ending within EXPIRING_SOON_DAYS, in their grace period, or expired
export async function GET(req) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        await dbConnect();
        await syncBilling();
        const now = new Date();
        const subs = await Subscription.find({ cancelledAt: null, cancelAtPeriodEnd: false, currentPeriodEnd: { $lte: addDays(now, EXPIRING_SOON_DAYS) } })
            .sort({ currentPeriodEnd: 1 })
            .lean();
        const due = subs.filter((s) => needsRenewalAttention(subscriptionState(s, now)));

        const open = await PaymentRequest.find({ renewsSubscriptionId: { $in: due.map((s) => s._id) }, status: { $in: ["new", "link_sent"] } })
            .sort({ createdAt: -1 })
            .lean();
        const openBySub = new Map();
        for (const r of open) if (!openBySub.has(String(r.renewsSubscriptionId))) openBySub.set(String(r.renewsSubscriptionId), { ...r, _id: String(r._id) });

        const renewals = due.map((s) => ({
            ...s,
            _id: String(s._id),
            requestIds: (s.requestIds || []).map(String),
            openRenewal: openBySub.get(String(s._id)) || null,
        }));
        return ok({ renewals });
    } catch (err) {
        return handleError(err, "GET /api/admin/renewals");
    }
}
