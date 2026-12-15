"use client";

// Continuous, auto-playing row of vertical videos under the /UGC-Videos hero. The card nearest the
// centre grows a little, so the row reads like a carousel while it drifts.
// Light: transform-only animation from one requestAnimationFrame loop (positions are pure maths,
// no layout reads per frame), still frames with a play button (a video loads only when clicked, and
// is released again when it is paused or ends), everything stops while the section is off screen or
// the tab is hidden, eases to a stop on hover and while a video plays, and stays still for
// prefers-reduced-motion.
import React, { useEffect, useRef } from "react";
import ClickToPlayVideo from "./ClickToPlayVideo";

const CLOUDINARY_VIDEO = "https://res.cloudinary.com/dlurrugno/video/upload";
const POSTER = "so_0,w_320,c_limit,q_auto";
// Videos whose optimized rendition has already been generated (scripts/generate-video-renditions.mjs)
const HAS_RENDITION = new Set(["v1788183664/Adam_reel-1_phvxsx", "v1788183792/Matt_Short_03_jjo3qx"]);

// Vertical edits already on the site (Our Work)
const VIDEOS = [
  "v1789471770/Gage_reel_1_qeemre",
  "v1789477840/Han_reel_1_ik1u7i",
  "v1788183664/Adam_reel-1_phvxsx",
  "v1789471166/Ali_reel_1_rev_rhealk",
  "v1788184812/Anthropic_reel_n76nlc",
  "v1789471214/Indulge_spa_1_dtgdmm",
  "v1788183792/Matt_Short_03_jjo3qx",
  "v1789471786/Alex_short_1_agkwns",
  "v1788184788/Nade_reel-1_revise_ejrqar",
  "v1789471253/black_short_1_vzynuh",
  "v1789481191/Reel_01_p64dct",
  "v1789472093/Alexing_closing_jw0ln9",
];

const SPEED = 38; // px per second
const MAX_SCALE = 0.14; // the centre card is 14% larger

export default function UgcVideoCarousel() {
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const cardRefs = useRef([]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const cards = cardRefs.current.filter(Boolean);
    if (!viewport || !track || cards.length < 2) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lefts = [];
    let cardW = 0;
    let step = 0;
    let loop = 0;
    let width = 0;
    let offset = 0;
    let velocity = reduceMotion ? 0 : SPEED;
    let target = velocity;
    let frame = 0;
    let last = 0;
    let onScreen = false;
    const lastScale = [];

    const render = () => {
      track.style.transform = `translate3d(${-offset}px,0,0)`;
      const centre = offset + width / 2;
      for (let i = 0; i < cards.length; i++) {
        const distance = Math.abs(lefts[i] + cardW / 2 - centre);
        const t = Math.max(0, 1 - distance / (step * 1.15));
        const eased = t * t * (3 - 2 * t);
        const scale = Math.round((1 + MAX_SCALE * eased) * 1000) / 1000;
        if (lastScale[i] === scale) continue;
        lastScale[i] = scale;
        cards[i].style.transform = `scale(${scale})`;
        cards[i].style.zIndex = eased > 0.5 ? "2" : "1";
      }
    };

    // Positions in track coordinates (unaffected by transforms); re-measured on resize
    const measure = () => {
      const centreBefore = width ? (offset + width / 2) / (loop || 1) : null;
      width = viewport.clientWidth;
      lefts = cards.map((c) => c.offsetLeft);
      cardW = cards[0].offsetWidth;
      step = lefts[1] - lefts[0];
      loop = step * VIDEOS.length;
      if (centreBefore === null) {
        // Start with a card exactly in the middle and cards filling the left side too
        const first = Math.min(VIDEOS.length - 1, Math.ceil(width / 2 / step) + 1);
        offset = lefts[first] + cardW / 2 - width / 2;
      } else {
        offset = centreBefore * loop - width / 2;
      }
      offset = ((offset % loop) + loop) % loop;
      lastScale.length = 0;
      render();
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      velocity += (target - velocity) * Math.min(1, dt * 5);
      offset = (offset + velocity * dt) % loop;
      render();
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame || reduceMotion || !onScreen || document.hidden) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    measure();

    const resize = new ResizeObserver(measure);
    resize.observe(viewport);
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    visibility.observe(viewport);
    const onVisibilityChange = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibilityChange);

    // Mouse hover (touch devices keep it moving) and a playing video ease the row to a stop
    let hovered = false;
    let playing = false;
    const updateTarget = () => {
      target = reduceMotion || hovered || playing ? 0 : SPEED;
    };
    const onEnter = (e) => {
      if (e.pointerType !== "mouse") return;
      hovered = true;
      updateTarget();
    };
    const onLeave = (e) => {
      if (e.pointerType !== "mouse") return;
      hovered = false;
      updateTarget();
    };
    // Media events don't bubble: listen in the capture phase
    const onMedia = () => {
      playing = [...viewport.querySelectorAll("video")].some((v) => !v.paused && !v.ended);
      updateTarget();
    };
    const MEDIA_EVENTS = ["play", "pause", "ended", "emptied"];
    viewport.addEventListener("pointerenter", onEnter);
    viewport.addEventListener("pointerleave", onLeave);
    for (const type of MEDIA_EVENTS) viewport.addEventListener(type, onMedia, true);

    return () => {
      for (const type of MEDIA_EVENTS) viewport.removeEventListener(type, onMedia, true);
      stop();
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      viewport.removeEventListener("pointerenter", onEnter);
      viewport.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  // Two copies so the row loops seamlessly; the second is hidden from screen readers
  const slides = [...VIDEOS, ...VIDEOS];

  return (
    <section aria-label="UGC video examples" className="relative bg-[#FAFAFA] pb-10 sm:pb-16 overflow-hidden">
      {/* Soft glow behind the row */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto h-64 max-w-5xl bg-gradient-to-r from-[#eaf4ff]/0 via-[#eaf4ff]/80 to-[#eaf4ff]/0 blur-3xl"
      />

      <div
        ref={viewportRef}
        className="relative mx-auto max-w-[1600px] overflow-hidden py-8 sm:py-10 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
      >
        <ul ref={trackRef} className="flex w-max gap-3.5 sm:gap-[18px] will-change-transform">
          {slides.map((id, i) => {
            const copy = i >= VIDEOS.length;
            return (
              <li
                key={`${id}-${i}`}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                className="relative w-[136px] min-[420px]:w-[150px] sm:w-[178px] lg:w-[196px] aspect-[9/16] shrink-0 overflow-hidden rounded-[18px] border-[3px] border-white bg-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.06),0_16px_34px_-18px_rgba(16,24,40,0.4)] origin-center"
              >
                <ClickToPlayVideo
                  src={`${CLOUDINARY_VIDEO}/${id}.mp4`}
                  poster={`${CLOUDINARY_VIDEO}/${POSTER}/${id}.jpg`}
                  posterAlt={copy ? "" : `UGC-style video example ${i + 1}`}
                  posterSizes="(min-width: 1024px) 224px, (min-width: 640px) 203px, 171px"
                  title={`UGC-style video example ${(i % VIDEOS.length) + 1}`}
                  fit="cover"
                  size="sm"
                  preferRendition={HAS_RENDITION.has(id)}
                  releaseOnPause
                  className="absolute inset-0 h-full w-full"
                />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
