"use client";
import Link from "next/link";
import { Repeat } from "lucide-react";
import { formatUsd } from "@/app/lib/checkout";
import { daysLeftText, formatDay, formatDayTime, subscriptionState } from "@/app/lib/subscriptions";
import { EmptyState } from "./ui";
import { StateBadge, RenewAction, UpcomingPlanNote } from "./billingUi";
import { useBilling } from "./swr";
import { PlanGrid, hasLivePlan, hasPendingFirstOrder } from "./PlanPicker";
import { ActiveTestEditCard, useActiveTestEdit } from "./TestEdit";

const Fact = ({ label, children, hint }) => (
    <div className="min-w-0">
        <dt className="text-[12px] text-gray-500">{label}</dt>
        <dd className="mt-0.5 text-[14px] font-semibold text-gray-950 tabular-nums">{children}</dd>
        {hint && <dd className="text-[11.5px] text-gray-500">{hint}</dd>}
    </div>
);

// How far through the current period we are (0–100), from the real start and end dates
const progressOf = (sub, state, now) => {
    if (state.key === "cancelled" || state.key === "expired" || state.key === "renewal_due") return 100;
    const start = new Date(sub.currentPeriodStart).getTime();
    const end = new Date(sub.currentPeriodEnd).getTime();
    if (!(end > start)) return 0;
    return Math.min(100, Math.max(0, Math.round(((now.getTime() - start) / (end - start)) * 100)));
};

const timeOf = (value) => formatDayTime(value).split(", ").slice(-1)[0];

function SubscriptionCard({ sub, catalog, now }) {
    const state = subscriptionState(sub, now);
    const ended = state.key === "renewal_due" || state.key === "expired" || state.key === "cancelled";
    const pct = progressOf(sub, state, now);
    const endDate = state.key === "cancelled" ? state.endedAt : sub.currentPeriodEnd;
    const endLabel = ended ? "Ended on" : "Ends on";

    return (
        <li className="rounded-xl bg-white border border-gray-200 overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 px-4 sm:px-5 py-3 border-b border-gray-100 bg-gray-50/50">
                <div className="min-w-0">
                    <h2 className="text-[15.5px] font-semibold tracking-tight text-gray-950">{sub.planName}</h2>
                    <p className="text-[12.5px] text-gray-500">{sub.periodLabel} subscription</p>
                </div>
                <StateBadge state={state} />
            </div>

            <UpcomingPlanNote sub={sub} state={state} />

            <div className="px-4 sm:px-5 py-4">
                <div>
                    <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
                        <span className="text-gray-600">Current period</span>
                        <span className="font-semibold text-gray-950">{daysLeftText(state) || "Ended"}</span>
                    </div>
                    <div className="mt-1.5 h-2 rounded-full bg-gray-100 overflow-hidden" role="progressbar" aria-label="Current billing period" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                        <div className={`h-full rounded-full ${ended ? "bg-red-400" : "bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF]"}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1 flex justify-between text-[11.5px] text-gray-500">
                        <span>{formatDay(sub.currentPeriodStart)}</span>
                        <span>{formatDay(sub.currentPeriodEnd)}</span>
                    </div>
                </div>

                <dl className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-3">
                    <Fact label="Price">{formatUsd(sub.unitPrice)}/mo</Fact>
                    <Fact label="Billing">{sub.periodLabel}</Fact>
                    <Fact label="Started" hint={timeOf(sub.startedAt)}>
                        {formatDay(sub.startedAt)}
                    </Fact>
                    <Fact label={endLabel} hint={ended ? undefined : timeOf(endDate)}>
                        {formatDay(endDate)}
                    </Fact>
                </dl>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-2.5 border-t border-gray-100 bg-gray-50/50">
                <p className="text-[12px] text-gray-500">
                    {state.key === "cancelled" ? "This subscription has ended." : sub.cancelAtPeriodEnd ? "Set to end at the close of this period." : "Dates are in US Eastern time."}
                </p>
                <RenewAction subscription={sub} catalog={catalog} />
            </div>
        </li>
    );
}

const ListSkeleton = () => <div className="h-64 rounded-xl bg-white border border-gray-200 animate-pulse" aria-hidden="true" />;

// Subscriptions page content, served from the SWR cache
// `prices` / `offer`: live plan prices for the plan picker shown while no plan is running
export default function SubscriptionsView({ prices = null, offer = null }) {
    const { data, error, isLoading, mutate } = useBilling();
    const activeTest = useActiveTestEdit();

    if (isLoading && !data) return <ListSkeleton />;
    if (error && !data) {
        return (
            <div className="rounded-xl bg-white border border-gray-200 p-6 text-[14px] text-gray-600">
                We couldn&apos;t load your subscriptions.{" "}
                <button type="button" onClick={() => mutate()} className="font-semibold text-[#1747A6] hover:underline cursor-pointer">
                    Try again
                </button>
            </div>
        );
    }

    const { subscriptions = [], catalog = [] } = data || {};
    // A first order waiting for payment: no plan picker (the invoice is on its way)
    const pending = hasPendingFirstOrder(data);
    if (!subscriptions.length) {
        return (
            <>
                {/* A $15 test edit in progress is something active: show it, not "No subscription yet" */}
                {activeTest && !pending ? (
                    <ActiveTestEditCard stage={activeTest} />
                ) : (
                    <EmptyState
                        icon={Repeat}
                        title={pending ? "Your order is waiting for payment" : "No subscription yet"}
                        text={pending ? "Your plan appears here as soon as the invoice is paid. Find it on Invoices." : "Choose a plan below. Once your first invoice is settled, your plan, renewal date and status appear here."}
                    />
                )}
                {!pending && <PlanGrid prices={prices} offer={offer} />}
            </>
        );
    }
    const now = new Date();

    return (
        <>
            <ul className="space-y-3 xl:grid xl:grid-cols-2 xl:gap-4 xl:space-y-0">
                {subscriptions.map((sub) => (
                    <SubscriptionCard key={sub._id} sub={sub} catalog={catalog} now={now} />
                ))}
            </ul>
            <p className="mt-5 text-[13px] text-gray-500">
                Want to cancel or change something about your plan?{" "}
                <Link href="/dashboard/messages" className="font-semibold text-gray-900 underline underline-offset-2 hover:text-[#1747A6]">
                    Send us a message
                </Link>
                .
            </p>
            {!hasLivePlan(subscriptions, now) && !pending && <PlanGrid prices={prices} offer={offer} title="Start a new plan" />}
        </>
    );
}
