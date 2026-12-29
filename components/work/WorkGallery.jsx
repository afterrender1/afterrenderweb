"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { videosItems } from "@/app/lib/portfolioVideos";
import PlaybackVideo from "@/components/PlaybackVideo";
import Lightbox from "@/components/home/Lightbox";
import { Container, Heading } from "@/components/home/ui";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

// Friendly names for the portfolio categories (one stored with a typo maps to Real estate too)
const CATEGORY = {
  "Shorts form edits": "Short-form",
  "Real Estate": "Real estate",
  "Rea lEstate": "Real estate",
  "Montage style": "Montage",
  "Talking Heads": "Talking heads",
  "Long form edits": "Long-form",
  "SaaS Videos": "SaaS videos",
};
const FILTERS = ["All", "Short-form", "Real estate", "Montage", "Talking heads", "Long-form", "SaaS videos"];
const STEP = { portrait: 8, landscape: 6 };

// "All" lists the styles in filter order (short-form first)
const VIDEOS = videosItems
  .map((v) => ({ ...v, kind: CATEGORY[v.category] || v.category }))
  .sort((a, b) => FILTERS.indexOf(a.kind) - FILTERS.indexOf(b.kind));

function Play() {
  return (
    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/80 bg-black/20 backdrop-blur-[2px] transition-[background-color,transform] duration-300 ease-[var(--ease-ar)] group-hover:scale-105 group-hover:bg-white/15">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-0.5 h-3.5 w-3.5 fill-white">
        <path d="M6 3.8v16.4c0 .8.9 1.3 1.6.8l12.3-8.2c.6-.4.6-1.2 0-1.6L7.6 3c-.7-.5-1.6 0-1.6.8Z" />
      </svg>
    </span>
  );
}

function PortraitCard({ video, onOpen }) {
  return (
    <li className="overflow-hidden rounded-[22px] border border-white/15 bg-ar-surface sm:rounded-[28px]">
      <button type="button" onClick={() => onOpen(video)} aria-label={`Play ${video.kind} edit: ${video.title}`} className="group block w-full cursor-pointer text-left">
        <span className="block px-4 py-3.5 sm:px-6 sm:py-[18px]">
          <span className="block text-[15px] sm:text-[17px]">{video.kind}</span>
          <span className="mt-0.5 block text-[13px] text-white/55 sm:text-[14px]">{video.title}</span>
        </span>
        <span className="relative block aspect-[9/16] overflow-hidden rounded-t-[22px] border-t border-white/15 bg-[linear-gradient(180deg,#3b2233_0%,#7d4a68_60%,#a86a86_100%)] sm:rounded-t-[28px]">
          <Image
            src={video.posterUrl}
            alt={`${video.title} (${video.kind}): video editing sample by AfterRender`}
            fill
            sizes="(min-width: 1024px) 23vw, 46vw"
            className="object-cover transition-transform duration-700 ease-[var(--ease-ar)] group-hover:scale-[1.03]"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-black/10">
            <Play />
          </span>
        </span>
      </button>
    </li>
  );
}

function LandscapeCard({ video, onOpen }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(video)} aria-label={`Play ${video.kind} edit: ${video.title}`} className="group block w-full cursor-pointer text-left">
        <span className="relative block aspect-video overflow-hidden rounded-[22px] border border-white/15 bg-[linear-gradient(135deg,#3b2233_0%,#7d4a68_100%)]">
          <Image
            src={video.posterUrl}
            alt={`${video.title} (${video.kind}): video editing sample by AfterRender`}
            fill
            sizes="(min-width: 1024px) 31vw, (min-width: 640px) 46vw, 92vw"
            className="object-cover transition-transform duration-700 ease-[var(--ease-ar)] group-hover:scale-[1.03]"
          />
          <span className="absolute bottom-4 left-4">
            <Play />
          </span>
        </span>
        <span className="mt-4 block text-[17px]">{video.title}</span>
        <span className="mt-0.5 block text-[14px] text-white/55">{video.kind}</span>
      </button>
    </li>
  );
}

