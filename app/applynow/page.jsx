import React from "react";
import { ArrowDown } from "lucide-react";
import FloatWhatsappButton from "@/components/FloatWhatsappButton";
import ScrollToBooking from "@/components/ScrollToBooking";
import ShortsCoverflow from "@/components/ShortsCoverflow";
import ApplyTestimonials from "@/components/ApplyTestimonials";
import LongFormShowcase from "@/components/LongFormShowcase";
import JsonLd from "@/components/JsonLd";
import DarkCalendly from "@/components/home/DarkCalendly";
import Faq from "@/components/home/Faq";
import HomeFooter from "@/components/home/HomeFooter";
import PageHero, { HeroChecks } from "@/components/home/PageHero";
import StartLink from "@/components/home/StartLink";
import Pricing from "@/components/home/Pricing";
import ComparePlans from "@/components/pricing/ComparePlans";
import { Container, Spark, btnGhost, btnPrimary } from "@/components/home/ui";
import { TEST_EDIT } from "@/app/lib/testEdit";
import { APPLY_FAQS } from "@/app/lib/faqData";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { Manrope } from "@/app/lib/fonts";
import { pageMetadata, faqJsonLd, jsonLdGraph } from "@/app/lib/seo";

export const metadata = pageMetadata({
  title: "Book a Free Video Editing Consultation",
  description:
    "Unlimited video editing for a flat monthly fee. Book a free strategy session with AfterRender and hand off post-production for good.",
  path: "/applynow",
  keywords: ["video editing consultation", "book a call with a video editor", "video editing strategy call", "hire video editing agency"],
});

// Prices come from the live event; refresh the page at least every 10 minutes (like /pricing)
export const revalidate = 600;

const CALENDLY_URL = "https://calendly.com/afterrenderagency/new-meeting?hide_landing_page_details=1&hide_gdpr_banner=1";

const manrope = Manrope({ subsets: ["latin"], weight: ["200", "300", "400", "500", "600", "700", "800"] });

// The $15 test edit for new clients (details from app/lib/testEdit.js)
const TEST_EDIT_POINTS = [
  "1 short-form video",
  `Delivered in ${TEST_EDIT.dueHours} hours`,
  `${TEST_EDIT.revisions} revision included`,
  `$${TEST_EDIT.price} off your first plan`,
];

const showcaseTitle = "ar-display text-[36px] sm:text-[48px] lg:text-[56px]";

