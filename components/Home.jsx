import { Suspense } from "react";
import { Manrope } from "@/app/lib/fonts";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { getAllVideoReviews } from "@/app/lib/videoReviews";
import { withPricingDefaults } from "@/app/lib/pricingPlans";
import { formatUsd } from "@/app/lib/checkout";
import HomeHero from "./home/HomeHero";
import Work from "./home/Work";
import Pricing from "./home/Pricing";
import Faq from "./home/Faq";
import ContactCta from "./home/ContactCta";
import HomeFooter from "./home/HomeFooter";
import VideoReviewsRow from "./home/VideoReviewsRow";
import { Audience, Guarantee, ServicesGrid, Steps, TestOffer, Testimonials } from "./home/sections";

const manrope = Manrope({ subsets: ["latin"], weight: ["200", "300", "400", "500", "600", "700", "800"] });

// Client video reviews are read on the server so names and roles are in the HTML; the rest of
// the page never waits for them (Suspense). null from the loader = fetch in the browser instead.
async function LoadedVideoReviews() {
  const reviews = await getAllVideoReviews();
  return <VideoReviewsRow initialVideos={reviews} />;
}

// "$15 / Basic / Plus / Ultra" under the hero, from the live monthly prices (and live discount)
function priceStripFor(event) {
  const prices = withPricingDefaults(event?.prices);
  const discount = event?.offer?.discountPercent > 0 ? event.offer.discountPercent : 0;
  const plan = (id, label) => {
    const base = prices[id].monthly;
    const price = discount ? Math.round(base * (1 - discount / 100)) : base;
    return { label, price: `${formatUsd(price)}/mo`, was: discount ? formatUsd(base) : null };
  };
  return [{ label: "First video", price: "$15" }, plan("basic", "Basic"), plan("plus", "Plus"), plan("ultra", "Ultra")];
}

export default async function Home() {
  // null when no event is live (or the DB is unreachable): default look and prices
  const event = await getActiveEvent();

  return (
    <div className={`ar-site ar-scale ${manrope.variable} ${manrope.className} min-h-screen overflow-x-clip`}>
      <main id="main-content">
        <HomeHero event={event} priceStrip={priceStripFor(event)} />
        <Audience />
        <ServicesGrid />
        <Work />
        <Testimonials
          videoReviews={
            <Suspense fallback={<VideoReviewsRow pending />}>
              <LoadedVideoReviews />
            </Suspense>
          }
        />
        <Steps />
        <TestOffer />
        <Pricing prices={event?.prices} offer={event?.offer} />
        <Guarantee />
        <Faq />
        <ContactCta />
      </main>
      <HomeFooter />
    </div>
  );
}