function MoreButton({ onClick, label }) {
  return (
    <div className="mt-8 flex justify-center">
      <button
        type="button"
        onClick={onClick}
        className="inline-flex h-[46px] cursor-pointer items-center rounded-full border border-white/40 px-6 text-[15px] font-medium transition-[background-color,border-color] duration-300 hover:border-white/80 hover:bg-white/[0.06]"
      >
        {label}
      </button>
    </div>
  );
}

// "From Raw To Remarkable." — the portfolio with style filters. Vertical edits in a 4-up grid,
// landscape (long-form, talking heads, SaaS) in a 3-up grid; videos load only when opened.
export default function WorkGallery() {
  const pillGroup = usePillGroup();
  const [filter, setFilter] = useState("All");
  const [shown, setShown] = useState(STEP);
  const [current, setCurrent] = useState(null);

  const { portrait, landscape } = useMemo(() => {
    const list = filter === "All" ? VIDEOS : VIDEOS.filter((v) => v.kind === filter);
    return { portrait: list.filter((v) => v.isVertical), landscape: list.filter((v) => !v.isVertical) };
  }, [filter]);

  const pick = (f) => {
    setFilter(f);
    setShown(STEP);
  };

  return (
    <section id="work" aria-labelledby="work-title" className="scroll-mt-6 pt-24 lg:pt-[120px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <Heading id="work-title" light="From Raw To" bold="Remarkable." />
          <p className="max-w-[380px] text-[17px] font-light leading-[1.6] text-white/75 lg:mb-2">
            Pick a style to filter. Every edit is made from the client&apos;s own footage.
          </p>
        </div>

        <div className="mt-10 overflow-x-auto pb-1 [scrollbar-width:none] lg:mt-12">
          <div role="radiogroup" aria-label="Filter by style" className="inline-flex rounded-full border border-white/30 p-1">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={filter === f}
                onClick={() => pick(f)}
                className={`relative isolate h-10 cursor-pointer whitespace-nowrap rounded-full px-4 text-[14.5px] transition-[background-color,color] duration-300 ease-[var(--ease-ar)] sm:px-5 ${
                  filter === f ? "font-medium text-[#0b0710]" : "text-white/85 hover:text-white"
                }`}
              >
                {filter === f && <ActivePill layoutId={pillGroup} className="absolute inset-0 -z-10 rounded-full bg-white" />}
                {f}
              </button>
            ))}
          </div>
        </div>

        {portrait.length > 0 && (
          <>
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:mt-10 lg:grid-cols-4">
              {portrait.slice(0, shown.portrait).map((v) => (
                <PortraitCard key={v.id} video={v} onOpen={setCurrent} />
              ))}
            </ul>
            {portrait.length > shown.portrait && (
              <MoreButton label="Show more edits" onClick={() => setShown((s) => ({ ...s, portrait: s.portrait + STEP.portrait }))} />
            )}
          </>
        )}

        {landscape.length > 0 && (
          <div className={portrait.length > 0 ? "mt-20 lg:mt-[96px]" : "mt-8 lg:mt-10"}>
            {portrait.length > 0 && (
              <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between lg:mb-10">
                <h3 className="ar-display text-[30px] sm:text-[38px]">
                  Long-Form <strong>And Talking Heads.</strong>
                </h3>
                <p className="text-[15.5px] font-light text-white/65">YouTube, talking-head and SaaS edits.</p>
              </div>
            )}
            <ul className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {landscape.slice(0, shown.landscape).map((v) => (
                <LandscapeCard key={v.id} video={v} onOpen={setCurrent} />
              ))}
            </ul>
            {landscape.length > shown.landscape && (
              <MoreButton label="Show more long-form" onClick={() => setShown((s) => ({ ...s, landscape: s.landscape + STEP.landscape }))} />
            )}
          </div>
        )}
      </Container>

      <Lightbox
        open={Boolean(current)}
        onClose={() => setCurrent(null)}
        title={current?.title}
        subtitle={current?.kind}
        portrait={Boolean(current?.isVertical)}
      >
        {current && (
          <PlaybackVideo
            key={current.videoUrl}
            src={current.videoUrl}
            autoPlay
            controls
            controlsList="nodownload"
            disablePictureInPicture
            onContextMenu={(e) => e.preventDefault()}
            playsInline
            className="h-full w-full bg-black object-contain"
          />
        )}
      </Lightbox>
    </section>
  );
}
