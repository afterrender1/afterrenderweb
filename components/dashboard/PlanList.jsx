import Link from "next/link";
import { ArrowRight, CalendarCheck, Clock, CreditCard } from "lucide-react";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import { formatUsd, requestBillingText } from "@/app/lib/checkout";

// What the customer sees for each request status
const STATUS = {
    new: { label: "Preparing payment link", className: "bg-gray-100 text-gray-600", icon: Clock },
    link_sent: { label: "Awaiting payment", className: "bg-amber-50 text-amber-700", icon: CreditCard },
    paid: { label: "Active", className: "bg-emerald-50 text-emerald-700", icon: CalendarCheck },
    cancelled: { label: "Cancelled", className: "bg-gray-100 text-gray-500", icon: Clock },
};

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : null;

// Only the signed-in customer's own requests: matched by their account id or their account email
async function getPlans(userId, email) {
    await dbConnect();
    const rows = await PaymentRequest.find({ $or: [{ userId }, { email }] })
        .sort({ createdAt: -1 })
        .select("itemName itemType periodLabel billingCycle unitPrice months total status paymentLink createdAt paidAt")
        .lean();
    return rows.map((r) => ({ ...r, _id: String(r._id) }));
}

export default async function PlanList({ userId, email }) {
    let plans;
    try {
        plans = await getPlans(userId, email);
    } catch (err) {
        console.error("Dashboard: failed to load plans:", err);
        return (
            <div className="rounded-2xl bg-white border border-gray-200/80 p-6 text-[14px] text-gray-600">
                We couldn&apos;t load your plans right now. Please refresh the page in a moment.
            </div>
        );
    }

    if (!plans.length) {
        return (
            <div className="rounded-2xl bg-white border border-dashed border-gray-300 p-8 text-center">
                <p className="text-[15px] font-semibold">No plans yet</p>
                <p className="mt-1 text-[13.5px] text-gray-500">When you start a plan, it shows up here.</p>
                <Link href="/pricing" className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-gray-950 hover:underline">
                    See plans
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
            </div>
        );
    }

    return (
        <ul className="space-y-3">
            {plans.map((p) => {
                const status = STATUS[p.status] || STATUS.new;
                const Icon = status.icon;
                return (
                    <li key={p._id} className="rounded-2xl bg-white border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-[16px] font-semibold tracking-tight">{p.itemName}</p>
                                <p className="mt-0.5 text-[13px] text-gray-500">{requestBillingText(p)}</p>
                            </div>
                            <span className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[12px] font-semibold ${status.className}`}>
                                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                                {status.label}
                            </span>
                        </div>

                        <dl className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-[13px]">
                            <div>
                                <dt className="text-gray-500">{p.status === "paid" ? "Amount paid" : "Amount"}</dt>
                                <dd className="mt-0.5 font-semibold text-gray-950 tabular-nums">{formatUsd(p.total)}</dd>
                            </div>
                            {p.itemType === "subscription" && (
                                <div>
                                    <dt className="text-gray-500">Monthly</dt>
                                    <dd className="mt-0.5 font-semibold text-gray-950 tabular-nums">{formatUsd(p.unitPrice)}/mo</dd>
                                </div>
                            )}
                            <div>
                                <dt className="text-gray-500">{p.paidAt ? "Active since" : "Ordered"}</dt>
                                <dd className="mt-0.5 font-semibold text-gray-950">{formatDate(p.paidAt || p.createdAt)}</dd>
                            </div>
                        </dl>

                        {p.status === "link_sent" && p.paymentLink && (
                            <a
                                href={p.paymentLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-4 inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] bg-gray-950 text-white text-[13px] font-semibold hover:bg-black transition-colors"
                            >
                                Complete payment
                                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                            </a>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

export function PlanListSkeleton() {
    return (
        <ul className="space-y-3" aria-busy="true" aria-label="Loading your plans">
            {[0, 1].map((i) => (
                <li key={i} className="rounded-2xl bg-white border border-gray-200/80 p-4 sm:p-5">
                    <div className="flex justify-between gap-3">
                        <div className="space-y-2">
                            <div className="h-4 w-36 rounded bg-gray-200/70 animate-pulse" />
                            <div className="h-3 w-48 rounded bg-gray-200/70 animate-pulse" />
                        </div>
                        <div className="h-6 w-20 rounded-full bg-gray-200/70 animate-pulse" />
                    </div>
                    <div className="mt-5 grid grid-cols-3 gap-3">
                        {[0, 1, 2].map((j) => (
                            <div key={j} className="space-y-1.5">
                                <div className="h-3 w-14 rounded bg-gray-200/70 animate-pulse" />
                                <div className="h-4 w-20 rounded bg-gray-200/70 animate-pulse" />
                            </div>
                        ))}
                    </div>
                </li>
            ))}
        </ul>
    );
}
