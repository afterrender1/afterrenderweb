"use client";

// /UGC-Videos packages. Same card design as the subscription plans on /pricing (PricingHero), but
// "Get started" opens the Calendly booking for now (no checkout for these packages yet).
import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import { Plus_Jakarta_Sans, Playfair_Display } from "@/app/lib/fonts";
import { CALENDLY_URL } from "@/app/lib/seo";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  style: ["italic", "normal"],
  weight: ["400", "600", "700"],
});

export const UGC_PACKAGES = [
  {
    id: "starter",
    name: "Starter",
    price: 49,
    description: "Raw UGC video",
    pitch: "1 raw video, filmed by a real human creator",
    featuresTitle: "What's included",
    features: [
      "Filmed by a real human creator (male or female, your choice)",
      "40–45 seconds long",
      "Clean, unedited footage",
      "2 versions: 9:16 + 16:9",
    ],
    theme: "peach",
  },
  {
    id: "pro",
    name: "Pro",
    price: 99,
    description: "Edited and ready to run on Meta.",
    pitch: "1 video, professionally edited for Meta Ads",
    featuresTitle: "Everything in Starter, plus:",
    features: ["Professional editing for Meta Ads", "Captions, hook and CTA", "2 versions: 9:16 + 16:9"],
    theme: "indigo",
    featured: true,
  },
  {
    id: "growth",
    name: "Growth",
    price: 249,
    description: "3 UGC videos",
    pitch: "Save $48 compared with 3 Pro videos",
    featuresTitle: "What's included",
    features: ["Everything in Pro, for 3 videos", "Different hooks or angles to test", "Save $48 compared with 3 Pro videos"],
    theme: "sky",
  },
];

// Same tinted corners as the /pricing plan cards
const CARD_THEMES = {
  peach: {
    glow: "radial-gradient(120% 75% at 0% 0%, rgba(255,190,160,0.55) 0%, rgba(255,222,205,0.28) 35%, rgba(255,255,255,0) 65%)",
    pattern: null,
    check: "text-[#D9784C]",
  },
  indigo: {
    glow: "radial-gradient(120% 80% at 50% 0%, rgba(150,165,255,0.45) 0%, rgba(205,212,255,0.25) 40%, rgba(255,255,255,0) 70%)",
    pattern: {
      backgroundImage: "radial-gradient(rgba(96,112,212,0.28) 1px, transparent 1.4px)",
      backgroundSize: "16px 16px",
      maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.9), transparent 85%)",
      WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.9), transparent 85%)",
    },
    check: "text-[#5F6FD3]",
  },
  sky: {
    glow: "radial-gradient(120% 75% at 100% 0%, rgba(150,210,255,0.5) 0%, rgba(200,232,255,0.26) 40%, rgba(255,255,255,0) 68%)",
    pattern: {
      backgroundImage:
        "linear-gradient(rgba(56,140,200,0.13) 1px, transparent 1px), linear-gradient(90deg, rgba(56,140,200,0.13) 1px, transparent 1px)",
      backgroundSize: "22px 22px",
      maskImage: "radial-gradient(90% 100% at 100% 0%, rgba(0,0,0,0.95), transparent 75%)",
      WebkitMaskImage: "radial-gradient(90% 100% at 100% 0%, rgba(0,0,0,0.95), transparent 75%)",
    },
    check: "text-sky-600",
  },
};

const FEATURED_BORDER = {
  border: "1.5px solid transparent",
  background:
    "linear-gradient(#fff, #fff) padding-box, linear-gradient(180deg, #5F6FD3 0%, rgba(95,111,211,0.35) 28%, rgba(95,111,211,0.16) 50%, rgba(124,108,240,0.45) 78%, #6D5FE0 100%) border-box",
};

