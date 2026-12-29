"use client";

import { useRef, useState } from "react";
import { BEFORE_AFTER } from "./data";
import useNear from "./useNear";

const clamp = (n) => Math.min(100, Math.max(0, n));

// Drag-to-compare: one video, with the "before" side shown through a flat, desaturated filter
// (so both halves always stay in sync). Nothing plays until the visitor presses play.
export default function BeforeAfter() {
  const box = useRef(null);
  const video = useRef(null);
  const dragging = useRef(false);
  const [pos, setPos] = useState(36);
  const [playing, setPlaying] = useState(false);
  const near = useNear(box);

  const moveTo = (clientX) => {
    const r = box.current?.getBoundingClientRect();
    if (r?.width) setPos(clamp(((clientX - r.left) / r.width) * 100));
  };
  const onDown = (e) => {
    if (e.target.closest("[data-play]")) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    moveTo(e.clientX);
  };
  const onKey = (e) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") setPos((p) => clamp(p - step));
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") setPos((p) => clamp(p + step));
    else if (e.key === "Home") setPos(0);
    else if (e.key === "End") setPos(100);
    else return;
    e.preventDefault();
  };
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <div
      ref={box}
      onPointerDown={onDown}
      onPointerMove={(e) => dragging.current && moveTo(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      className="relative aspect-[4/3] w-full cursor-ew-resize touch-pan-y select-none overflow-hidden rounded-[24px] bg-[#120a12] sm:aspect-video sm:rounded-[32px]"
    >
      <video
        ref={video}
        src={BEFORE_AFTER.src}
        poster={near ? BEFORE_AFTER.poster : undefined}
        preload="none"
        playsInline
        loop
        controlsList="nodownload"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      {/* Before: the raw look, applied to whatever sits behind this strip */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 [backdrop-filter:grayscale(0.55)_contrast(0.78)_brightness(0.82)_saturate(0.7)]"
        style={{ width: `${pos}%` }}
      />

      <span className="pointer-events-none absolute bottom-4 left-4 inline-flex h-8 items-center rounded-full border border-white/70 bg-black/20 px-3.5 text-[13.5px] backdrop-blur-sm sm:bottom-6 sm:left-7 sm:h-9 sm:px-4">
        Before
      </span>
      <span className="pointer-events-none absolute bottom-4 right-4 inline-flex h-8 items-center rounded-full bg-white px-3.5 text-[13.5px] text-[#0b0710] sm:bottom-6 sm:right-7 sm:h-9 sm:px-4">
        After
      </span>

      <button
        type="button"
        data-play=""
        onClick={toggle}
        aria-label={playing ? "Pause the podcast sample" : "Play the podcast sample"}
        className="absolute right-4 top-4 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/85 bg-black/10 backdrop-blur-[2px] transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:right-6 sm:top-6 sm:h-12 sm:w-12"
      >
        {playing ? (
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 fill-white">
            <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-0.5 h-3.5 w-3.5 fill-white">
            <path d="M6 3.8v16.4c0 .8.9 1.3 1.6.8l12.3-8.2c.6-.4.6-1.2 0-1.6L7.6 3c-.7-.5-1.6 0-1.6.8Z" />
          </svg>
        )}
      </button>

      <div className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-white/85" style={{ left: `${pos}%` }}>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Before and after divider"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pos)}
          aria-valuetext={`${Math.round(pos)}% before`}
          onKeyDown={onKey}
          className="pointer-events-auto absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/90 bg-black/15 backdrop-blur-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-16 sm:w-16"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-none stroke-white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
          </svg>
        </div>
      </div>
    </div>
  );
}
