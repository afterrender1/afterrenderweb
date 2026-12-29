"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { formatUsd } from "@/app/lib/checkout";
import { LIVE_PLAN_STATES, daysLeftText, formatDay, formatDayTime, subscriptionState } from "@/app/lib/subscriptions";
import PlanBadge from "@/components/PlanBadge";
import { Collapse } from "@/components/ui/motion";
import { StateBadge, RenewAction, UpcomingPlanNote } from "./billingUi";
import { useBilling } from "./swr";
import { PlanGrid, hasLivePlan, hasPendingFirstOrder } from "./PlanPicker";
import { ActiveTestEditCard, useActiveTestEdit } from "./TestEdit";
import { SubscriptionsSkeleton } from "./skeletons";

const Fact = ({ label, children, hint }) => (
    <div className="min-w-0">
        <dt className="text-[12px] text-gray-500">{label}</dt>
        <dd className="mt-1 text-[14px] font-semibold text-gray-950 tabular-nums">{children}</dd>
        {hint && <dd className="text-[11.5px] text-gray-500 tabular-nums">{hint}</dd>}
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

const cardCls = "rounded-2xl bg-white border border-gray-200";

function SubscriptionCard({ sub, catalog, now }) {
    const state = subscriptionState(sub, now);
    const ended = state.key === "renewal_due" || state.key === "expired" || state.key === "cancelled";
    const pct = progressOf(sub, state, now);
    const endDate = state.key === "cancelled" ? state.endedAt : sub.currentPeriodEnd;
    const endLabel = ended ? "Ended on" : sub.cancelAtPeriodEnd ? "Ends on" : "Renewal date";

    return (
        <li className={`${cardCls} overflow-hidden`}>
            <div className="flex flex-wrap items-start justify-between gap-3 px-4 sm:px-5 pt-4 sm:pt-5">
                <div className="min-w-0">
                    <h2 className="flex items-center gap-1.5 text-[16px] font-semibold tracking-tight text-gray-950">
                        {sub.planName}
                        {LIVE_PLAN_STATES.includes(state.key) && <PlanBadge planName={sub.planName} size={18} />}
                    </h2>
                    <p className="mt-0.5 text-[13px] text-gray-500">
                        {formatUsd(sub.unitPrice)}/mo · {sub.periodLabel} billing
                    </p>
                </div>
                <StateBadge state={state} />
            </div>

            <div className="mt-4">
                <UpcomingPlanNote sub={sub} state={state} />
            </div>

            <div className="px-4 sm:px-5 pb-4 sm:pb-5">
                <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
                    <span className="text-gray-500">Current period</span>
                    <span className="font-semibold text-gray-950 tabular-nums">{daysLeftText(state) || "Ended"}</span>
                </div>
                <div className="mt-2 h-1 rounded-full bg-gray-100 overflow-hidden" role="progressbar" aria-label="Current billing period" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                    <div className={`h-full rounded-full ${ended ? "bg-red-400" : "bg-gray-900"}`} style={{ width: `${pct}%` }} />
                </div>

                <dl className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">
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

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-gray-100">
                <p className="text-[12px] text-gray-500">
                    {state.key === "cancelled" ? "This subscription has ended." : sub.cancelAtPeriodEnd ? "Set to end at the close of this period." : "Dates are in US Eastern time."}
                </p>
                <RenewAction subscription={sub} catalog={catalog} />
            </div>
        </li>
    );
}

// An On Demand pack still being used: how many videos are left
function PackCard({ pack }) {
    const delivered = pack.videosDelivered || 0;
    const left = Math.max(0, (pack.videos || 0) - delivered);
    const pct = pack.videos ? Math.min(100, Math.round((delivered / pack.videos) * 100)) : 0;
    return (
        <li className={`${cardCls} p-4 sm:p-5`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-[16px] font-semibold tracking-tight text-gray-950">{pack.itemName}</h2>
                    <p className="mt-0.5 text-[13px] text-gray-500">Video pack · bought {formatDay(pack.paidAt)}</p>
                </div>
                <span className="inline-flex items-center h-6 px-2 rounded-md bg-emerald-50 text-[12px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/15 whitespace-nowrap">
                    {left} video{left === 1 ? "" : "s"} left
                </span>
            </div>
            <div className="mt-4 flex items-baseline justify-between text-[12.5px]">
                <span className="text-gray-500">Delivered</span>
                <span className="font-semibold text-gray-950 tabular-nums">
                    {delivered} of {pack.videos}
                </span>
            </div>
            <div className="mt-2 h-1 rounded-full bg-gray-100 overflow-hidden" role="progressbar" aria-label="Videos delivered" aria-valuemin={0} aria-valuemax={pack.videos} aria-valuenow={delivered}>
                <div className="h-full rounded-full bg-gray-900" style={{ width: `${pct}%` }} />
            </div>
        </li>
    );
}

const EmptyCard = ({ title, text }) => (
    <div className={`${cardCls} px-5 py-10 text-center`}>
        <p className="text-[15px] font-semibold text-gray-950">{title}</p>
        <p className="mt-1 mx-auto max-w-md text-[13.5px] leading-relaxed text-gray-500">{text}</p>
    </div>
);

// Subscriptions page content, served from the SWR cache
// `prices` / `offer`: live plan prices for the plan picker
export default function SubscriptionsView({ prices = null, offer = null }) {
    const { data, error, isLoading, mutate } = useBilling();
    const activeTest = useActiveTestEdit();
    const [plansOpen, setPlansOpen] = useState(false);

    if (isLoading && !data) return <SubscriptionsSkeleton />;
    if (error && !data) {
        return (
            <div className="rounded-2xl bg-white border border-gray-200 p-6 text-[14px] text-gray-600">
                We couldn&apos;t load your subscriptions.{" "}
                <button type="button" onClick={() => mutate()} className="font-semibold text-[#1747A6] hover:underline cursor-pointer">
                    Try again
                </button>
            </div>
        );
    }

    const now = new Date();
    const { subscriptions = [], packages = [], catalog = [] } = data || {};
    // A first order waiting for payment: no plans at all (the invoice is on its way)
    const pending = hasPendingFirstOrder(data);
    const livePlan = hasLivePlan(subscriptions, now);
    const livePacks = packages.filter((p) => p.videos > 0 && (p.videosDelivered || 0) < p.videos);
    // Something running (a plan, a $15 test edit in progress or a pack): plans stay behind "View plans"
    const hasActive = livePlan || Boolean(activeTest) || livePacks.length > 0;
    const gridTitle = livePlan ? "Change or add a plan" : subscriptions.length ? "Start a new plan" : "Pick your plan";

    return (
        <div className="motion-enter space-y-6">
            {hasActive && !pending && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[13px] text-gray-500">{livePlan ? "Your plan is running." : "You have something running. Plans are here when you need more."}</p>
                    <button
                        type="button"
                        onClick={() => setPlansOpen((o) => !o)}
                        aria-expanded={plansOpen}
                        aria-controls="subscription-plans"
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-gray-200 bg-white text-[13px] font-semibold text-gray-900 hover:border-gray-300 hover:bg-gray-50 transition-[background-color,border-color,transform] duration-200 ease-out active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-gray-400/30"
                    >
                        {plansOpen ? "Hide plans" : "View plans"}
                        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${plansOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                    </button>
                </div>
            )}
            {hasActive && !pending && (
                <div id="subscription-plans">
                    <Collapse open={plansOpen}>
                        <PlanGrid prices={prices} offer={offer} className="pb-2" title={gridTitle} />
                    </Collapse>
                </div>
            )}

            {subscriptions.length > 0 && (
                <ul className="space-y-3 xl:grid xl:grid-cols-2 xl:gap-4 xl:space-y-0">
                    {subscriptions.map((sub) => (
                        <SubscriptionCard key={sub._id} sub={sub} catalog={catalog} now={now} />
                    ))}
                </ul>
            )}

            {livePacks.length > 0 && (
                <ul className="space-y-3 xl:grid xl:grid-cols-2 xl:gap-4 xl:space-y-0">
                    {livePacks.map((p) => (
                        <PackCard key={p._id} pack={p} />
                    ))}
                </ul>
            )}

            {/* A $15 test edit in progress counts as something active */}
            {activeTest && !pending && !livePlan && <ActiveTestEditCard stage={activeTest} plain />}

            {!subscriptions.length && !livePacks.length && (pending || !activeTest) && (
                <EmptyCard
                    title={pending ? "Your order is waiting for payment" : "No subscription yet"}
                    text={pending ? "Your plan appears here as soon as the invoice is paid. Find it on Invoices." : "Choose a plan below. Once your first invoice is paid, your plan, renewal date and status appear here."}
                />
            )}

            {subscriptions.length > 0 && (
                <p className="text-[13px] text-gray-500">
                    Want to cancel or change something about your plan?{" "}
                    <Link href="/dashboard/messages" className="font-semibold text-gray-900 underline underline-offset-2 hover:text-[#1747A6]">
                        Send us a message
                    </Link>
                    .
                </p>
            )}

            {/* Nothing running: the plans show straight away */}
            {!hasActive && !pending && <PlanGrid prices={prices} offer={offer} className="" title={gridTitle} />}
        </div>
    );
}
