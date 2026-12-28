// Checkout rules that depend on who is ordering. Server only: used by the checkout page and /api/checkout.
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import Subscription from "@/app/models/Subscription";
import { subscriptionState } from "@/app/lib/subscriptions";
import { ownerQuery } from "@/app/lib/owner";

// Locked details for a signed-in customer: email from the account, name and phone from their latest order.
// `phone` is empty if we don't have one yet (then they type it).
export async function getCheckoutAccount(session) {
    if (!session?.user) return null;
    const { user } = session;
    await dbConnect();
    const latest = await PaymentRequest.findOne(ownerQuery(user))
        .sort({ createdAt: -1 })
        .select("firstName lastName phone instagram")
        .lean();
    const [first, ...rest] = String(user.name || "").trim().split(/\s+/);
    const phone = latest?.phone && latest.phone !== "-" ? latest.phone : "";
    return {
        userId: user.id,
        email: user.email,
        emailVerified: user.emailVerified === true,
        firstName: latest?.firstName || first || "",
        lastName: latest?.lastName && latest.lastName !== "-" ? latest.lastName : rest.join(" "),
        phone,
        instagram: latest?.instagram || "",
    };
}

// Stops a second order for a plan the customer already has (or already ordered and hasn't paid yet).
// Matched by email too, so it also applies when someone checks out without logging in.
export async function findCheckoutConflict({ email, userId }, item) {
    if (!item || item.type !== "subscription") return null;
    await dbConnect();
    const owner = { $or: [{ email }, ...(userId ? [{ userId }] : [])] };

    const subs = await Subscription.find({ ...owner, planId: item.id }).lean();
    const current = subs.find((s) => subscriptionState(s).key !== "cancelled");
    if (current) {
        return {
            type: "active_plan",
            planName: current.planName,
            message: `You already have the ${current.planName}. Renew or manage it from your dashboard.`,
        };
    }

    const pending = await PaymentRequest.exists({ ...owner, itemId: item.id, kind: { $ne: "renewal" }, status: { $in: ["new", "link_sent"] } });
    return pending ? pendingOrderConflict(item) : null;
}

// Also returned when the database refuses a second open order for the same plan (two checkouts at once)
export const pendingOrderConflict = (item) => ({
    type: "pending_order",
    planName: item.name,
    message: `You already have an order for the ${item.name} waiting. Check your email for the invoice, or message us if you need a new one.`,
});
