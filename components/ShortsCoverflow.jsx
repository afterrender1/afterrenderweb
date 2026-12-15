"use client";

import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import VideoThumbnail from "./VideoThumbnail";
import ClickToPlayVideo from "./ClickToPlayVideo";

// Still frame of each short. The centre card has a play button; its video (the same file as on
// Our Work) loads only when the visitor presses play, and stops when another card is brought forward.
const CLOUDINARY_VIDEO = "https://res.cloudinary.com/dlurrugno/video/upload";
const videoSrc = (id) => `${CLOUDINARY_VIDEO}/${id}.mp4`;
const posterSrc = (id) => `${CLOUDINARY_VIDEO}/so_0,w_360,c_limit,q_auto/${id}.jpg`;

// Short-form edits already on the site
const SHORTS = [
  { id: "v1788183664/Adam_reel-1_phvxsx", label: "Short-form edit 1" },
  { id: "v1789470775/Short_4_top8tv", label: "Short-form edit 2" },
  { id: "v1788183792/Matt_Short_03_jjo3qx", label: "Short-form edit 3" },
  { id: "v1789471770/Gage_reel_1_qeemre", label: "Short-form edit 4" },
  { id: "v1789471786/Alex_short_1_agkwns", label: "Short-form edit 5" },
];

// Position of a card relative to the active one: centre, then one and two steps out on each side
const STYLES = {
  0: { x: "0%", scale: 1, opacity: 1, z: 30 },
  1: { x: "72%", scale: 0.82, opacity: 0.85, z: 20 },
  2: { x: "134%", scale: 0.68, opacity: 0.55, z: 10 },
};

const arrowBtn =
  "absolute top-1/2 -translate-y-1/2 z-40 grid place-items-center size-11 rounded-full bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[#0A2540] shadow-[0_8px_20px_-10px_rgba(72,162,255,0.8)] transition-transform hover:scale-105 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#48A2FF]/40";

export default function ShortsCoverflow() {
  const [active, setActive] = useState(0);
  const touchX = useRef(null);
  const n = SHORTS.length;

  const go = (step) => setActive((a) => (a + step + n) % n);

  // Shortest signed distance on the loop (-2..2 for five cards)
  const offsetOf = (i) => {
    let d = i - active;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  };

  return (
    <div
      className="relative mx-auto max-w-5xl h-[400px] sm:h-[500px] select-none"
      role="region"
      aria-roledescription="carousel"
      aria-label="Short-form edits"
      // Swipes on a playing video's controls (seeking) don't switch cards
      onTouchStart={(e) => (touchX.current = e.target.closest?.("video") ? null : e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      {SHORTS.map((s, i) => {
        const o = offsetOf(i);
        const st = STYLES[Math.abs(o)];
        const isActive = o === 0;
        return (
          <div
            key={s.id}
            aria-current={isActive ? "true" : undefined}
            className={`absolute left-1/2 top-1/2 w-[200px] sm:w-[260px] aspect-[9/16] overflow-hidden rounded-[20px] bg-gray-200 border border-white/60 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              isActive ? "shadow-[0_24px_50px_-20px_rgba(16,24,40,0.45)]" : "shadow-[0_12px_30px_-16px_rgba(16,24,40,0.35)]"
            }`}
            style={{
              transform: `translate(-50%, -50%) translateX(${o < 0 ? "-" : ""}${st.x}) scale(${st.scale})`,
              opacity: st.opacity,
              zIndex: st.z,
            }}
          >
            {isActive ? (
              <ClickToPlayVideo
                src={videoSrc(s.id)}
                poster={posterSrc(s.id)}
                posterAlt={s.label}
                posterSizes="260px"
                title={s.label}
                playLabel={`Play ${s.label}`}
                fit="cover"
                size="sm"
                loop
                className="absolute inset-0 h-full w-full"
              />
            ) : (
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show ${s.label}`}
                className="absolute inset-0 h-full w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#48A2FF]"
              >
                <VideoThumbnail poster={posterSrc(s.id)} label={s.label} className="absolute inset-0 h-full w-full object-cover pointer-events-none" />
              </button>
            )}
          </div>
        );
      })}

      <button type="button" onClick={() => go(-1)} className={`${arrowBtn} left-0 sm:left-2`} aria-label="Previous short">
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button type="button" onClick={() => go(1)} className={`${arrowBtn} right-0 sm:right-2`} aria-label="Next short">
        <ChevronRight className="w-5 h-5" />
      </button>

    </div>
  );
}