export default async function ApplyNowPage() {
  // Live prices / offer from admin → Events, same as /pricing
  const event = await getActiveEvent();

  return (
    <div className={`ar-site ar-scale ${manrope.variable} ${manrope.className} min-h-screen overflow-x-clip`}>
      <JsonLd data={jsonLdGraph(faqJsonLd(APPLY_FAQS, "/applynow"))} />

      <main id="main-content">
        <PageHero backgroundUrl={event?.backgroundUrl} labelledBy="applynow-title" align="center">
          <StartLink className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.06] py-1.5 pl-1.5 pr-4 text-[14px] text-white/85 transition-colors duration-300 hover:border-white/35 hover:text-white">
            <span className="rounded-full bg-ar-coral px-2.5 py-1 text-[12.5px] font-semibold text-[#0b0710]">New client?</span>
            Try your first video for ${TEST_EDIT.price}
          </StartLink>
          <h1 id="applynow-title" className="ar-display max-w-[900px] text-[42px] leading-[1.06] sm:text-[60px] lg:text-[74px]">
            Unlimited Video Editing For A <strong>Flat Monthly Fee!</strong>
          </h1>
          <p className="mt-6 text-[18px] font-medium sm:text-[21px]">High-converting videos that grow your brand without spending hours editing!</p>
          <p className="mx-auto mt-3 max-w-xl text-[16.5px] font-light leading-[1.55] text-white/75">
            We turn your raw footage into high-impact, retention-focused content designed to convert. You record, we handle the rest.
          </p>
          <div className="mt-9 flex w-full flex-col items-center justify-center gap-2.5 sm:w-auto sm:flex-row">
            <StartLink className={`${btnPrimary} w-full sm:w-auto sm:!px-[26px]`}>
              Get my ${TEST_EDIT.price} video
              <Spark />
            </StartLink>
            <ScrollToBooking className={`${btnGhost} w-full sm:w-auto sm:!px-[26px]`}>
              Book a free strategy session
              <ArrowDown size={17} aria-hidden="true" />
            </ScrollToBooking>
          </div>
          <div className="flex justify-center [&_ul]:justify-center">
            <HeroChecks items={TEST_EDIT_POINTS} />
          </div>
        </PageHero>

        {/* Booking */}
        <section id="book" aria-labelledby="book-title" className="scroll-mt-6 pt-24 lg:pt-[120px]">
          <Container>
            <div className="ar-reveal mx-auto max-w-[760px] text-center">
              <h2 id="book-title" className={showcaseTitle}>
                Ready To Never Edit A <strong>Video Again?</strong>
              </h2>
              <p className="mt-5 text-[17px] font-light leading-[1.6] text-white/75">
                Let&apos;s chat about your current content goals, see how our unlimited editing flow fits your routine and show you how easy it is to hand off
                post-production for good.
              </p>
            </div>
            <div className="mx-auto mt-10 max-w-[1040px]">
              <DarkCalendly url={CALENDLY_URL} title="Book a free strategy session with AfterRender" className="h-[1080px] sm:h-[820px]" />
            </div>
          </Container>
        </section>

        {/* Shorts showcase */}
        <section aria-labelledby="shorts-title" className="overflow-hidden pt-28 lg:pt-[150px]">
          <Container>
            <div className="ar-reveal mx-auto max-w-[820px] text-center">
              <h2 id="shorts-title" className={showcaseTitle}>
                We Turn Raw Video Files Into Your <strong>Highest-Converting Short-Form Assets</strong>
              </h2>
              <p className="mt-5 text-[17px] font-light leading-[1.6] text-white/75">
                Stop sacrificing your sleep.
                <br />
                Hand over the chaos, we&apos;ll make it scroll-stopping.
              </p>
            </div>
            <div className="mt-10 sm:mt-14">
              <ShortsCoverflow />
            </div>
          </Container>
        </section>

        {/* Client results (content in app/data/applyTestimonials.json) */}
        <ApplyTestimonials />

        {/* Memberships: the same plan cards as the homepage and /pricing */}
        <div id="memberships" className="scroll-mt-6">
          <Pricing prices={event?.prices} offer={event?.offer} />
        </div>

        <ComparePlans />

        {/* Long-form showcase */}
        <section aria-labelledby="longform-title" className="overflow-hidden pt-28 lg:pt-[150px]">
          <Container>
            <div className="ar-reveal mx-auto max-w-[820px] text-center">
              <h2 id="longform-title" className={showcaseTitle}>
                Rescue Your Content From <strong>The Long-Form Graveyard</strong>
              </h2>
              <p className="mt-5 text-[17px] font-light leading-[1.6] text-white/75">
                Close the editor and step away from the keyboard. We&apos;ll make every minute count.
              </p>
            </div>
            <div className="mt-10 sm:mt-14">
              <LongFormShowcase />
            </div>
          </Container>
        </section>

        <Faq
          items={APPLY_FAQS}
          id="applynow-faq"
          light="The Questions Everyone Asks"
          bold="Before They Ditch Editing."
          aside={
            <div className="mt-10 lg:mt-[44px]">
              <p className="text-[17px] font-light text-white/75">Still have questions?</p>
              <ScrollToBooking className="mt-4 inline-flex h-[50px] items-center rounded-full border border-white/40 px-6 text-[15.5px] font-medium transition-[background-color,border-color] duration-300 hover:border-white/80 hover:bg-white/[0.06]">
                Book a call
              </ScrollToBooking>
            </div>
          }
        />
      </main>

      <FloatWhatsappButton />
      <HomeFooter />
    </div>
  );
}
