"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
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

const TRUST_POINTS = ["Hooks & scripts written for you", "Made for TikTok & Meta ads", "Ready to post in 9:16"];

// Scrolls to the packages instead of jumping (Lenis/native smooth scroll both respect this)
const scrollToPackages = (e) => {
  const target = document.getElementById("packages");
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ behavior: "smooth", block: "start" });
};

export default function UgcHero() {
  return (
    <section
      className={`${jakarta.className} relative bg-[#FAFAFA] text-black pt-32 sm:pt-40 pb-8 sm:pb-10 px-4 sm:px-6 lg:px-8 overflow-hidden flex flex-col items-center`}
    >
      {/* Background Soft Mesh Glow */}
      <div className="absolute top-10 left-1/2 -translate-x-1/2 w-full max-w-5xl h-80 bg-gradient-to-b from-[#eaf4ff]/50 via-[#f5f8ff]/25 to-transparent blur-3xl pointer-events-none -z-10" />

      {/* Floating Badges */}
      <div className="w-full max-w-2xl relative">
        <motion.div
          initial={{ opacity: 0, x: -20, rotate: -8 }}
          animate={{ opacity: 1, x: 0, rotate: -8 }}
          whileHover={{ scale: 1.06, rotate: -4 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="absolute -top-7 left-0 sm:left-2 md:left-4 z-20 hidden sm:flex items-center gap-1 text-[#0A2540] text-[11px] md:text-xs font-semibold px-3.5 py-1.5 rounded-full shadow-[0_8px_20px_rgba(72,162,255,0.35)] cursor-pointer select-none"
          style={{ background: "linear-gradient(90deg, #48A2FF 0%, #C9E4FF 100%)" }}
        >
          <span>@TikTokAds</span>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 20, rotate: 10 }}
          animate={{ opacity: 1, x: 0, rotate: 10 }}
          whileHover={{ scale: 1.06, rotate: 6 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="absolute -top-7 right-0 sm:right-2 md:right-4 z-20 hidden sm:flex items-center gap-1 bg-[#111111] text-white text-[11px] md:text-xs font-semibold px-3.5 py-1.5 rounded-full shadow-[0_8px_20px_rgba(0,0,0,0.25)] cursor-pointer select-none"
        >
          <span>@MetaAds</span>
        </motion.div>
      </div>

      <div className="text-center max-w-3xl mx-auto z-10">
        {/* SEO eyebrow */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-[11px] sm:text-xs font-bold tracking-widest uppercase text-gray-500 shadow-2xs"
        >
          <span className="w-2 h-2 rounded-full bg-[#CEFF00] inline-block" aria-hidden="true" />
          UGC Video Ads
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.04 }}
          className="mt-5 text-3xl sm:text-4xl md:text-[46px] font-bold sm:font-extrabold tracking-tight text-[#111111] leading-[1.15]"
        >
          <span className="block">
            <span className={`${playfair.className} italic font-normal`}>Scroll-stopping</span> UGC videos
          </span>
          <span className="block mt-0.5 sm:mt-1">for Meta ads.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          className="mt-4 text-[#555555] text-xs sm:text-sm md:text-[15px] leading-relaxed max-w-xl mx-auto font-medium"
        >
          Send us your product. We write the hooks and scripts, create authentic creator-style videos
          and deliver ads that feel native in the feed, built to make people stop, watch and buy.
        </motion.p>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.16 }}
          className="mt-7 flex flex-col min-[420px]:flex-row items-center justify-center gap-3"
        >
          <Link
            href="#packages"
            onClick={scrollToPackages}
            style={{ background: "linear-gradient(90deg, #48A2FF 0%, #C9E4FF 100%)" }}
            className="group inline-flex w-full min-[420px]:w-auto items-center justify-center gap-2 text-[#0A2540] font-bold text-xs sm:text-sm px-7 py-3 rounded-full shadow-[0_8px_20px_rgba(72,162,255,0.4)] hover:shadow-[0_12px_28px_rgba(72,162,255,0.5)] hover:brightness-105 active:scale-95 transition-all duration-300"
          >
            <span>See packages</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
          <Link
            href={CALENDLY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full min-[420px]:w-auto items-center justify-center gap-2 bg-white text-gray-900 border border-gray-300/90 font-bold text-xs sm:text-sm px-7 py-3 rounded-full shadow-2xs hover:bg-gray-50 hover:shadow-xs active:scale-95 transition-all duration-200"
          >
            Book a Free Call
          </Link>
        </motion.div>

        {/* Trust Points */}
        <motion.ul
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.22 }}
          className="mt-6 sm:mt-7 flex flex-wrap items-center justify-center gap-x-5 sm:gap-x-7 gap-y-2 text-xs sm:text-[13px] font-medium text-gray-700"
        >
          {TRUST_POINTS.map((point) => (
            <li key={point} className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-[#48A2FF]" aria-hidden="true">
                ✓
              </span>
              <span>{point}</span>
            </li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}
