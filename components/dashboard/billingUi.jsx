// Subscription / invoice building blocks for the customer dashboard (server-safe)
import { ArrowRightLeft, ArrowUpRight } from "lucide-react";
import RenewalButton from "./RenewalButton";
import { STATE_META, formatDay, pendingChangeStartsAt, subscriptionState } from "@/app/lib/subscriptions";

const TONES = {
    green: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
    red: "bg-red-50 text-red-700 ring-red-600/15",
    gray: "bg-gray-100 text-gray-600 ring-gray-500/15",
    amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
    blue: "bg-blue-50 text-[#1747A6] ring-blue-600/15",
};

export const Badge = ({ tone = "gray", children }) => (
    <span className={`inline-flex items-center h-6 px-2 rounded-md text-[12px] font-semibold ring-1 ring-inset whitespace-nowrap ${TONES[tone]}`}>{children}</span>
);

export const StateBadge = ({ state }) => <Badge tone={STATE_META[state.key].tone}>{STATE_META[state.key].label}</Badge>;

const INVOICE_STATUS = {
    new: { label: "Preparing", tone: "gray" },
    link_sent: { label: "Awaiting payment", tone: "amber" },
    paid: { label: "Paid", tone: "green" },
    cancelled: { label: "Cancelled", tone: "gray" },
};
export const InvoiceStatus = ({ status }) => {
    const s = INVOICE_STATUS[status] || INVOICE_STATUS.new;
    return <Badge tone={s.tone}>{s.label}</Badge>;
};

export const InvoiceLink = ({ href, tone = "primary", label = "View invoice" }) => (
    <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center justify-center gap-1 h-9 px-3.5 rounded-lg text-[13px] font-semibold transition-colors shrink-0 ${
            tone === "light" ? "bg-white text-red-800 border border-red-200 hover:bg-red-50" : "bg-[#1747A6] text-white hover:bg-[#123C8F]"
        }`}
    >
        {label}
        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
    </a>
);

// What the customer can do about renewing: pay the open invoice, wait for it, or (after the plan ends) request one
export function RenewAction({ subscription, catalog, tone = "primary" }) {
    const open = subscription.openRenewal;
    if (open?.status === "link_sent" && open.paymentLink) return <InvoiceLink href={open.paymentLink} tone={tone} />;
    if (open) {
        return <span className={`text-[12.5px] font-medium ${tone === "light" ? "text-red-800" : "text-gray-500"}`}>Renewal requested. Your invoice is on its way.</span>;
    }
    if (subscription.cancelledAt || subscription.cancelAtPeriodEnd) return null;
    // "Request renewal" only appears once the subscription has ended (grace period or expired)
    const stateKey = subscriptionState(subscription).key;
    if (stateKey !== "renewal_due" && stateKey !== "expired") return null;
    // Only plain fields cross to the client component
    // The picker starts on the upcoming plan when the team has set one
    const next = subscription.pendingChange || subscription;
    const sub = { _id: String(subscription._id), planId: next.planId, periodId: next.periodId };
    return <RenewalButton subscription={sub} catalog={catalog} tone={tone === "light" ? "light" : "primary"} />;
}

// Plan the next renewal switches to. The current plan (and what was paid) stays until then.
export function UpcomingPlanNote({ sub, state, compact = false }) {
    const next = sub.pendingChange;
    if (!next || state.key === "cancelled") return null;
    const startsAt = pendingChangeStartsAt(sub, state);
    const when = startsAt ? `from ${formatDay(startsAt)}` : "with your next renewal";
    if (compact) {
        return (
            <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[#1747A6]">
                <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">
                    Changing to {next.planName} · {next.periodLabel} {when}
                </span>
            </p>
        );
    }
    return (
        <div className="flex items-start gap-2.5 px-4 sm:px-5 py-2.5 border-b border-blue-100 bg-blue-50/60 text-[12.5px] text-[#0A2540]">
            <ArrowRightLeft className="w-4 h-4 mt-px shrink-0 text-[#1747A6]" aria-hidden="true" />
            <p className="min-w-0">
                <span className="font-semibold">
                    Changing to {next.planName} · {next.periodLabel} {when}.
                </span>{" "}
                <span className="text-[#0A2540]/70">Your current plan and end date stay the same until then.</span>
            </p>
        </div>
    );
}
