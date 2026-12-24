import React from "react";
import Link from "next/link";
import { getActiveEvent } from "@/app/lib/heroEvents";
import JsonLd from "@/components/JsonLd";
import { KEYWORDS, pageMetadata, jsonLdGraph, webPageJsonLd, breadcrumbJsonLd } from "@/app/lib/seo";
import SiteShell from "@/components/home/SiteShell";
import PageHero, { HeroChecks, HeroChips } from "@/components/home/PageHero";
import StartLink from "@/components/home/StartLink";
import { Benefits, CtaBand, SuccessStories } from "@/components/home/proof";
import { Spark, btnGhost, btnPrimary } from "@/components/home/ui";
import WorkGallery from "@/components/work/WorkGallery";

// Event changes revalidate this page immediately; this is just a safety net
export const revalidate = 600;

const TITLE = "Video Editing Portfolio: Reels, YouTube & Ads";
const DESCRIPTION =
  "Explore AfterRender's video editing portfolio: short-form Reels and TikToks, long-form YouTube edits, SaaS explainers, ads and motion graphics for US brands.";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/our-work",
  keywords: [
    "video editing portfolio",
    "video editor portfolio",
    "video editing examples",
    "video editing samples",
    ...KEYWORDS.shortForm,
    ...KEYWORDS.youtube,
  ],
});

const OurWorkPage = async () => {
  const event = await getActiveEvent();

  return (
    <SiteShell
      before={
        <JsonLd
          data={jsonLdGraph(
            webPageJsonLd({ path: "/our-work", name: TITLE, description: DESCRIPTION, type: "CollectionPage" }),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Our Work", path: "/our-work" },
            ])
          )}
        />
      }
    >
      <PageHero backgroundUrl={event?.backgroundUrl} labelledBy="ow-title">
        <HeroChips label="What we edit" items={["Short-form", "Real estate", "Montage", "Talking heads", "Long-form", "SaaS"]} />
        <h1 id="ow-title" className="ar-display max-w-[760px] text-[44px] leading-[1.06] sm:text-[64px] lg:text-[78px]">
          Your Brand&apos;s Next Big Moment <strong>Starts Here.</strong>
        </h1>
        <p className="mt-6 max-w-[600px] text-[17px] font-light leading-[1.5] text-white/80 sm:text-[19.5px] lg:mt-8">
          7,000+ videos delivered for creators, coaches and brands. Here&apos;s a look at what we make.
        </p>
        <div className="mt-8 flex flex-col gap-2.5 self-stretch sm:flex-row sm:items-center sm:self-auto">
          <StartLink className={`${btnPrimary} sm:!px-[26px]`}>
            Get my $15 video
            <Spark />
          </StartLink>
          <Link href="/pricing" className={`${btnGhost} sm:!px-[26px]`}>
            See plans
          </Link>
        </div>
        <HeroChecks items={["Your own client dashboard", "Unlimited revisions on plans", "No contract"]} />
      </PageHero>
      <WorkGallery />
      <Benefits />
      <SuccessStories />
      <CtaBand />
    </SiteShell>
  );
};

export default OurWorkPage;
