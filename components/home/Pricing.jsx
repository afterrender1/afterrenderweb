"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BILLING_PERIODS, withPricingDefaults } from "@/app/lib/pricingPlans";
import { PLANS } from "@/app/lib/planDetails";
import { checkoutHref, formatUsd } from "@/app/lib/checkout";
import { trackInitiateCheckout } from "@/app/lib/metaPixel";
import { Container, Heading } from "./ui";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

const PERIOD_TABS = { monthly: "Monthly", quarterly: "Quarterly", semiAnnual: "6 months" };
const BILLED = { monthly: "Billed monthly", quarterly: "Billed every 3 months", semiAnnual: "Billed every 6 months" };
const START = { monthly: "Start monthly", quarterly: "Start quarterly", semiAnnual: "Start 6-month plan" };
const ROWS = 6;

const note = (f) => {
  const label = f.label.replace(/\*+$/, "");
  return f.note ? `${label} ${f.note}` : label;
};

// The card's list, all from the plan data the pricing page uses: monthly output, standard
// delivery times, then the plan's features for the chosen billing period.
export function rowsFor(plan, periodId) {
  const [short, long] = plan.output;
  const rows = [`${short.count} short-form and ${long.count} long-form a month`];
  for (const d of plan.standard) rows.push(`${d.label}: ${d.time.toLowerCase()}${d.batch ? ` (${d.batch.toLowerCase()})` : ""}`);
  const inherits = plan.featuresTitle.match(/in (\w+) and also/i)?.[1];
  if (inherits) rows.push(`Everything in ${inherits.charAt(0) + inherits.slice(1).toLowerCase()}`);
  const features = Array.isArray(plan.features) ? plan.features : plan.features[periodId];
  rows.push(...features.map(note));
  const wedding = plan.complex.find((c) => /wedding/i.test(c.label));
  if (wedding) rows.push(`${wedding.label} in ${wedding.time}`);
  return rows.slice(0, ROWS);
}

function PeriodToggle({ plan, value, onChange }) {
  const pillGroup = usePillGroup();
  return (
    <div role="radiogroup" aria-label={`${plan.name} billing period`} className="mt-7 grid grid-cols-3 rounded-full border border-white/35 p-1">
      {BILLING_PERIODS.map((p) => {
        const on = p.id === value;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(p.id)}
            className={`relative isolate h-10 cursor-pointer rounded-full text-[14.5px] lg:text-[13px] xl:text-[14.5px] transition-[background-color,color] duration-300 ease-[var(--ease-ar)] ${
              on ? "font-medium text-[#0b0710]" : "text-white/85 hover:text-white"
            }`}
          >
            {on && <ActivePill layoutId={pillGroup} className="absolute inset-0 -z-10 rounded-full bg-white" />}
            {PERIOD_TABS[p.id]}
          </button>
        );
      })}
    </div>
  );
}

function PlanCard({ plan, prices, discount }) {
  const [period, setPeriod] = useState("monthly");
  const base = prices[plan.id][period];
  const price = discount ? Math.round(base * (1 - discount / 100)) : base;
  const monthly = prices[plan.id].monthly;
  const saving = period !== "monthly" && monthly > base ? Math.round((1 - base / monthly) * 100) : 0;
  const featured = Boolean(plan.featured);

  return (
    <li
      className={`ar-reveal flex flex-col rounded-[32px] border px-7 pb-9 pt-8 sm:px-9 lg:px-6 xl:px-9 ${
        featured
          ? "border-white/45 bg-[linear-gradient(180deg,#7b4868_0%,#4e2b43_42%,#21121b_100%)]"
          : "border-white/20 bg-ar-surface"
      }`}
    >
      <h3 className="text-[28px] font-normal tracking-[-0.03em]">{plan.name}</h3>
      <p className="mt-2 min-h-[48px] text-[15.5px] font-light leading-[1.5] text-white/75">{plan.pitch}</p>
      <PeriodToggle plan={plan} value={period} onChange={setPeriod} />

      <p className="mt-9 flex items-baseline gap-2">
        {discount > 0 && (
          <>
            <span className="sr-only">Was {formatUsd(base)}, now</span>
            <s aria-hidden="true" className="text-[22px] font-extralight text-white/45">
              {formatUsd(base)}
            </s>
          </>
        )}
        <span className="text-[56px] font-extralight leading-none tracking-[-0.05em] sm:text-[64px] lg:text-[48px] xl:text-[64px]">{formatUsd(price)}</span>
        <span className="text-[19px] font-light text-white/80">/month</span>
      </p>
      <p className="mt-6 text-[14.5px] text-white/65">
        {BILLED[period]}
        {saving > 0 && <span className="text-ar-coral"> · save {saving}%</span>}
      </p>

      <Link
        href={checkoutHref(plan.id, period)}
        onClick={trackInitiateCheckout}
        className={`mt-6 inline-flex h-[52px] items-center justify-center rounded-full text-[16px] font-semibold transition-[background-color,border-color,box-shadow] duration-300 ${
          featured
            ? "bg-white text-[#0b0710] hover:bg-[#f3eef2] hover:shadow-[0_10px_30px_-12px_rgba(255,255,255,0.5)]"
            : "border border-white/40 hover:border-white/80 hover:bg-white/[0.06]"
        }`}
      >
        {START[period]}
      </Link>

      <ul className="mt-7">
        {rowsFor(plan, period).map((row, i, all) => (
          <li key={row} className={`py-3.5 text-[16px] leading-snug text-white/90 ${i < all.length - 1 ? "border-b border-white/15" : ""}`}>
            {row}
          </li>
        ))}
      </ul>
    </li>
  );
}

// `prices`: live plan prices (admin → Events), `offer`: live event offer (discount + label)
export default function Pricing({ prices = null, offer = null }) {
  const pricing = withPricingDefaults(prices);
  const discount = offer?.discountPercent > 0 ? offer.discountPercent : 0;

  return (
    <section id="pricing" aria-labelledby="home-pricing" className="scroll-mt-6 pt-28 lg:pt-[150px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div>
            {offer && (
              <span
                className="mb-6 inline-flex h-8 items-center rounded-full px-3.5 text-[13.5px] font-semibold text-white"
                style={{ backgroundColor: offer.badgeColor }}
              >
                {offer.text}
              </span>
            )}
            <Heading id="home-pricing" light="Simple Plans." bold="No Contracts." breakBold className="lg:!text-[70px]" />
          </div>
          <p className="max-w-[440px] text-[17px] font-light leading-[1.6] text-white/75 xl:mb-2">
            Start with the $15 video, or go straight to a plan. Prefer paying per project?{" "}
            <Link href="/pricing/on-demand" className="text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-white">
              See On Demand packs
            </Link>
            .
          </p>
        </div>

        <ul className="mt-12 grid gap-5 lg:mt-[56px] lg:grid-cols-3 lg:gap-4 xl:gap-5">
          {PLANS.map((plan) => (
            <PlanCard key={plan.id} plan={plan} prices={pricing} discount={discount} />
          ))}
        </ul>

        <div className="mt-8 flex justify-center">
          <Link href="/pricing" className="group inline-flex items-center gap-1.5 text-[15.5px] text-white/70 transition-colors hover:text-white">
            Compare every feature
            <ArrowUpRight size={18} strokeWidth={1.75} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
