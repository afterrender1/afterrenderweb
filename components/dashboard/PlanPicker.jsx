"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { BILLING_PERIODS, withPricingDefaults } from "@/app/lib/pricingPlans";
import { PLANS } from "@/app/lib/planDetails";
import { checkoutHref, formatUsd } from "@/app/lib/checkout";
import { subscriptionState } from "@/app/lib/subscriptions";
import { trackInitiateCheckout } from "@/app/lib/metaPixel";
import { rowsFor } from "@/components/home/Pricing";
import { ADS_PAGE, ADS_PERIODS, ADS_SOURCE, ADS_TIERS, QUARTERLY_DISCOUNT, adsPeriodPrice, adsPlanId } from "@/app/lib/adsPlans";
import { CALENDLY_URL } from "@/components/home/ui";
import { useBilling, useTestEdit } from "./swr";

const PERIOD_TABS = { monthly: "Monthly", quarterly: "Quarterly", semiAnnual: "6 months" };
const BILLED = { monthly: "Billed monthly", quarterly: "Billed every 3 months", semiAnnual: "Billed every 6 months" };

// A plan the customer can still use: running, ending at period close, or in the renewal grace days
const LIVE_STATES = new Set(["active", "cancel_scheduled", "renewal_due"]);
export const hasLivePlan = (subscriptions = [], now = new Date()) => subscriptions.some((s) => LIVE_STATES.has(subscriptionState(s, now).key));
// First orders still waiting for payment (a plan or pack already ordered: no $15 offer, no plan picker)
export const hasPendingFirstOrder = (billing) => Boolean(billing?.pendingOrders?.some((o) => o.itemType === "subscription" || o.itemType === "package"));

function PlanCard({ plan, prices, discount, credit }) {
    const [period, setPeriod] = useState("monthly");
    const base = prices[plan.id][period];
    const price = discount ? Math.round(base * (1 - discount / 100)) : base;
    const monthly = prices[plan.id].monthly;
    const saving = period !== "monthly" && monthly > base ? Math.round((1 - base / monthly) * 100) : 0;
    const featured = Boolean(plan.featured);

    return (
        <li
            className={`relative flex flex-col rounded-2xl border p-5 sm:p-6 ${
                featured ? "border-white/35 bg-[linear-gradient(180deg,#7b4868_0%,#4e2b43_45%,#21121b_100%)]" : "border-white/10 bg-[#151117]"
            }`}
        >
            <div className="flex items-center justify-between gap-3">
                <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-white">{plan.name}</h3>
                {featured && <span className="rounded-full bg-[#f28b8b] px-2.5 py-1 text-[11.5px] font-semibold text-[#0b0710]">Most popular</span>}
            </div>
            <p className="mt-1.5 min-h-[40px] text-[13.5px] leading-[1.45] text-white/65">{plan.pitch}</p>

            <div role="radiogroup" aria-label={`${plan.name} billing period`} className="mt-5 grid grid-cols-3 rounded-full border border-white/20 p-1">
                {BILLING_PERIODS.map((p) => {
                    const on = p.id === period;
                    return (
                        <button
                            key={p.id}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => setPeriod(p.id)}
                            className={`h-8 cursor-pointer rounded-full text-[12.5px] transition-colors duration-200 ${on ? "bg-[#ffffff] font-semibold text-[#0b0710]" : "text-white/75 hover:text-white"}`}
                        >
                            {PERIOD_TABS[p.id]}
                        </button>
                    );
                })}
            </div>

            <p className="mt-5 flex items-baseline gap-1.5">
                {discount > 0 && (
                    <>
                        <span className="sr-only">Was {formatUsd(base)}, now</span>
                        <s aria-hidden="true" className="text-[16px] font-light text-white/45">
                            {formatUsd(base)}
                        </s>
                    </>
                )}
                <span className="text-[38px] font-light leading-none tracking-[-0.04em] text-white tabular-nums">{formatUsd(price)}</span>
                <span className="text-[14px] text-white/70">/month</span>
            </p>
            <p className="mt-2 text-[12.5px] text-white/55">
                {BILLED[period]}
                {saving > 0 && <span className="text-[#f28b8b]"> · save {saving}%</span>}
            </p>
            {credit > 0 && <p className="mt-1 text-[12.5px] font-medium text-[#f28b8b]">−{formatUsd(credit)} test edit credit at checkout</p>}

            <ul className="mt-5 space-y-2.5 border-t border-white/10 pt-5">
                {rowsFor(plan, period)
                    .slice(0, 4)
                    .map((row) => (
                        <li key={row} className="flex gap-2.5 text-[13.5px] leading-snug text-white/85">
                            <Check size={15} strokeWidth={2} className="mt-0.5 shrink-0 text-[#f28b8b]" aria-hidden="true" />
                            {row}
                        </li>
                    ))}
            </ul>

            <Link
                href={checkoutHref(plan.id, period)}
                onClick={trackInitiateCheckout}
                className={`group mt-6 inline-flex h-11 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold transition-colors duration-200 ${
                    featured ? "bg-[#ffffff] text-[#0b0710] hover:bg-[#f3eef2]" : "border border-white/30 text-white hover:border-white/60 hover:bg-white/[0.06]"
                }`}
            >
                Choose {plan.name}
                <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
        </li>
    );
}

