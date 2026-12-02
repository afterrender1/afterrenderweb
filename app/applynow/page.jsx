import React from "react";
import Script from "next/script";
import { ArrowDown } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatWhatsappButton from "@/components/FloatWhatsappButton";
import ScrollToBooking from "@/components/ScrollToBooking";
import { Plus_Jakarta_Sans, Playfair_Display } from "@/app/lib/fonts";
import { pageMetadata } from "@/app/lib/seo";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
const playfair = Playfair_Display({ subsets: ["latin"], style: ["italic", "normal"], weight: ["400", "600", "700"] });

export const metadata = pageMetadata({
  title: "Book a Free Video Editing Consultation",
  description:
    "Unlimited video editing for a flat monthly fee. Book a free strategy session with AfterRender and hand off post-production for good.",
  path: "/applynow",
  keywords: ["video editing consultation", "book a call with a video editor", "video editing strategy call", "hire video editing agency"],
});

const CALENDLY_URL =
  "https://calendly.com/afterrenderagency/new-meeting?hide_landing_page_details=1&hide_gdpr_banner=1&background_color=fafafa&text_color=0a2540&primary_color=48a2ff";

export default function ApplyNowPage() {
  return (
    <div className={`${jakarta.className} min-h-screen bg-[#FAFAFA] text-gray-950 flex flex-col`}>
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="px-4 sm:px-6 lg:px-8 pt-32 sm:pt-40 pb-16 sm:pb-24">
          <div className="mx-auto max-w-3xl text-center">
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
        <section id="book" className="scroll-mt-20 px-4 sm:px-6 lg:px-8 pb-20 sm:pb-28">
          <div className="mx-auto max-w-5xl">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-[28px] sm:text-4xl font-extrabold tracking-tight text-gray-950 leading-tight">
                Ready to Never Edit a <span className={`${playfair.className} italic font-normal`}>Video Again?</span>
              </h2>
              <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-gray-600">
                Let&apos;s chat about your current content goals, see how our unlimited editing flow fits your routine and show you how easy it is to hand off
                post-production for good.
              </p>
            </div>

            <div className="mt-8 sm:mt-10 overflow-hidden">
              <div className="calendly-inline-widget w-full" data-url={CALENDLY_URL} style={{ minWidth: "300px", height: "720px" }} />
            </div>
          </div>
        </section>
      </main>

      <FloatWhatsappButton />
      <Script type="text/javascript" src="https://assets.calendly.com/assets/external/widget.js" strategy="lazyOnload" />
      <Footer theme="light" />
    </div>
  );
}
