import React from "react";
import { ArrowDown } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatWhatsappButton from "@/components/FloatWhatsappButton";
import ScrollToBooking from "@/components/ScrollToBooking";
import ShortsCoverflow from "@/components/ShortsCoverflow";
import ApplyTestimonials from "@/components/ApplyTestimonials";
import CalendlyEmbed from "@/components/CalendlyEmbed";
import PricingHero from "@/components/PricingHero";
import CompareCompact from "@/components/CompareCompact";
import LongFormShowcase from "@/components/LongFormShowcase";
import PricingFAQ from "@/components/PricingFAQ";
import JsonLd from "@/components/JsonLd";
import { APPLY_FAQS } from "@/app/lib/faqData";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { Plus_Jakarta_Sans, Playfair_Display } from "@/app/lib/fonts";
import { pageMetadata, faqJsonLd, jsonLdGraph } from "@/app/lib/seo";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
const playfair = Playfair_Display({ subsets: ["latin"], style: ["italic", "normal"], weight: ["400", "600", "700"] });

export const metadata = pageMetadata({
  title: "Book a Free Video Editing Consultation",
  description:
    "Unlimited video editing for a flat monthly fee. Book a free strategy session with AfterRender and hand off post-production for good.",
  path: "/applynow",
  keywords: ["video editing consultation", "book a call with a video editor", "video editing strategy call", "hire video editing agency"],
});

// Prices come from the live event; refresh the page at least every 10 minutes (like /pricing)
export const revalidate = 600;

const CALENDLY_URL =
  "https://calendly.com/afterrenderagency/new-meeting?hide_landing_page_details=1&hide_gdpr_banner=1&background_color=fafafa&text_color=0a2540&primary_color=48a2ff";

const applyFaqHeading = (
  <>
    The Questions Everyone Asks{" "}
    <span className={`${playfair.className} italic font-normal text-transparent bg-clip-text bg-gradient-to-r from-[#1E6FE0] via-[#48A2FF] to-[#7CC0FF] pr-1`}>
      Before They Ditch Editing.
    </span>
  </>
);

export default function ApplyNowPage() {
  // Live prices / offer from admin → Events, same as /pricing. Not awaited: only the prices wait (shimmer).
  const eventPromise = getActiveEvent();

  return (
    <div className={`${jakarta.className} min-h-screen bg-[#FAFAFA] text-gray-950 flex flex-col`}>
      <JsonLd data={jsonLdGraph(faqJsonLd(APPLY_FAQS, "/applynow"))} />
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="px-4 sm:px-6 lg:px-8 pt-28 sm:pt-40 pb-14 sm:pb-24">
          <div className="mx-auto max-w-7xl text-center">
            <h1 className="text-[34px] leading-[1.12] sm:text-5xl md:text-[56px] font-extrabold tracking-tight text-gray-950">
              Unlimited Video Editing for a{" "}
              <span className={`${playfair.className} italic font-normal text-transparent bg-clip-text bg-gradient-to-r from-[#1E6FE0] via-[#48A2FF] to-[#7CC0FF] pr-1`}>Flat Monthly Fee!</span>
            </h1>
            <p className="mt-6 text-[17px] sm:text-xl font-semibold text-gray-900 leading-snug">
              High-converting videos that grow your brand without spending hours editing!
            </p>
            <p className="mt-3 mx-auto max-w-xl text-[15px] sm:text-base leading-relaxed text-gray-600">
              We turn your raw footage into high-impact, retention-focused content designed to convert. You record, we handle the rest.
            </p>
            <div className="mt-9">
              <ScrollToBooking className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[#0A2540] text-[15px] font-bold shadow-[0_10px_24px_-12px_rgba(72,162,255,0.8)] transition-all duration-200 hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]">
                Book a Free Strategy Session
                <ArrowDown className="w-4 h-4" aria-hidden="true" />
              </ScrollToBooking>
            </div>
          </div>
        </section>

        {/* Booking */}
        <section id="book" className="scroll-mt-20 px-4 sm:px-6 lg:px-8 pb-16 sm:pb-28">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-[28px] sm:text-4xl font-extrabold tracking-tight text-gray-950 leading-tight">
                Ready to Never Edit a <span className={`${playfair.className} italic font-normal`}>Video Again?</span>
              </h2>
              <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-gray-600">
                Let&apos;s chat about your current content goals, see how our unlimited editing flow fits your routine and show you how easy it is to hand off
                post-production for good.
              </p>
            </div>

            <div className="mt-6 sm:mt-10 -mx-4 sm:mx-0 overflow-hidden">
              <CalendlyEmbed url={CALENDLY_URL} className="h-[1080px] sm:h-[820px]" />
            </div>
          </div>
        </section>
        {/* Shorts showcase */}
        <section className="px-4 sm:px-6 lg:px-8 pb-16 sm:pb-32 overflow-hidden">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-[28px] sm:text-4xl md:text-[44px] font-extrabold tracking-tight text-gray-950 leading-[1.15]">
              We Turn Raw Video Files into Your{" "}
              <span className={`${playfair.className} italic font-normal text-transparent bg-clip-text bg-gradient-to-r from-[#1E6FE0] via-[#48A2FF] to-[#7CC0FF] pr-1`}>
                Highest-Converting Short-Form Assets
              </span>
            </h2>
            <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-gray-600">
              Stop sacrificing your sleep.
              <br />
              Hand over the chaos, we&apos;ll make it scroll-stopping.
            </p>
          </div>
          <div className="mt-10 sm:mt-14">
            <ShortsCoverflow />
          </div>
        </section>

        {/* Client results (content in app/data/applyTestimonials.json) */}
        <ApplyTestimonials serifClass={playfair.className} />
        {/* Memberships: the same plan cards as /pricing */}
        <section className="pb-8">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 text-center">
            <h2 className="text-[28px] sm:text-4xl md:text-[44px] font-extrabold tracking-tight text-gray-950 leading-[1.15]">
              Month-to-Month Editing Memberships{" "}
              <span className={`${playfair.className} italic font-normal text-transparent bg-clip-text bg-gradient-to-r from-[#1E6FE0] via-[#48A2FF] to-[#7CC0FF] pr-1`}>
                that Move at Your Speed.
              </span>
            </h2>
          </div>
          <PricingHero hideHeader id="memberships" eventPromise={eventPromise} />
        </section>

        <CompareCompact />

        {/* Long-form showcase */}
        <section className="px-4 sm:px-6 lg:px-8 pb-16 sm:pb-32 overflow-hidden">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-[28px] sm:text-4xl md:text-[44px] font-extrabold tracking-tight text-gray-950 leading-[1.15]">
              Rescue Your Content from{" "}
              <span className={`${playfair.className} italic font-normal text-transparent bg-clip-text bg-gradient-to-r from-[#1E6FE0] via-[#48A2FF] to-[#7CC0FF] pr-1`}>
                the Long-Form Graveyard
              </span>
            </h2>
            <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-gray-600">
              Close the editor and step away from the keyboard. We&apos;ll make every minute count.
            </p>
          </div>
          <div className="mt-10 sm:mt-14">
            <LongFormShowcase />
          </div>
        </section>

        <PricingFAQ faqs={APPLY_FAQS} heading={applyFaqHeading} bookingTargetId="book" />
      </main>

      <FloatWhatsappButton />
      <Footer theme="light" />
    </div>
  );
}
