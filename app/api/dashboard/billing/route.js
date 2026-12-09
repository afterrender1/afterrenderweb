import { NextResponse } from "next/server";
import { getCustomerSession } from "@/app/lib/auth";
import { getBilling, getRenewalCatalog } from "@/app/lib/customer";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

// The signed-in customer's own plans, invoices and packages (for the dashboard's SWR cache).
// Always looked up from the session, never from the request. Internal fields (history, ids of other records) aren't sent.
export async function GET(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return NextResponse.json({ success: false, error: "Please log in again." }, { status: 401, headers: noStore });

    try {
        const { user } = session;
        const billing = await getBilling(user.id, user.email);
        const catalog = billing.subscriptions.length ? await getRenewalCatalog() : [];

        const subscriptions = billing.subscriptions.map((s) => ({
            _id: s._id,
            planId: s.planId,
            planName: s.planName,
            periodId: s.periodId,
            periodLabel: s.periodLabel,
            months: s.months,
            unitPrice: s.unitPrice,
            // Plan the next renewal switches to (the fields above stay the plan that was paid for)
            pendingChange: s.pendingChange
                ? { planId: s.pendingChange.planId, planName: s.pendingChange.planName, periodId: s.pendingChange.periodId, periodLabel: s.pendingChange.periodLabel, months: s.pendingChange.months }
                : null,
            startedAt: s.startedAt,
            currentPeriodStart: s.currentPeriodStart,
            currentPeriodEnd: s.currentPeriodEnd,
            cancelAtPeriodEnd: s.cancelAtPeriodEnd,
            cancelledAt: s.cancelledAt,
            openRenewal: s.openRenewal ? { _id: s.openRenewal._id, status: s.openRenewal.status, invoiceNumber: s.openRenewal.invoiceNumber, paymentLink: s.openRenewal.paymentLink } : null,
        }));

        return NextResponse.json(
            { success: true, subscriptions, invoices: billing.invoices, packages: billing.packages, pendingOrders: billing.pendingOrders, catalog },
            { headers: noStore }
        );
    } catch (err) {
        console.error("Error in GET /api/dashboard/billing:", err);
        return NextResponse.json({ success: false, error: "Couldn't load your billing." }, { status: 500, headers: noStore });
    }
}
