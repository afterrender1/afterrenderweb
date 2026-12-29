"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { checkoutHref, formatUsd } from "@/app/lib/checkout";
import { hasActivePlanBadge } from "@/app/lib/subscriptions";
import { trackInitiateCheckout } from "@/app/lib/metaPixel";
import { ADS_PERIODS, ADS_TIERS, QUARTERLY_DISCOUNT, adsPeriodPrice, adsPlanId } from "@/app/lib/adsPlans";
import { PLANS as ADS_PAGE_PLANS } from "@/components/applynow/data";
import { CALENDLY_URL } from "@/components/home/ui";
import { useBilling } from "./swr";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

// A plan the customer can still use: running, ending at period close, or in the renewal grace days (one shared rule)
export const hasLivePlan = hasActivePlanBadge;
// First orders still waiting for payment (a plan or pack already ordered: no $15 offer, no plan picker)
export const hasPendingFirstOrder = (billing) => Boolean(billing?.pendingOrders?.some((o) => o.itemType === "subscription" || o.itemType === "package"));

// A plan from the ads page (Standard, Premium, Dedicated Editor), with the same 1 video / 5 videos / Monthly choices as
// /apply-now-for-ultimate-editting (plan: that page's card, built from app/lib/adsPlans.js). Fixed prices, no Event
// discount; Monthly can be paid quarterly. Dedicated is sold after a call. credit: what checkout takes off this tier's
// subscription (from the server); packs never get it.
function AdsPlanCard({ tier, plan, credit }) {
    const pillGroup = usePillGroup();
    const modeIds = Object.keys(plan.modes);
    // Same default as the ads page: "1 video" where the plan sells one, else Monthly (Dedicated Editor)
    const [mode, setMode] = useState(plan.modes.single ? "single" : "monthly");
    const [quarterly, setQuarterly] = useState(false);
    const m = plan.modes[mode];
    const subscription = mode === "monthly";
    const canQuarterly = subscription && !tier.call && tier.periods.includes("quarterly");
    const period = canQuarterly && quarterly ? "quarterly" : "monthly";
    const price = subscription ? formatUsd(adsPeriodPrice(tier, period)) : m.price;
    const href = subscription ? (tier.call ? null : checkoutHref(adsPlanId(tier.id), period)) : m.href;
    const label = subscription && period === "quarterly" ? "Start quarterly" : m.cta;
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

            {modeIds.length > 1 ? (
                <div role="radiogroup" aria-label={`${tier.name} options`} className="mt-5 flex rounded-full border border-white/20 p-1">
                    {modeIds.map((id) => {
                        const on = id === mode;
                        return (
                            <button
                                key={id}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                onClick={() => setMode(id)}
                                className={`relative isolate h-8 flex-1 cursor-pointer rounded-full text-[12.5px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white ${
                                    on ? "font-semibold text-[#0b0710]" : "text-white/75 hover:text-white"
                                }`}
                            >
                                {on && <ActivePill layoutId={pillGroup} className="absolute inset-0 -z-10 rounded-full bg-[#ffffff]" />}
                                {plan.modes[id].label}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <p className="mt-5 flex h-10 items-center justify-center rounded-full border border-white/10 text-[12.5px] text-white/60">{tier.minimumNote}</p>
            )}

            <p className="mt-5 flex items-baseline gap-1.5" aria-live="polite">
                <span className="text-[38px] font-light leading-none tracking-[-0.04em] text-white tabular-nums">{price}</span>
                <span className="text-[14px] text-white/70">{m.unit}</span>
            </p>
            <p className="mt-2 text-[12.5px] text-white/55">
                {subscription ? ADS_PERIODS[period].billingCycle : m.note}
                {period === "quarterly" && <span className="text-[#f28b8b]"> · save {QUARTERLY_DISCOUNT}%</span>}
            </p>
            {canQuarterly && (
                <label className="mt-2.5 inline-flex w-fit cursor-pointer items-center gap-2 text-[12.5px] text-white/75 hover:text-white">
                    <input type="checkbox" checked={quarterly} onChange={(e) => setQuarterly(e.target.checked)} className="size-3.5 accent-[#f28b8b]" />
                    Pay quarterly, save {QUARTERLY_DISCOUNT}%
                </label>
            )}
            {subscription && !tier.call && credit > 0 && <p className="mt-1.5 text-[12.5px] font-medium text-[#f28b8b]">−{formatUsd(credit)} credit at checkout</p>}

            <ul className="mt-5 space-y-2.5 border-t border-white/10 pt-5">
                {tier.features.slice(0, 4).map((row) => (
                    <li key={row} className="flex gap-2.5 text-[13.5px] leading-snug text-white/85">
                        <Check size={15} strokeWidth={2} className="mt-0.5 shrink-0 text-[#f28b8b]" aria-hidden="true" />
                        {row}
                    </li>
                ))}
            </ul>

            <div className="mt-auto" />
            {tier.call ? (
                <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={ctaClass}>
                    Book a call
                    <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </a>
            ) : (
                <Link href={href} onClick={trackInitiateCheckout} className={ctaClass}>
                    {label}
                    <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
            )}
        </li>
    );
}

// The plans a customer can start from the dashboard: always the ads page plans (Standard, Premium, Dedicated Editor
// with their 1 and 5 video packs), whatever page they came from. Basic, Plus and Ultra are sold on /pricing only (a
// customer already on one still renews it from its subscription card). Shown while no plan is running. Each card
// goes to the normal checkout; the credit shown is the one checkout takes off (billing.adsCredits, from the server).
// `compact`: inside the start modal (its header carries the title).
export function PlanGrid({ compact = false, className = "mt-8", title = "Pick your plan", description = "Pay per video, or go monthly for unlimited requests. No contracts." }) {
    const { data: billing } = useBilling();
    return (
        <section aria-labelledby={compact ? undefined : "plan-picker-heading"} aria-label={compact ? "Plans" : undefined} className={compact ? "" : className}>
            <div className={`mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between ${compact ? "text-white" : ""}`}>
                <div className={compact ? "contents" : undefined}>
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
            </div>
            <ul className="grid gap-4 lg:grid-cols-3">
                {ADS_TIERS.map((tier) => (
                    <AdsPlanCard key={tier.id} tier={tier} plan={ADS_PAGE_PLANS.find((p) => p.id === tier.id)} credit={billing?.adsCredits?.[tier.id] || 0} />
                ))}
            </ul>
        </section>
    );
}

// Shows PlanGrid only once the billing data says no plan is running and none is waiting for payment
// (nothing while it loads). A client with an On Demand pack sees it as an upgrade.
// `variant`: "start" shows it only to a client with nothing running (the dashboard puts it first), "upgrade" only to
// a client with a pack in use (below their pack); left out, both.
export default function PlanPicker({ variant }) {
    const { data } = useBilling();
    if (!data || hasLivePlan(data.subscriptions) || hasPendingFirstOrder(data)) return null;
    const hasPack = data.packages?.some((p) => !p.videos || (p.videosDelivered || 0) < p.videos);
    if ((variant === "start" && hasPack) || (variant === "upgrade" && !hasPack)) return null;
    return (
        <PlanGrid {...(variant === "start" ? { className: "mb-8" } : {})} {...(hasPack ? { title: "Want unlimited videos?", description: "Your pack stays as it is. A monthly plan adds unlimited requests and a dedicated team." } : {})} />
    );
}
