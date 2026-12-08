"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatUsd, requestBillingText } from "@/app/lib/checkout";
import { daysLeftText, formatDay, subscriptionState } from "@/app/lib/subscriptions";
import { StateBadge, InvoiceStatus, InvoiceLink, RenewAction, UpcomingPlanNote } from "./billingUi";
import { useBilling } from "./swr";

const Card = ({ children }) => <li className="rounded-xl bg-white border border-gray-200 p-4 sm:p-5">{children}</li>;

const Fact = ({ label, children }) => (
    <div className="min-w-0">
        <dt className="text-[12px] text-gray-500">{label}</dt>
        <dd className="mt-0.5 text-[13.5px] font-semibold text-gray-950 tabular-nums truncate">{children}</dd>
    </div>
);

// Dashboard overview: subscriptions, On Demand packages and orders still waiting for payment.
// Reads the signed-in customer's own records from the SWR cache (instant on revisit, refreshed in the background).
export default function PlanList() {
    const { data, error, isLoading, mutate } = useBilling();

    if (isLoading && !data) return <PlanListSkeleton />;
    if (error && !data) {
        return (
            <div className="rounded-xl bg-white border border-gray-200 p-6 text-[14px] text-gray-600">
                We couldn&apos;t load your plans right now.{" "}
                <button type="button" onClick={() => mutate()} className="font-semibold text-[#1747A6] hover:underline cursor-pointer">
                    Try again
                </button>
            </div>
        );
    }

    const { subscriptions = [], packages = [], pendingOrders = [], catalog = [] } = data || {};
    if (!subscriptions.length && !packages.length && !pendingOrders.length) {
        return (
            <div className="rounded-xl bg-white border border-dashed border-gray-300 p-8 text-center">
                <p className="text-[15px] font-semibold">No plans yet</p>
                <p className="mt-1 text-[13.5px] text-gray-500">When you start a plan, it shows up here.</p>
                <Link href="/pricing" className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#1747A6] hover:underline">
                    See plans
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
            </div>
        );
    }

    const now = new Date();

    return (
        <ul className="space-y-3">
            {subscriptions.map((sub) => {
                const state = subscriptionState(sub, now);
                const ended = state.key === "renewal_due" || state.key === "expired" || state.key === "cancelled";
                return (
                    <Card key={sub._id}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-[16px] font-semibold tracking-tight">{sub.planName}</p>
                                <p className="mt-0.5 text-[13px] text-gray-500">{sub.periodLabel} subscription</p>
                                <UpcomingPlanNote sub={sub} state={state} compact />
                            </div>
                            <StateBadge state={state} />
                        </div>
                        <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <Fact label="Monthly">{formatUsd(sub.unitPrice)}/mo</Fact>
                            <Fact label="Started">{formatDay(sub.startedAt)}</Fact>
                            <Fact label={ended ? "Ended on" : "Ends on"}>{formatDay(state.key === "cancelled" ? state.endedAt : sub.currentPeriodEnd)}</Fact>
                            <Fact label="Time left">{daysLeftText(state) || "—"}</Fact>
                        </dl>
                        {state.key !== "cancelled" && (
                            <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                                <Link href="/dashboard/subscriptions" className="text-[13px] font-medium text-gray-500 hover:text-gray-900">
                                    Subscription details
                                </Link>
                                <RenewAction subscription={sub} catalog={catalog} />
                            </div>
                        )}
                    </Card>
                );
            })}

            {packages.map((p) => {
                const pct = p.videos ? Math.min(100, Math.round(((p.videosDelivered || 0) / p.videos) * 100)) : 0;
                const done = p.videos > 0 && p.videosDelivered >= p.videos;
                return (
                    <Card key={p._id}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-[16px] font-semibold tracking-tight">{p.itemName}</p>
                                <p className="mt-0.5 text-[13px] text-gray-500">On Demand package · bought {formatDay(p.paidAt)}</p>
                            </div>
                            <span className={`text-[12px] font-semibold ${done ? "text-emerald-700" : "text-gray-600"}`}>{done ? "Completed" : "In progress"}</span>
                        </div>
                        <div className="mt-4">
                            <div className="flex items-baseline justify-between text-[13px]">
                                <span className="text-gray-600">Videos delivered</span>
                                <span className="font-semibold text-gray-950 tabular-nums">
                                    {p.videosDelivered || 0} of {p.videos}
                                </span>
                            </div>
                            <div className="mt-2 h-2 rounded-full bg-gray-100 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={p.videos} aria-valuenow={p.videosDelivered || 0}>
                                <div className={`h-full rounded-full ${done ? "bg-emerald-500" : "bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF]"}`} style={{ width: `${pct}%` }} />
                            </div>
                        </div>
                    </Card>
                );
            })}

            {pendingOrders.map((r) => (
                <Card key={r._id}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-[16px] font-semibold tracking-tight">{r.itemName}</p>
                            <p className="mt-0.5 text-[13px] text-gray-500">
                                {requestBillingText(r)} · ordered {formatDay(r.createdAt)}
                            </p>
                        </div>
                        <InvoiceStatus status={r.status} />
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-[13.5px] text-gray-600">
                            Invoice total <span className="font-semibold text-gray-950 tabular-nums">{formatUsd(r.total)}</span>
                        </p>
                        {r.status === "link_sent" && r.paymentLink ? <InvoiceLink href={r.paymentLink} /> : <span className="text-[12.5px] text-gray-500">Your invoice is on its way by email.</span>}
                    </div>
                </Card>
            ))}
        </ul>
    );
}

export function PlanListSkeleton() {
    return (
        <ul className="space-y-3" aria-busy="true" aria-label="Loading your plans">
            {[0, 1].map((i) => (
                <li key={i} className="rounded-xl bg-white border border-gray-200 p-4 sm:p-5">
                    <div className="flex justify-between gap-3">
                        <div className="space-y-2">
                            <div className="h-4 w-36 rounded bg-gray-200/70 animate-pulse" />
                            <div className="h-3 w-48 rounded bg-gray-200/70 animate-pulse" />
                        </div>
                        <div className="h-6 w-20 rounded-md bg-gray-200/70 animate-pulse" />
                    </div>
                    <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[0, 1, 2, 3].map((j) => (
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
