"use client";

import { useState } from "react";
import Link from "next/link";
import { BILLING_PERIODS, withPricingDefaults } from "@/app/lib/pricingPlans";
import { PLANS } from "@/app/lib/planDetails";
import { checkoutHref, formatUsd } from "@/app/lib/checkout";
import { trackInitiateCheckout } from "@/app/lib/metaPixel";
import { cloudinaryImage, cloudinarySrcSet } from "@/app/lib/cloudinaryUrl";
import HomeNav from "@/components/home/HomeNav";
import { rowsFor } from "@/components/home/Pricing";
import { CALENDLY_URL, Container } from "@/components/home/ui";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

const TAB = { monthly: "Monthly", quarterly: "Quarterly", semiAnnual: "Semi-annual" };
const BILLED = { monthly: "Billed monthly", quarterly: "Billed every 3 months", semiAnnual: "Billed every 6 months" };
const START = { monthly: "Start monthly", quarterly: "Start quarterly", semiAnnual: "Start 6-month plan" };

const linkCls = "text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-white";

// "save 10%" (or "save up to 12%" when the plans differ) for a longer billing period, from the live prices
function savingFor(prices, period) {
  if (period === "monthly") return null;
  const all = PLANS.map(({ id }) => Math.round((1 - prices[id][period] / prices[id].monthly) * 100)).filter((n) => n > 0);
  if (!all.length) return null;
  const min = Math.min(...all);
  const max = Math.max(...all);
  return min === max ? `save ${min}%` : `save up to ${max}%`;
}

function PeriodSwitch({ value, onChange, prices }) {
  const pillGroup = usePillGroup();
  return (
    <div
      role="radiogroup"
      aria-label="Billing period"
      className="inline-flex max-w-full rounded-full border border-white/30 p-1 backdrop-blur-sm"
    >
      {BILLING_PERIODS.map(({ id }) => {
        const on = id === value;
        const saving = savingFor(prices, id);
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(id)}
            className={`relative isolate h-10 cursor-pointer whitespace-nowrap rounded-full px-4 text-[14px] transition-[background-color,color] duration-300 ease-[var(--ease-ar)] sm:h-11 sm:px-[22px] sm:text-[15px] ${
              on ? "font-medium text-[#0b0710]" : "text-white/85 hover:text-white"
            }`}
          >
            {on && <ActivePill layoutId={pillGroup} className="absolute inset-0 -z-10 rounded-full bg-white" />}
            {TAB[id]}
            {saving && <span className="hidden sm:inline"> · {saving}</span>}
          </button>
        );
      })}
    </div>
  );
}

function PlanCard({ plan, period, prices, discount }) {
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
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[28px] font-normal tracking-[-0.03em]">{plan.name}</h3>
        {featured && (
          <span className="rounded-full border border-white/50 px-3 py-1 text-[12.5px] font-medium text-white/90">Most popular</span>
        )}
      </div>
      <p className="mt-3 min-h-[48px] text-[15.5px] font-light leading-[1.5] text-white/75">{plan.pitch}</p>

      <p className="mt-8 flex flex-wrap items-baseline gap-x-2">
        {discount > 0 && (
          <>
            <span className="sr-only">Was {formatUsd(base)}, now</span>
            <s aria-hidden="true" className="text-[22px] font-extralight text-white/45">
              {formatUsd(base)}
            </s>
          </>
        )}
        <span className="text-[56px] font-extralight leading-none tracking-[-0.05em] sm:text-[64px] lg:text-[48px] xl:text-[64px]">
          {formatUsd(price)}
        </span>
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
        {rowsFor(plan, period).map((row) => (
          <li key={row} className="border-b border-white/15 py-3.5 text-[16px] leading-snug text-white/90">
            {row}
          </li>
        ))}
      </ul>
    </li>
  );
}

// Hero + plan cards of /pricing. One billing switch drives all three cards.
// `prices`: live plan prices (admin → Events), `offer`: live offer (badge + real discount),
// `backgroundUrl`: live event background (shown toned down behind the hero).
export default function PricingPlans({ prices: livePrices = null, offer = null, backgroundUrl = null }) {
  const [period, setPeriod] = useState("monthly");
  const prices = withPricingDefaults(livePrices);
  const discount = offer?.discountPercent > 0 ? offer.discountPercent : 0;

  return (
    <>
      <section aria-labelledby="pricing-title" className="p-2 sm:p-3">
        <div className="relative overflow-hidden rounded-[22px] bg-[#120a12] sm:rounded-[28px]">
          {backgroundUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cloudinaryImage(backgroundUrl, { width: 1920 })}
              srcSet={cloudinarySrcSet(backgroundUrl, [640, 960, 1280, 1920, 2560])}
              sizes="100vw"
              alt=""
              aria-hidden="true"
              fetchPriority="high"
              decoding="async"
              onError={(e) => (e.currentTarget.style.display = "none")}
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_12%_52%,rgba(88,44,76,0.95)_0%,rgba(52,26,45,0.55)_42%,rgba(18,10,18,0)_78%)]"
          />

          <Container className="relative !px-4 sm:!px-6 lg:!px-[68px]">
            <HomeNav />

            <div className="ar-rise flex flex-col items-center pb-14 pt-14 text-center sm:pb-20 sm:pt-[88px] lg:pb-[80px] lg:pt-[100px]">
              {offer && (
                <span
                  className="mb-7 inline-flex h-[34px] items-center rounded-lg px-3.5 text-[14px] font-semibold text-white"
                  style={{ backgroundColor: offer.badgeColor }}
                >
                  {offer.text}
                </span>
              )}
              <h1 id="pricing-title" className="ar-display text-[37px] leading-[1.08] min-[400px]:text-[40px] sm:text-[64px] lg:text-[78px]">
                Unlimited Creatives.
                <br />
                <strong>One Subscription.</strong>
              </h1>
              <p className="mt-6 max-w-[600px] text-[17px] font-light leading-[1.5] text-white/80 sm:text-[19.5px] lg:mt-8">
                One monthly plan for all your short-form, long-form and design edits. Unlimited requests and revisions, no contracts.
              </p>
              <div className="mt-8 lg:mt-[30px]">
                <PeriodSwitch value={period} onChange={setPeriod} prices={prices} />
              </div>
            </div>
          </Container>
        </div>
      </section>

      <section id="plans" aria-label="Plans" className="scroll-mt-6 pt-14 lg:pt-[80px]">
        <Container>
          <ul className="grid gap-5 lg:grid-cols-3 lg:gap-4 xl:gap-5">
            {PLANS.map((plan) => (
              <PlanCard key={plan.id} plan={plan} period={period} prices={prices} discount={discount} />
            ))}
          </ul>

          <div className="ar-reveal mt-10 max-w-[820px] space-y-1.5 text-[16px] font-light leading-[1.75] text-white/75 lg:mt-[60px]">
            <p>Bought the $15 video? It comes off your first plan. Prefer paying per project? <Link href="/pricing/on-demand" className={linkCls}>See On Demand packs</Link>.</p>
            <p>
              Not sure which plan fits?{" "}
              <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={linkCls}>
                Book a call
              </a>{" "}
              and we&apos;ll help you pick.
            </p>
          </div>
        </Container>
      </section>
    </>
  );
}
