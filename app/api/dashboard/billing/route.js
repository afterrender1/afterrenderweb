import { NextResponse } from "next/server";
import { getCustomerSession } from "@/app/lib/auth";
import { getBilling, getRenewalCatalog } from "@/app/lib/customer";
import { ADS_TIERS, adsPlanId, resolveAdsItem } from "@/app/lib/adsPlans";
import { subscriptionState } from "@/app/lib/subscriptions";
import { claimGuestOrders, creditFor } from "@/app/lib/testEdits";
import { verifiedEmail } from "@/app/lib/owner";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

// The signed-in customer's own plans, invoices and packages (for the dashboard's SWR cache).
// Always looked up from the session, never from the request. Internal fields (history, ids of other records) aren't sent.
export async function GET(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return NextResponse.json({ success: false, error: "Please log in again." }, { status: 401, headers: noStore });

    try {
        const { user } = session;
        // Link orders placed as a guest under this (verified) email first, so they show up right away
        await claimGuestOrders(user).catch((err) => console.error("Billing: linking guest orders failed:", err));
        const billing = await getBilling(user.id, verifiedEmail(user));
        const catalog = billing.subscriptions.length ? await getRenewalCatalog() : [];
        // Customers without a plan: the credit each ads page monthly plan would get at checkout (same server rule). The
        // dashboard offers those plans to every customer.
        let adsCredits = null;
        const live = billing.subscriptions.some((s) => ["active", "cancel_scheduled", "renewal_due"].includes(subscriptionState(s).key));
        if (!live) {
            const amounts = await Promise.all(ADS_TIERS.map((t) => creditFor({ id: user.id, email: user.email, emailVerified: user.emailVerified }, resolveAdsItem({ plan: adsPlanId(t.id), period: "monthly" })).then((c) => c.amount || 0)));
            adsCredits = Object.fromEntries(ADS_TIERS.map((t, i) => [t.id, amounts[i]]));
        }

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
            { success: true, subscriptions, invoices: billing.invoices, packages: billing.packages, pendingOrders: billing.pendingOrders, catalog, family: billing.family, adsCredits },
            { headers: noStore }
        );
    } catch (err) {
        console.error("Error in GET /api/dashboard/billing:", err);
        return NextResponse.json({ success: false, error: "Couldn't load your billing." }, { status: 500, headers: noStore });
    }
}
