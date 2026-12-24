import React, { Suspense } from "react";
import { Manrope } from "@/app/lib/fonts";
import { getAllVideoReviews } from "@/app/lib/videoReviews";
import PricingPlans from "@/components/pricing/PricingPlans";
import ComparePlans from "@/components/pricing/ComparePlans";
import EditingStyles from "@/components/pricing/EditingStyles";
import { Guarantee, Testimonials } from "@/components/home/sections";
import VideoReviewsRow from "@/components/home/VideoReviewsRow";
import Faq from "@/components/home/Faq";
import HomeFooter from "@/components/home/HomeFooter";
import { CALENDLY_URL } from "@/components/home/ui";
import { getActiveEvent } from "@/app/lib/heroEvents";
import JsonLd from "@/components/JsonLd";
import { SubscriptionPlansJsonLd } from "@/components/PricingJsonLd";
import { GENERAL_FAQS } from "@/app/lib/faqData";
import { KEYWORDS, pageMetadata, jsonLdGraph, webPageJsonLd, breadcrumbJsonLd, faqJsonLd } from "@/app/lib/seo";

// Event changes revalidate this page immediately; this is just a safety net
export const revalidate = 600;

const TITLE = "Video Editing Pricing & Unlimited Plans";
const DESCRIPTION =
  "Unlimited video editing and graphic design for one flat monthly price. Compare Basic, Plus and Ultra plans: unlimited revisions, next-day and same-day delivery.";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/pricing",
  keywords: [...KEYWORDS.pricing, ...KEYWORDS.core.slice(8, 16), ...KEYWORDS.wedding, ...KEYWORDS.design.slice(0, 6)],
});

const manrope = Manrope({ subsets: ["latin"], weight: ["200", "300", "400", "500", "600", "700", "800"] });

// Client video reviews are read on the server so names and roles are in the HTML; the rest of
// the page never waits for them (Suspense). null from the loader = fetch in the browser instead.
async function LoadedVideoReviews() {
  const reviews = await getAllVideoReviews();
  return <VideoReviewsRow initialVideos={reviews} />;
}

const PricingPage = async () => {
  // Live event (plan prices, offer, background). getActiveEvent never rejects; null = default prices.
  const eventPromise = getActiveEvent();
  const event = await eventPromise;

  return (
    <div className={`ar-site ar-scale ${manrope.variable} ${manrope.className} min-h-screen overflow-x-clip`}>
      <JsonLd
        data={jsonLdGraph(
          webPageJsonLd({ path: "/pricing", name: TITLE, description: DESCRIPTION }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Pricing", path: "/pricing" },
          ]),
          faqJsonLd(GENERAL_FAQS, "/pricing")
        )}
      />
      <Suspense fallback={null}>
        <SubscriptionPlansJsonLd eventPromise={eventPromise} />
      </Suspense>
      <main id="main-content">
        <PricingPlans prices={event?.prices} offer={event?.offer} backgroundUrl={event?.backgroundUrl} />
        <Guarantee />
        <ComparePlans />
        <EditingStyles />
        <Testimonials
          videoReviews={
            <Suspense fallback={<VideoReviewsRow pending />}>
              <LoadedVideoReviews />
            </Suspense>
          }
        />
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
      </main>
      <HomeFooter />
    </div>
  );
};

export default PricingPage;
