import React, { Suspense } from "react";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { OnDemandPackagesJsonLd } from "@/components/PricingJsonLd";
import { KEYWORDS, pageMetadata, jsonLdGraph, webPageJsonLd, breadcrumbJsonLd } from "@/app/lib/seo";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { withPricingDefaults } from "@/app/lib/pricingPlans";
import { formatUsd } from "@/app/lib/checkout";
import SiteShell from "@/components/home/SiteShell";
import PageHero, { HeroChecks } from "@/components/home/PageHero";
import Faq from "@/components/home/Faq";
import { CALENDLY_URL, Spark, btnGhost, btnPrimary } from "@/components/home/ui";
import OnDemandPacks from "@/components/pricing/OnDemandPacks";
import { GoMonthly, HowItWorks } from "@/components/pricing/OnDemandSections";

const TITLE = "Pay-Per-Project Video Editing Packages";
const DESCRIPTION =
  "Get high quality videos edited without a monthly subscription. Pre-paid short-form, real estate and YouTube video editing packages from AfterRender.";

// The On Demand packages are live, so the page is indexable and listed in the sitemap
export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/pricing/on-demand",
  keywords: [
    ...KEYWORDS.pricing.slice(6),
    "video editing packages",
    "short form video editing packages",
    "real estate video editing packages",
    "YouTube video editing packages",
    ...KEYWORDS.shortForm.slice(0, 6),
  ],
});

// Event changes revalidate this page immediately; this is just a safety net
export const revalidate = 600;

// Lowest live monthly plan price (with the live discount) for the "Go Monthly" band
function plansFrom(event) {
  const prices = withPricingDefaults(event?.prices);
  const discount = event?.offer?.discountPercent > 0 ? event.offer.discountPercent : 0;
  const lowest = Math.min(prices.basic.monthly, prices.plus.monthly, prices.ultra.monthly);
  return formatUsd(discount ? Math.round(lowest * (1 - discount / 100)) : lowest);
}

export default async function OnDemandPricingPage() {
  // Live event (package prices, background). getActiveEvent never rejects; null = default prices.
  const eventPromise = getActiveEvent();
  const event = await eventPromise;

  return (
    <SiteShell
      before={
        <>
          <JsonLd
            data={jsonLdGraph(
              webPageJsonLd({ path: "/pricing/on-demand", name: TITLE, description: DESCRIPTION }),
              breadcrumbJsonLd([
                { name: "Home", path: "/" },
                { name: "Pricing", path: "/pricing" },
                { name: "On Demand", path: "/pricing/on-demand" },
              ])
            )}
          />
          <Suspense fallback={null}>
            <OnDemandPackagesJsonLd eventPromise={eventPromise} />
          </Suspense>
        </>
      }
    >
      <PageHero backgroundUrl={event?.backgroundUrl} labelledBy="od-title">
        <h1 id="od-title" className="ar-display max-w-[760px] text-[44px] leading-[1.06] sm:text-[64px] lg:text-[78px]">
          Pay Per Project. <strong>No Subscription.</strong>
        </h1>
        <p className="mt-6 max-w-[600px] text-[17px] font-light leading-[1.5] text-white/80 sm:text-[19.5px] lg:mt-8">
          Get high quality videos edited without a monthly plan. Pick a pack, send your footage, and we&apos;ll take it from there.
        </p>
        <div className="mt-8 flex flex-col gap-2.5 self-stretch sm:flex-row sm:items-center sm:self-auto">
          <Link href="#packages" className={`${btnPrimary} sm:!px-[26px]`}>
            See packages
            <Spark />
          </Link>
          <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={`${btnGhost} sm:!px-[26px]`}>
            Book a call
          </a>
        </div>
        <HeroChecks items={["Pay once", "No subscription", "No contract"]} />
      </PageHero>
      <OnDemandPacks prices={event?.prices} />
      <HowItWorks />
      <GoMonthly from={plansFrom(event)} />
      <Faq
        aside={
          <div className="mt-10 lg:mt-[44px]">
            <p className="text-[17px] font-light text-white/75">Still have questions?</p>
            <a
              href={CALENDLY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex h-[50px] items-center rounded-full border border-white/40 px-6 text-[15.5px] font-medium transition-[background-color,border-color] duration-300 hover:border-white/80 hover:bg-white/[0.06]"
            >
              Book a call
            </a>
          </div>
        }
      />
    </SiteShell>
  );
}
