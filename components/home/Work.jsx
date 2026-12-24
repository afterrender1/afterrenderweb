"use client";

import { useState } from "react";
import Image from "next/image";
import { servicesList } from "@/components/Services";
import Lightbox, { youTubeEmbed } from "./Lightbox";
import { Container, Heading } from "./ui";

// The same three client pieces the site already showcases (YouTube), with their own thumbnails
const SUBTITLE = { "01": "YouTube · client", "02": "Instagram Reel", "03": "Explainer" };
const SHORT_TITLE = { "01": "Long-form production", "02": "Short-form showcase", "03": "SaaS product demo" };
// Vertical short shown on a card (site's own server, public/media, not Cloudinary); a tap still opens the full edit
const SHORT = { "02": "reel-5" };
// Card + modal play this file from the site's own server instead of YouTube
// (1080p H.264 web copy of the 4K original, which stays out of git)
const LOCAL_VIDEO = { "01": "/media/videos/jonathan-podcast.mp4" };
const LOCAL_POSTER = { "01": "/media/videos/jonathan-podcast.jpg" };
const WORK = servicesList.map((s) => ({
  id: s.id,
  title: SHORT_TITLE[s.id] || s.title,
  subtitle: SUBTITLE[s.id] || s.tags[0],
  caption: s.tags[2] || s.tags[0],
  poster: s.posterUrl,
  short: SHORT[s.id] || null,
  local: LOCAL_VIDEO[s.id] || null,
  localPoster: LOCAL_POSTER[s.id] || undefined,
  // Nothing plays by itself: the YouTube player opens paused
  embed: youTubeEmbed(s.videoUrl)?.replace("autoplay=1&", "") || null,
  portrait: s.id === "02",
})).concat({
  // Gym / coaching reel from the site's own server: the card shows it, a tap plays it in the modal
  id: "04",
  title: "Coaching",
  subtitle: "Fitness · Instagram Reel",
  caption: "Coaching Reels",
  local: "/media/auth/reel-1.mp4",
  localPoster: "/media/auth/reel-1.jpg",
  portrait: true,
  autoplay: true,
});

function Card({ children, title, subtitle }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[32px] border border-white/20 bg-ar-surface transition-[border-color,transform] duration-500 ease-[var(--ease-ar)] group-hover:-translate-y-1 group-hover:border-white/40">
      <div className="px-6 pb-5 pt-6">
        <p className="text-[16.5px] font-medium tracking-[-0.01em]">{title}</p>
        <p className="mt-0.5 text-[14.5px] text-white/60">{subtitle}</p>
      </div>
      <div className="relative flex-1 overflow-hidden rounded-[32px] bg-[#1a1218]">{children}</div>
    </div>
  );
}

export default function Work() {
  const [active, setActive] = useState(null);
  const item = WORK.find((w) => w.id === active);

  return (
    <section aria-labelledby="home-work" className="pt-28 lg:pt-[128px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-5 xl:flex-row xl:items-center xl:gap-9">
          <Heading id="home-work" light="Edits Built To" bold="Stop The Scroll." className="lg:!text-[56px]" />
          <p className="max-w-[360px] text-[16.5px] font-light leading-[1.45] text-white/75 xl:mt-1">
            Recent client work. Tap a card to watch the full edit.
          </p>
        </div>

        <ul className="ar-reveal mt-10 grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:mt-[58px] xl:grid-cols-4">
          {WORK.map((w) => (
            <li key={w.id}>
              <button
                type="button"
                onClick={() => setActive(w.id)}
                aria-label={`Play ${w.title}`}
                className="group block h-[520px] w-full cursor-pointer text-left min-[480px]:h-[480px] lg:h-[560px] xl:h-[590px]"
              >
                <Card title={w.title} subtitle={w.subtitle}>
                  {w.local ? (
                    // First frame only (no autoplay); "#t=1" makes browsers paint a frame when there's no poster file
                    <video
                      src={`${w.local}#t=1`}
                      poster={w.localPoster}
                      muted
                      playsInline
                      preload="metadata"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-ar)] group-hover:scale-[1.04]"
                    />
                  ) : w.short ? (
                    <video
                      src={`/media/auth/${w.short}.mp4`}
                      poster={`/media/auth/${w.short}.jpg`}
                      muted
                      playsInline
                      preload="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-ar)] group-hover:scale-[1.04]"
                    />
                  ) : (
                    <Image
                      src={w.poster}
                      alt=""
                      fill
                      sizes="(min-width: 1280px) 22vw, (min-width: 480px) 46vw, 92vw"
                      className="object-cover transition-transform duration-700 ease-[var(--ease-ar)] group-hover:scale-[1.04]"
                    />
                  )}
                  <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,7,16,0)_55%,rgba(11,7,16,0.75)_100%)]" />
                  <span aria-hidden="true" className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 scale-90 items-center justify-center rounded-full border border-white/80 opacity-0 backdrop-blur-[2px] transition-[opacity,transform] duration-500 ease-[var(--ease-ar)] group-hover:scale-100 group-hover:opacity-100">
                    <svg viewBox="0 0 24 24" className="ml-0.5 h-3.5 w-3.5 fill-white">
                      <path d="M6 3.8v16.4c0 .8.9 1.3 1.6.8l12.3-8.2c.6-.4.6-1.2 0-1.6L7.6 3c-.7-.5-1.6 0-1.6.8Z" />
                    </svg>
                  </span>
                  <span className="absolute inset-x-0 bottom-0 px-4 pb-6 text-center text-[20px] font-medium tracking-[-0.02em]">{w.caption}</span>
                </Card>
              </button>
            </li>
          ))}
        </ul>
      </Container>

      <Lightbox open={Boolean(item)} onClose={() => setActive(null)} title={item?.title} subtitle={item?.subtitle} portrait={item?.portrait}>
        {item?.local ? (
          <video key={item.id} src={item.local} poster={item.localPoster} controls playsInline autoPlay={Boolean(item.autoplay)} preload="metadata" className="h-full w-full bg-black" />
        ) : item?.embed && (
          <iframe
            src={item.embed}
            title={item.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full"
          />
        )}
      </Lightbox>
    </section>
  );
}
