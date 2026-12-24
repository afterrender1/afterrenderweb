"use client";

import Link from "next/link";
import { ON_DEMAND_PACKAGES, withPricingDefaults } from "@/app/lib/pricingPlans";
import { checkoutHref, formatUsd } from "@/app/lib/checkout";
import { trackInitiateCheckout } from "@/app/lib/metaPixel";
import { Container, Heading } from "@/components/home/ui";

const KIND = { short: "Short-form", realEstate: "Real estate", youtube: "YouTube" };
// The most picked pack, highlighted like the reference's featured card
const FEATURED = "realEstate5";

// Pre-paid packs with their live prices (admin → Events → Pricing). Packages are never discounted.
export default function OnDemandPacks({ prices = null }) {
  const pack = withPricingDefaults(prices).packages;

  return (
    <section id="packages" aria-labelledby="packages-title" className="scroll-mt-6 pt-24 lg:pt-[120px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <Heading id="packages-title" light="Editing" bold="Packages." />
          <p className="max-w-[340px] text-[17px] font-light leading-[1.6] text-white/75 lg:mb-2">
            Pre-paid, one-time packs. Buy one to start submitting projects.
          </p>
        </div>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-[56px] lg:grid-cols-3 lg:gap-5">
          {ON_DEMAND_PACKAGES.map(({ id, kind, videos, description }) => {
            const featured = id === FEATURED;
            return (
              <li
                key={id}
                className={`ar-reveal flex flex-col rounded-[28px] border px-7 pb-7 pt-7 ${
                  featured
                    ? "border-white/45 bg-[linear-gradient(180deg,#7b4868_0%,#4e2b43_45%,#21121b_100%)]"
                    : "border-white/15 bg-ar-surface"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[14px] font-medium text-ar-coral">{KIND[kind]}</p>
                  {featured && (
                    <span className="rounded-full border border-white/50 px-3 py-1 text-[12.5px] font-medium text-white/90">Most popular</span>
                  )}
                </div>
                <h3 className="mt-3 text-[24px] font-light tracking-[-0.02em]">
                  {videos} {videos === 1 ? "video" : "videos"}
                </h3>
                <p className="mt-6 flex items-baseline gap-2">
                  <span className="text-[52px] font-extralight leading-none tracking-[-0.05em]">{formatUsd(pack[id])}</span>
                  <span className="text-[15px] font-light text-white/65">one-time</span>
                </p>
                <p className="mt-5 flex-1 text-[15.5px] font-light leading-[1.5] text-white/70">{description}</p>
                <Link
                  href={checkoutHref(id)}
                  onClick={trackInitiateCheckout}
                  className={`mt-7 inline-flex h-[50px] items-center justify-center rounded-full text-[15.5px] font-semibold transition-[background-color,border-color] duration-300 ${
                    featured
                      ? "bg-white text-[#0b0710] hover:bg-[#f3eef2]"
                      : "border border-white/40 hover:border-white/80 hover:bg-white/[0.06]"
                  }`}
                >
                  Get started
                </Link>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
