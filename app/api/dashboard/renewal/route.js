import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import Subscription from "@/app/models/Subscription";
import { getCustomerSession } from "@/app/lib/auth";
import { createRenewalRequest, BillingError } from "@/app/lib/billing";
import { ownerQuery } from "@/app/lib/owner";

export const dynamic = "force-dynamic";

const fail = (status, error) => NextResponse.json({ success: false, error }, { status });

// The signed-in customer asks to renew one of their own subscriptions (plan/period can change).
// Creates a payment request for the team, or returns the one already open.
export async function POST(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return fail(401, "Please log in again.");

    try {
        const { subscriptionId, planId, periodId } = await req.json().catch(() => ({}));
        if (!mongoose.isValidObjectId(subscriptionId)) return fail(404, "Subscription not found");

        await dbConnect();
        const { user } = session;
        const owns = await Subscription.exists({ _id: subscriptionId, ...ownerQuery(user) });
        if (!owns) return fail(404, "Subscription not found");

        const { request, existing } = await createRenewalRequest(subscriptionId, { planId, periodId }, "customer");
        return NextResponse.json({ success: true, existing, invoiceNumber: request.invoiceNumber });
    } catch (err) {
        if (err instanceof BillingError) return fail(err.status, err.message);
        console.error("Error in POST /api/dashboard/renewal:", err);
        return fail(500, "We couldn't send your request. Please try again.");
    }
}
