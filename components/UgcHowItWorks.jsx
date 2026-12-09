"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, Building2, Check, FileText, Megaphone, ShieldCheck, Target, UserRound } from "lucide-react";
import { Plus_Jakarta_Sans, Playfair_Display } from "@/app/lib/fonts";
import LoopVideo from "./LoopVideo";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  style: ["italic", "normal"],
  weight: ["400", "600", "700"],
});

const CLOUDINARY_VIDEO = "https://res.cloudinary.com/dlurrugno/video/upload";
const RECORD_VIDEO = "v1789471786/Alex_short_1_agkwns";
const DELIVER_VIDEO = "v1788183792/Matt_Short_03_jjo3qx";
const clip = (id, width, posterAt = 0) => ({
  src: `${CLOUDINARY_VIDEO}/du_6,q_auto:low,w_${width},c_limit,vc_h264,ac_none/${id}.mp4`,
  poster: `${CLOUDINARY_VIDEO}/so_${posterAt},w_${width},c_limit,q_auto/${id}.jpg`,
});

// Shared tinted panel at the top of every step card
const Panel = ({ children }) => (
  <div
    className="relative h-[168px] sm:h-[176px] overflow-hidden rounded-2xl border border-gray-200/70"
    style={{
      background:
        "radial-gradient(120% 90% at 100% 0%, rgba(150,210,255,0.45) 0%, rgba(214,236,255,0.25) 40%, rgba(255,255,255,0) 70%), linear-gradient(180deg, #F7FAFF 0%, #FFFFFF 100%)",
    }}
  >
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        backgroundImage: "radial-gradient(rgba(72,162,255,0.18) 1px, transparent 1.4px)",
        backgroundSize: "14px 14px",
        maskImage: "radial-gradient(80% 80% at 50% 50%, black, transparent 85%)",
        WebkitMaskImage: "radial-gradient(80% 80% at 50% 50%, black, transparent 85%)",
      }}
    />
    <div className="relative h-full w-full">{children}</div>
  </div>
);

const pill =
  "inline-flex items-center gap-1.5 rounded-full bg-white border border-gray-200 px-2.5 py-1 text-[11px] font-semibold text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.06),0_4px_10px_-4px_rgba(16,24,40,0.12)]";
const activePill = `${pill} !bg-[#EAF4FF] !border-[#48A2FF]/30 !text-[#0A2540]`;
const frame = "relative overflow-hidden border-[3px] border-white bg-gray-200 shadow-[0_12px_26px_-12px_rgba(16,24,40,0.45)]";

