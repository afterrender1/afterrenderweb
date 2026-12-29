"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { SHORTS } from "./data";
import useNear from "./useNear";

// "Edits built to stop the scroll": four vertical samples with thumbnails. Nothing autoplays;
// tapping a card plays it (muted) and pauses the others. The corner button turns sound on for one reel at a time.
export default function ShortsRow() {
  const refs = useRef([]);
  const [active, setActive] = useState(null);
  const [sound, setSound] = useState(null);
  const row = useRef(null);
  const near = useNear(row);

  useEffect(() => {
    refs.current.forEach((v, i) => {
      if (!v) return;
      if (i === active) v.play().catch(() => setActive(null));
      else if (!v.paused) v.pause();
    });
  }, [active]);

  return (
    <ul ref={row} className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0 [&::-webkit-scrollbar]:hidden">
      {SHORTS.map((s, i) => {
        const playing = active === i;
        return (
          <li key={s.title} className="w-[68%] shrink-0 snap-start sm:w-[42%] lg:w-auto">
            <div className="overflow-hidden rounded-[26px] border border-white/20 bg-[#151117] sm:rounded-[30px]">
              <div className="px-6 pb-4 pt-6">
                <h3 className="text-[17px] font-medium tracking-[-0.01em]">{s.title}</h3>
                <p className="mt-0.5 text-[15px] text-white/60">{s.format}</p>
              </div>
              <div className="relative">
              <button
                type="button"
                onClick={() => setActive(playing ? null : i)}
                aria-label={`${playing ? "Pause" : "Play"} the ${s.title} ${s.format} sample`}
                className="group relative block aspect-[9/15] w-full cursor-pointer overflow-hidden rounded-[26px] bg-[#120a12] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white sm:rounded-[30px]"
              >
                <video
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  src={s.src}
                  poster={near ? s.poster : undefined}
                  preload="none"
                  muted={sound !== i}
                  playsInline
                  loop
                  onPause={() => setActive((a) => (a === i ? null : a))}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.2s] ease-[var(--ease-ar)] group-hover:scale-[1.03]"
                />
                <span
                  aria-hidden="true"
                  className={`absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/85 bg-black/10 backdrop-blur-[2px] transition-opacity duration-300 ${
                    playing ? "opacity-0 group-hover:opacity-100" : "opacity-100"
                  }`}
                >
                  {playing ? (
                    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-white">
                      <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4 fill-white">
                      <path d="M6 3.8v16.4c0 .8.9 1.3 1.6.8l12.3-8.2c.6-.4.6-1.2 0-1.6L7.6 3c-.7-.5-1.6 0-1.6.8Z" />
                    </svg>
                  )}
                </span>
              </button>
              {playing && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSound((s) => (s === i ? null : i));
                  }}
                  aria-label={sound === i ? "Mute video" : "Unmute video"}
                  aria-pressed={sound === i}
                  className="absolute bottom-3 right-3 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-[background-color,transform] duration-200 hover:bg-black/75 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {sound === i ? <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" /> : <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" />}
                </button>
              )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
