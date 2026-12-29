// Subscription / invoice building blocks for the customer dashboard (server-safe)
import { ArrowRightLeft, ArrowUpRight } from "lucide-react";
import RenewalButton from "./RenewalButton";
import { STATE_META, formatDay, pendingChangeStartsAt, subscriptionState } from "@/app/lib/subscriptions";
import { DOT, StatusPill } from "./status";

// Neutral pill; the tone only colors its dot
const TONE_DOT = { green: DOT.green, red: DOT.red, gray: DOT.gray, amber: DOT.amber, blue: DOT.slate };

export const Badge = ({ tone = "gray", children }) => <StatusPill dot={TONE_DOT[tone] || DOT.gray}>{children}</StatusPill>;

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
            tone === "light" ? "bg-white text-gray-900 border border-gray-200 hover:bg-gray-50" : "bg-[#1747A6] text-white hover:bg-[#123C8F]"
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
            <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-gray-600">
                <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">
                    Changing to {next.planName} · {next.periodLabel} {when}
                </span>
            </p>
        );
    }
    return (
        <div className="flex items-start gap-2.5 px-4 sm:px-5 py-2.5 border-y border-gray-200/70 bg-gray-50 text-[12.5px] text-gray-800">
            <ArrowRightLeft className="w-4 h-4 mt-px shrink-0 text-gray-500" strokeWidth={1.75} aria-hidden="true" />
            <p className="min-w-0">
                <span className="font-semibold">
                    Changing to {next.planName} · {next.periodLabel} {when}.
                </span>{" "}
                <span className="text-gray-500">Your current plan and end date stay the same until then.</span>
            </p>
        </div>
    );
}