function PackageCard({ pkg, index }) {
  const theme = CARD_THEMES[pkg.theme];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, delay: index * 0.08 }}
      className={`flex flex-col min-w-0 ${pkg.featured ? "" : "lg:mt-9"}`}
    >
      {pkg.featured && (
        <div className="h-14 -mb-5 pb-5 px-5 sm:px-6 flex items-center justify-between rounded-t-[20px] bg-[#5F6FD3] text-white shadow-[0_10px_24px_-10px_rgba(95,111,211,0.7)]">
          <span className="text-[13px] font-semibold tracking-tight">Most popular</span>
          <Sparkles className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
        </div>
      )}
      <div
        className={`relative flex-1 flex flex-col overflow-hidden rounded-[20px] ${
          pkg.featured
            ? "shadow-[0_1px_2px_rgba(16,24,40,0.04),0_26px_50px_-22px_rgba(95,111,211,0.5)]"
            : "bg-white border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_14px_36px_-14px_rgba(16,24,40,0.14)]"
        }`}
        style={pkg.featured ? FEATURED_BORDER : undefined}
      >
        {pkg.featured && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-48"
            style={{
              background:
                "radial-gradient(90% 100% at 50% 100%, rgba(150,165,255,0.22) 0%, rgba(205,212,255,0.1) 45%, rgba(255,255,255,0) 75%)",
            }}
          />
        )}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-72" style={{ background: theme.glow }} />
        {theme.pattern && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-60" style={theme.pattern} />}

        {/* Header: name, price, description, CTA */}
        <div className="relative p-5 min-[380px]:p-6 sm:p-7 lg:p-6 xl:p-7">
          <div className="flex items-center gap-2">
            <h3 className="text-[17px] font-semibold text-gray-950 tracking-tight">{pkg.name}</h3>
            <span className="inline-flex items-center h-5 px-2 rounded-full bg-white/80 border border-gray-200 text-[10px] font-bold tracking-[0.08em] text-gray-600">
              UGC PACK
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-[30px] min-[380px]:text-[34px] sm:text-[36px] leading-none font-bold text-gray-950 tracking-tight">
              ${pkg.price}
            </span>
            <span className="text-[12.5px] font-medium text-gray-600">USD - one-time payment</span>
          </div>

          <p className="mt-4 text-[13.5px] leading-relaxed text-gray-600 min-h-[22px]">{pkg.description}</p>

          <Link
            href={CALENDLY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`relative mt-6 overflow-hidden isolate flex items-center justify-center w-full h-12 sm:h-11 rounded-[10px] text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${
              pkg.featured
                ? "bg-[#5F6FD3] text-white hover:bg-[#5262C9] shadow-[0_1px_2px_rgba(16,24,40,0.1),0_6px_16px_-6px_rgba(95,111,211,0.6)]"
                : "bg-white text-gray-900 border border-gray-200 hover:border-gray-300 hover:bg-gray-50 shadow-[0_1px_2px_rgba(16,24,40,0.06),0_2px_6px_rgba(16,24,40,0.04)]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`btn-shine ${pkg.featured ? "btn-shine-light" : "btn-shine-tint"}`}
              style={{ animationDelay: `${index * 0.35}s` }}
            />
            <span className="relative">Get started</span>
            <span className="sr-only"> with the {pkg.name} UGC package (opens a booking page)</span>
          </Link>
        </div>

        <div className="relative mx-5 min-[380px]:mx-6 sm:mx-7 lg:mx-6 xl:mx-7 border-t border-gray-200" />

        <div className="relative flex-1 px-5 min-[380px]:px-6 sm:px-7 lg:px-6 xl:px-7 pb-6 divide-y divide-gray-100">
          <div className="py-5">
            <p className="text-[15px] font-semibold text-gray-950 tracking-tight leading-snug">{pkg.pitch}</p>
          </div>
          <div className="pt-5">
            <h4 className="mb-3.5 text-[14px] font-semibold text-gray-950 tracking-tight">{pkg.featuresTitle}</h4>
            <ul className="space-y-2.5">
              {pkg.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5 text-[13.5px] leading-[1.45] text-gray-700">
                  <Check aria-hidden="true" className={`mt-[3px] w-3.5 h-3.5 shrink-0 ${theme.check}`} strokeWidth={2.75} />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </div>
    </motion.div>
  );
}

export default function UgcPricing() {
  return (
    <section
      id="packages"
      className={`${jakarta.className} relative scroll-mt-24 bg-[#FAFAFA] text-black py-16 sm:py-24 px-4 sm:px-6 lg:px-8 overflow-hidden`}
    >
      <div className="absolute top-24 left-1/2 -translate-x-1/2 w-full max-w-5xl h-80 bg-gradient-to-b from-[#eaf4ff]/50 via-[#f5f8ff]/25 to-transparent blur-3xl pointer-events-none" />

      <div className="relative max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
          <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold tracking-widest uppercase text-gray-400">
            <span className="w-2 h-2 rounded-full bg-[#CEFF00] inline-block" aria-hidden="true" />
            Packages
          </p>
          <h2 className="mt-4 text-3xl sm:text-4xl md:text-5xl font-extrabold text-gray-950 tracking-tight leading-[1.15]">
            Simple pricing,{" "}
            <span className={`${playfair.className} italic font-normal text-gray-900`}>no subscription.</span>
          </h2>
          <p className="mt-4 text-[#555555] text-xs sm:text-sm md:text-[15px] leading-relaxed font-medium">
            Pick a package and book a quick call. We&apos;ll confirm the details and get started on your videos.
          </p>
        </div>

        <div className="w-full max-w-[520px] lg:max-w-[1140px] mx-auto grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-6 items-start">
          {UGC_PACKAGES.map((pkg, index) => (
            <PackageCard key={pkg.id} pkg={pkg} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
