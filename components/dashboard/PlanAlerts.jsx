import { AlertTriangle, CalendarClock } from "lucide-react";
import { getSession } from "@/app/lib/session";
import { getBilling, getRenewalCatalog } from "@/app/lib/customer";
import { verifiedEmail } from "@/app/lib/owner";
import { formatDay, reminderDue, subscriptionState } from "@/app/lib/subscriptions";
import { RenewAction } from "./billingUi";

// Banners on every dashboard page: red once a plan has ended, blue a few days before it renews (Monthly: 3 days, Quarterly / Semi-Annual: 7 days).
// The dashboard itself stays open either way.
export default async function PlanAlerts() {
    const session = await getSession();
    if (!session) return null;

    let billing;
    try {
        billing = await getBilling(session.user.id, verifiedEmail(session.user));
    } catch (err) {
        console.error("Plan alerts: failed to load billing:", err);
        return null;
    }

    const now = new Date();
    const items = billing.subscriptions
        .map((sub) => ({ sub, state: subscriptionState(sub, now) }))
        .filter(({ sub, state }) => state.key === "renewal_due" || state.key === "expired" || reminderDue(sub, state));
    if (!items.length) return null;

    const catalog = await getRenewalCatalog();

    return (
        <div className="mb-6 space-y-2.5">
            {items.map(({ sub, state }) => {
                const ended = state.key !== "active";
                const title =
                    state.key === "expired"
                        ? `Your ${sub.planName} has expired`
                        : state.key === "renewal_due"
                          ? `Your ${sub.planName} ended on ${formatDay(sub.currentPeriodEnd)}`
                          : `Your ${sub.planName} ends on ${formatDay(sub.currentPeriodEnd)}`;
                const text =
                    state.key === "expired"
                        ? `It ended on ${formatDay(sub.currentPeriodEnd)}. Your dashboard and past edits are still here. Renew to get your editor back on your videos.`
                        : state.key === "renewal_due"
                          ? `Renew by ${formatDay(state.graceEndsAt)} so your editor can keep working through your queue without a break.`
                          : "You'll be able to request your renewal as soon as this period ends.";
                const Icon = ended ? AlertTriangle : CalendarClock;
                return (
                    <div
                        key={sub._id}
                        role={ended ? "alert" : "status"}
                        className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border px-4 py-3.5 ${
                            ended ? "border-red-200 bg-red-50" : "border-blue-200 bg-blue-50/70"
                        }`}
                    >
                        <div className="flex items-start gap-3 min-w-0">
                            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${ended ? "text-red-600" : "text-[#1747A6]"}`} aria-hidden="true" />
                            <div className="min-w-0">
                                <p className={`text-[14px] font-semibold ${ended ? "text-red-900" : "text-[#0A2540]"}`}>{title}</p>
                                <p className={`mt-0.5 text-[13px] ${ended ? "text-red-900/80" : "text-[#0A2540]/75"}`}>{text}</p>
                            </div>
                        </div>
                        <div className="sm:pl-4">
                            <RenewAction subscription={sub} catalog={catalog} tone={ended ? "light" : "primary"} />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
