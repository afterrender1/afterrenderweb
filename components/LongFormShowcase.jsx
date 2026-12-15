"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import PlaybackVideo from "@/components/PlaybackVideo";

// Long-form edits already on the site (same files and posters as Our Work → Long form edits).
// Same coverflow as the shorts, in 16:9. Nothing autoplays: the centre card shows its poster until play is pressed.
const VIDEOS = [
  { id: "long-1", title: "Long-form edit 1", src: "https://res.cloudinary.com/dlurrugno/video/upload/v1789477081/6_subs_1_fjnezv.mp4", poster: "/images/longformvideoposters/longform1.png" },
  { id: "long-2", title: "Long-form edit 2", src: "https://res.cloudinary.com/dlurrugno/video/upload/v1789476262/24.h_taxi_saas_video_s9vo91.mp4", poster: "/images/longformvideoposters/longform2.png" },
  { id: "long-3", title: "Long-form edit 3", src: "https://res.cloudinary.com/dlurrugno/video/upload/v1789476223/saas_video_v14min.mp4", poster: "/images/longformvideoposters/longform3.png" },
  { id: "long-4", title: "Long-form edit 4", src: "https://res.cloudinary.com/dlurrugno/video/upload/v1789474628/Faadi_1_asqfaz.mp4", poster: "/images/longformvideoposters/longform4.png" },
  { id: "long-5", title: "Long-form edit 5", src: "https://res.cloudinary.com/dlurrugno/video/upload/v1789474516/Panda_Express1_f9yo42.mp4", poster: "/images/longformvideoposters/longform5.png" },
];

// Position of a card relative to the active one (wide cards, so the side cards step out less than the shorts)
const STYLES = {
  0: { x: "0%", scale: 1, opacity: 1, z: 30 },
  1: { x: "45%", scale: 0.82, opacity: 0.85, z: 20 },
  2: { x: "80%", scale: 0.66, opacity: 0.55, z: 10 },
};

const arrowBtn =
  "absolute top-1/2 -translate-y-1/2 z-40 grid place-items-center size-11 rounded-full bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[#0A2540] shadow-[0_8px_20px_-10px_rgba(72,162,255,0.8)] transition-transform hover:scale-105 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#48A2FF]/40";

export default function LongFormShowcase() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const touchX = useRef(null);
  const n = VIDEOS.length;

  // Switching cards stops playback (the <video> unmounts)
  const show = (i) => {
    setPlaying(false);
    setActive(i);
  };
  const go = (step) => show((active + step + n) % n);

  // Shortest signed distance on the loop (-2..2 for five cards)
  const offsetOf = (i) => {
    let d = i - active;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  };

  return (
    <div
      className="relative mx-auto max-w-5xl h-[190px] sm:h-[300px] lg:h-[360px] select-none"
      role="region"
      aria-roledescription="carousel"
      aria-label="Long-form edits"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null || playing) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      {VIDEOS.map((v, i) => {
        const o = offsetOf(i);
        const st = STYLES[Math.abs(o)];
        const isActive = o === 0;
        return (
          <div
            key={v.id}
            className={`absolute left-1/2 top-1/2 w-[260px] sm:w-[440px] lg:w-[520px] aspect-video overflow-hidden rounded-[16px] sm:rounded-[20px] bg-gray-900 border border-white/60 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              isActive ? "shadow-[0_24px_50px_-20px_rgba(16,24,40,0.45)]" : "shadow-[0_12px_30px_-16px_rgba(16,24,40,0.35)]"
            }`}
            style={{
              transform: `translate(-50%, -50%) translateX(${o < 0 ? "-" : ""}${st.x}) scale(${st.scale})`,
              opacity: st.opacity,
              zIndex: st.z,
            }}
          >
            {isActive && playing ? (
              <PlaybackVideo
                src={v.src}
                poster={v.poster}
                controls
                controlsList="nodownload noplaybackrate noremoteplayback"
                disablePictureInPicture
                onContextMenu={(e) => e.preventDefault()}
                autoPlay
                playsInline
                preload="none"
                className="absolute inset-0 h-full w-full object-contain bg-black"
                aria-label={v.title}
              />
            ) : (
              <button
                type="button"
                onClick={() => (isActive ? setPlaying(true) : show(i))}
                aria-label={isActive ? `Play ${v.title}` : `Show ${v.title}`}
                tabIndex={Math.abs(o) > 1 ? -1 : 0}
                className="group absolute inset-0 cursor-pointer focus-visible:outline-none"
              >
                <Image src={v.poster} alt="" fill sizes="(max-width: 640px) 260px, (max-width: 1024px) 440px, 520px" className="object-cover" />
                {isActive && (
                  <>
                    <span className="absolute inset-0 bg-gradient-to-t from-black/35 via-black/5 to-transparent" aria-hidden="true" />
                    <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 grid place-items-center size-12 sm:size-16 rounded-full bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[#0A2540] shadow-[0_12px_30px_-10px_rgba(72,162,255,0.9)] transition-transform duration-200 group-hover:scale-105 group-active:scale-95 group-focus-visible:ring-[3px] group-focus-visible:ring-white/70">
                      <Play className="w-5 h-5 sm:w-7 sm:h-7 translate-x-0.5" fill="currentColor" strokeWidth={0} aria-hidden="true" />
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        );
      })}

      <button type="button" onClick={() => go(-1)} className={`${arrowBtn} left-0 sm:left-2`} aria-label="Previous video">
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button type="button" onClick={() => go(1)} className={`${arrowBtn} right-0 sm:right-2`} aria-label="Next video">
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}