// A plan from the ads page (Standard, Premium, Dedicated Editor): fixed prices, no Event discount.
// Dedicated is sold after a call. credit: what checkout takes off for this tier (from the server).
function AdsPlanCard({ tier, credit }) {
    const [period, setPeriod] = useState("monthly");
    const price = adsPeriodPrice(tier, period);
    const featured = Boolean(tier.popular);
    const cta = featured ? "bg-[#ffffff] text-[#0b0710] hover:bg-[#f3eef2]" : "border border-white/30 text-white hover:border-white/60 hover:bg-white/[0.06]";
    const ctaClass = `group mt-6 inline-flex h-11 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold transition-colors duration-200 ${cta}`;

    return (
        <li
            className={`relative flex flex-col rounded-2xl border p-5 sm:p-6 ${
                featured ? "border-white/35 bg-[linear-gradient(180deg,#7b4868_0%,#4e2b43_45%,#21121b_100%)]" : "border-white/10 bg-[#151117]"
            }`}
        >
            <div className="flex items-center justify-between gap-3">
                <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-white">{tier.name}</h3>
                {featured && <span className="rounded-full bg-[#f28b8b] px-2.5 py-1 text-[11.5px] font-semibold text-[#0b0710]">Most popular</span>}
            </div>
            <p className="mt-1.5 min-h-[40px] text-[13.5px] leading-[1.45] text-white/65">{tier.text}</p>

            {tier.periods.length > 1 ? (
                <div role="radiogroup" aria-label={`${tier.name} billing period`} className="mt-5 grid grid-cols-2 rounded-full border border-white/20 p-1">
                    {tier.periods.map((id) => {
                        const on = id === period;
                        return (
                            <button
                                key={id}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                onClick={() => setPeriod(id)}
                                className={`h-8 cursor-pointer rounded-full text-[12.5px] transition-colors duration-200 ${on ? "bg-[#ffffff] font-semibold text-[#0b0710]" : "text-white/75 hover:text-white"}`}
                            >
                                {ADS_PERIODS[id].label}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <p className="mt-5 flex h-10 items-center justify-center rounded-full border border-white/10 text-[12.5px] text-white/60">{tier.minimumNote}</p>
            )}

            <p className="mt-5 flex items-baseline gap-1.5">
                <span className="text-[38px] font-light leading-none tracking-[-0.04em] text-white tabular-nums">{formatUsd(price)}</span>
                <span className="text-[14px] text-white/70">/month</span>
            </p>
            <p className="mt-2 text-[12.5px] text-white/55">
                {ADS_PERIODS[period].billingCycle}
                {period === "quarterly" && <span className="text-[#f28b8b]"> · save {QUARTERLY_DISCOUNT}%</span>}
            </p>
            {!tier.call && credit > 0 && <p className="mt-1 text-[12.5px] font-medium text-[#f28b8b]">−{formatUsd(credit)} credit at checkout</p>}

            <ul className="mt-5 space-y-2.5 border-t border-white/10 pt-5">
                {tier.features.slice(0, 4).map((row) => (
                    <li key={row} className="flex gap-2.5 text-[13.5px] leading-snug text-white/85">
                        <Check size={15} strokeWidth={2} className="mt-0.5 shrink-0 text-[#f28b8b]" aria-hidden="true" />
                        {row}
                    </li>
                ))}
            </ul>

            {tier.call ? (
                <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={ctaClass}>
                    Book a call
                    <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </a>
            ) : (
                <Link href={checkoutHref(adsPlanId(tier.id), period)} onClick={trackInitiateCheckout} className={ctaClass}>
                    Choose {tier.name}
                    <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
            )}
        </li>
    );
}

// The website's plans (live prices and offer from admin → Events), shown in the dashboard while the
// customer has no plan running. Each card goes to the normal checkout. `credit`: the approved test edit's
// $15, taken off at checkout. `compact`: inside the start modal (its header carries the title).
// Customers who ordered from the ads page see that page's plans instead (billing.family).
export function PlanGrid({ prices = null, offer = null, credit = 0, compact = false, title = "Pick your plan", description = "Unlimited requests, a dedicated team and no contracts. Cancel anytime." }) {
    const { data: billing } = useBilling();
    const ads = billing?.family === ADS_SOURCE;
    const pricing = withPricingDefaults(prices);
    const discount = !ads && offer?.discountPercent > 0 ? offer.discountPercent : 0;
    return (
        <section aria-labelledby={compact ? undefined : "plan-picker-heading"} aria-label={compact ? "Plans" : undefined} className={compact ? "" : "mt-8"}>
            <div className={`mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between ${compact ? "text-white" : ""}`}>
                <div className={compact ? "contents" : undefined}>
                    {!ads && offer?.text && (
                        <span className="mb-2.5 inline-flex h-7 items-center rounded-full px-3 text-[12px] font-semibold text-white" style={{ backgroundColor: offer.badgeColor }}>
                            {offer.text}
                        </span>
                    )}
                    {!compact && (
                        <>
                            <h2 id="plan-picker-heading" className="text-[18px] font-semibold tracking-tight text-gray-950">
                                {title}
                            </h2>
                            <p className="mt-0.5 text-[13.5px] text-gray-500">{description}</p>
                        </>
                    )}
                    {compact && <p className="text-[13.5px] text-white/60">{description}</p>}
                </div>
                <Link href={ads ? `${ADS_PAGE}#pricing` : "/pricing"} className="text-[13px] font-medium text-gray-500 hover:text-gray-900 shrink-0">
                    Compare every feature
                </Link>
            </div>
            <ul className="grid gap-4 lg:grid-cols-3">
                {ads
                    ? ADS_TIERS.map((tier) => <AdsPlanCard key={tier.id} tier={tier} credit={billing.adsCredits?.[tier.id] || 0} />)
                    : PLANS.map((plan) => <PlanCard key={plan.id} plan={plan} prices={pricing} discount={discount} credit={credit} />)}
            </ul>
            <p className="mt-4 text-[13px] text-gray-500">
                {ads ? "Prefer paying per video?" : "Prefer paying per project?"}{" "}
                <Link href={ads ? `${ADS_PAGE}#pricing` : "/pricing/on-demand"} className="font-semibold text-gray-900 underline underline-offset-2">
                    {ads ? "See 1 and 5 video packs" : "See On Demand packs"}
                </Link>
            </p>
        </section>
    );
}

// Shows PlanGrid only once the billing data says no plan is running and none is waiting for payment
// (nothing while it loads). A client with an On Demand pack sees it as an upgrade.
export default function PlanPicker(props) {
    const { data } = useBilling();
    const { data: test } = useTestEdit();
    if (!data || hasLivePlan(data.subscriptions) || hasPendingFirstOrder(data)) return null;
    const hasPack = data.packages?.some((p) => !p.videos || (p.videosDelivered || 0) < p.videos);
    return (
        <PlanGrid
            credit={test?.testEdit?.credit || 0}
            {...(hasPack ? { title: "Want unlimited videos?", description: "Your pack stays as it is. A monthly plan adds unlimited requests and a dedicated team." } : {})}
            {...props}
        />
    );
}
