"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cloudinaryVideoPoster } from "@/app/lib/cloudinaryUrl";
import PlaybackVideo from "@/components/PlaybackVideo";
import Lightbox, { isYouTube, youTubeEmbed } from "./Lightbox";

const CARD = "w-[200px] shrink-0 snap-start sm:w-[228px]";

// Client video testimonials (admin → Video reviews). `initialVideos` come from the server;
// null means the server couldn't load them, so they are fetched here instead.
export default function VideoReviewsRow({ initialVideos = null, pending = false }) {
  const [videos, setVideos] = useState(initialVideos || []);
  const [loading, setLoading] = useState(!initialVideos);
  const [active, setActive] = useState(null);
  const rowRef = useRef(null);

  useEffect(() => {
    if (initialVideos || pending) return;
    let cancelled = false;
    fetch("/api/video-reviews")
      .then((res) => res.json())
      .then((data) => !cancelled && data.success && setVideos(data.reviews))
      .catch(() => {})
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [initialVideos, pending]);

  if (!loading && videos.length === 0) return null;
  const current = active === null ? null : videos[active];
  const step = (dir) => rowRef.current?.scrollBy({ left: dir * 248, behavior: "smooth" });
  const go = (dir) => setActive((i) => (i + dir + videos.length) % videos.length);

  return (
    <div className="ar-reveal mt-16 lg:mt-[88px]">
      <div className="flex items-end justify-between gap-6">
        <div>
          <h3 className="text-[26px] font-light tracking-[-0.03em] sm:text-[30px]">
            Hear it <strong className="font-bold">from them.</strong>
          </h3>
          <p className="mt-2 text-[15.5px] font-light text-white/65">Short video reviews from creators and brands we edit for.</p>
        </div>
        {!loading && videos.length > 3 && (
          <div className="hidden gap-2 sm:flex">
            {[
              [-1, "Previous videos", ChevronLeft],
              [1, "Next videos", ChevronRight],
            ].map(([dir, label, Icon]) => (
              <button
                key={label}
                type="button"
                onClick={() => step(dir)}
                aria-label={label}
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/30 transition-colors hover:border-white/70 hover:bg-white/[0.06]"
              >
                <Icon size={20} strokeWidth={1.75} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        ref={rowRef}
        aria-busy={loading}
        className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:scroll-px-0 lg:px-0"
      >
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div key={i} aria-hidden="true" className={`${CARD} aspect-[9/16] animate-pulse rounded-[24px] bg-white/[0.06]`} />
            ))
          : videos.map((v, i) => {
              const thumb = v.poster || cloudinaryVideoPoster(v.videoUrl, 480);
              const name = v.clientName?.trim();
              return (
                <button
                  key={v._id}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`Play video review${name ? ` from ${name}` : ""}`}
                  className={`${CARD} group relative aspect-[9/16] cursor-pointer overflow-hidden rounded-[24px] border border-white/15 bg-ar-surface text-left`}
                >
                  {thumb && (
                    <Image
                      src={thumb}
                      alt={name ? `Video testimonial from ${name}` : "Client video testimonial"}
                      fill
                      sizes="(min-width: 1440px) 16vw, 228px"
                      className="object-cover transition-transform duration-700 ease-[var(--ease-ar)] group-hover:scale-[1.05]"
                    />
                  )}
                  <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,7,16,0)_50%,rgba(11,7,16,0.92)_88%)]" />
                  <span aria-hidden="true" className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/80 backdrop-blur-[2px] transition-colors group-hover:bg-white/15">
                    <svg viewBox="0 0 24 24" className="ml-0.5 h-3 w-3 fill-white">
                      <path d="M6 3.8v16.4c0 .8.9 1.3 1.6.8l12.3-8.2c.6-.4.6-1.2 0-1.6L7.6 3c-.7-.5-1.6 0-1.6.8Z" />
                    </svg>
                  </span>
                  {(name || v.role?.trim()) && (
                    <span className="absolute inset-x-0 bottom-0 p-4">
                      {name && <span className="block truncate text-[15px] font-semibold">{name}</span>}
                      {v.role?.trim() && <span className="mt-0.5 block truncate text-[13px] text-white/65">{v.role}</span>}
                    </span>
                  )}
                </button>
              );
            })}
      </div>

      <Lightbox open={Boolean(current)} onClose={() => setActive(null)} title={current?.clientName} subtitle={current?.role} portrait>
        {current && (
          <div className="relative h-full w-full">
            {isYouTube(current.videoUrl) ? (
              <iframe
                key={current.videoUrl}
                src={youTubeEmbed(current.videoUrl) || current.videoUrl}
                title={current.clientName || "Client video"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            ) : (
              <PlaybackVideo
                key={current.videoUrl}
                src={current.videoUrl}
                autoPlay
                controls
                controlsList="nodownload"
                disablePictureInPicture
                onContextMenu={(e) => e.preventDefault()}
                playsInline
                className={`h-full w-full bg-black ${current.fit === "contain" ? "object-contain" : "object-cover"}`}
              />
            )}
            {videos.length > 1 && (
              <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between">
                {[
                  [-1, "Previous video", ChevronLeft],
                  [1, "Next video", ChevronRight],
                ].map(([dir, label, Icon]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => go(dir)}
                    aria-label={label}
                    className="pointer-events-auto inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition-colors hover:bg-black/70"
                  >
                    <Icon size={20} strokeWidth={1.75} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </Lightbox>
    </div>
  );
}