// 1. Brief: business, offer and audience go in, a script comes back for approval
const BriefVisual = () => (
  <Panel>
    <div className="flex h-full items-center justify-center gap-3 px-4">
      <div className="flex flex-col items-start gap-2">
        <span className={pill}>
          <Building2 className="w-3 h-3 text-gray-400" aria-hidden="true" />
          Business
        </span>
        <span className={pill}>
          <Megaphone className="w-3 h-3 text-gray-400" aria-hidden="true" />
          Offer
        </span>
        <span className={pill}>
          <Target className="w-3 h-3 text-gray-400" aria-hidden="true" />
          Audience
        </span>
      </div>
      <ArrowRight className="w-3.5 h-3.5 shrink-0 text-gray-400" aria-hidden="true" />
      <div className="w-[104px] rounded-xl bg-white border border-gray-200 p-2.5 shadow-[0_10px_24px_-12px_rgba(16,24,40,0.3)]">
        <p className="flex items-center gap-1 text-[10px] font-bold text-gray-800">
          <FileText className="w-3 h-3 text-[#48A2FF]" aria-hidden="true" />
          Script
        </p>
        <div className="mt-2 space-y-1.5" aria-hidden="true">
          <span className="block h-1.5 w-full rounded-full bg-gray-200" />
          <span className="block h-1.5 w-4/5 rounded-full bg-gray-200" />
          <span className="block h-1.5 w-3/5 rounded-full bg-gray-200" />
        </div>
        <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-[#EAF4FF] px-1.5 py-0.5 text-[9.5px] font-bold text-[#0A2540]">
          <Check className="w-2.5 h-2.5 text-[#48A2FF]" strokeWidth={3} aria-hidden="true" />
          Approved
        </span>
      </div>
    </div>
  </Panel>
);

// 2. Record: a real creator on camera
const RecordVisual = () => (
  <Panel>
    <div className="flex h-full items-center justify-center gap-4 px-4">
      <div className={`${frame} w-[78px] aspect-[9/16] rounded-[14px]`}>
        <LoopVideo {...clip(RECORD_VIDEO, 160)} label="A real UGC creator filming" className="absolute inset-0 h-full w-full object-cover" />
        <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-1.5 py-0.5 text-[8.5px] font-bold text-white">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 motion-safe:animate-pulse" aria-hidden="true" />
          REC
        </span>
      </div>
      <div className="flex flex-col items-start gap-2">
        <span className={activePill}>
          <UserRound className="w-3 h-3 text-[#48A2FF]" aria-hidden="true" />
          Real creator
        </span>
        <span className={pill}>
          <ShieldCheck className="w-3 h-3 text-gray-400" aria-hidden="true" />
          No AI avatars
        </span>
        <span className={pill}>
          <Check className="w-3 h-3 text-gray-400" strokeWidth={3} aria-hidden="true" />
          You review it
        </span>
      </div>
    </div>
  </Panel>
);

// 3. Edit & Deliver: the same ad in 9:16 and 4:5, ready for Meta
const DeliverVisual = () => {
  const video = clip(DELIVER_VIDEO, 200, 2);
  return (
    <Panel>
      <div className="flex h-full items-end justify-center gap-3 px-4 pb-4">
        <figure className="flex flex-col items-center gap-1.5">
          <div className={`${frame} w-[64px] aspect-[9/16] rounded-xl`}>
            <LoopVideo {...video} label="Finished ad in 9:16" className="absolute inset-0 h-full w-full object-cover" />
          </div>
          <figcaption className="text-[10px] font-bold text-gray-600">9:16</figcaption>
        </figure>
        <figure className="flex flex-col items-center gap-1.5">
          <div className={`${frame} w-[84px] aspect-[4/5] rounded-xl`}>
            <LoopVideo {...video} label="Finished ad in 4:5" className="absolute inset-0 h-full w-full object-cover" />
          </div>
          <figcaption className="text-[10px] font-bold text-gray-600">4:5</figcaption>
        </figure>
        <span
          className="absolute top-3 right-3 inline-flex items-center rounded-full px-2.5 py-1 text-[10.5px] font-bold text-[#0A2540] shadow-[0_6px_14px_-6px_rgba(72,162,255,0.7)]"
          style={{ background: "linear-gradient(90deg, #48A2FF 0%, #C9E4FF 100%)" }}
        >
          Meta Ads ready
        </span>
      </div>
    </Panel>
  );
};

const STEPS = [
  {
    title: "Brief",
    text: "Share your business, offer and audience. We write the script for you to approve.",
    Visual: BriefVisual,
  },
  {
    title: "Record",
    text: "A real human UGC creator films your video. No AI avatars. You review it before editing.",
    Visual: RecordVisual,
  },
  {
    title: "Edit & Deliver",
    text: "We edit it for Meta Ads and send it to you in 9:16 and 4:5, ready to run.",
    Visual: DeliverVisual,
  },
];

export default function UgcHowItWorks() {
  return (
    <section
      id="how-it-works"
      className={`${jakarta.className} relative bg-[#FAFAFA] text-black pt-8 sm:pt-12 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8 overflow-hidden`}
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
          <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold tracking-widest uppercase text-gray-400">
            <span className="w-2 h-2 rounded-full bg-[#CEFF00] inline-block" aria-hidden="true" />
            How it works
          </p>
          <h2 className="mt-4 text-3xl sm:text-4xl md:text-5xl font-extrabold text-gray-950 tracking-tight leading-[1.15]">
            UGC ads in{" "}
            <span className={`${playfair.className} italic font-normal text-gray-900`}>3 simple steps.</span>
          </h2>
          <p className="mt-4 text-[#555555] text-sm sm:text-[15px] font-semibold">Real humans. Real videos. Real results.</p>
        </div>

        <ol className="relative grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-8">
          {STEPS.map(({ title, text, Visual }, index) => (
            <motion.li
              key={title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: index * 0.08 }}
              className="relative flex flex-col rounded-[20px] bg-white border border-gray-200/80 p-3 sm:p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_14px_36px_-14px_rgba(16,24,40,0.14)]"
            >
              <Visual />
              <div className="px-2.5 sm:px-3 pt-5 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid place-items-center w-6 h-6 rounded-full bg-[#111111] text-white text-[11px] font-bold tabular-nums">
                    {index + 1}
                  </span>
                  <h3 className="text-lg font-bold text-gray-950 tracking-tight">{title}</h3>
                </div>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-gray-600">{text}</p>
              </div>

              {/* Arrow to the next step (desktop) */}
              {index < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="hidden md:grid absolute top-[96px] -right-[18px] lg:-right-[26px] z-10 place-items-center w-8 h-8 rounded-full bg-white border border-gray-200 text-gray-500 shadow-[0_4px_12px_-4px_rgba(16,24,40,0.2)]"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              )}
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
