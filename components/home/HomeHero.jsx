"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import AnnouncementTrack, { announcementWrapperStyle } from "@/components/AnnouncementTrack";
import { cloudinaryImage, cloudinarySrcSet } from "@/app/lib/cloudinaryUrl";
import HomeNav from "./HomeNav";
import StartLink from "./StartLink";
import Lightbox from "./Lightbox";
import { openContact } from "./contact";
import { Container, Spark, btnGhost, btnPrimary } from "./ui";

const FORMATS = ["Reels", "Shorts", "TikToks", "YouTube", "Ads", "Thumbnails"];

// The showreel is served from the site itself (public/media/videos): no Cloudinary bandwidth.
// ~1.6 MB 720px copy for phones, ~4 MB 1280px for larger screens.
const reelSrc = () =>
  window.matchMedia("(max-width: 767px)").matches ? "/media/videos/showreel-720.mp4" : "/media/videos/showreel-1280.mp4";
const POSTER_URL = "https://res.cloudinary.com/dlurrugno/image/upload/v1791545041/main-poster_a9zfxj.webp";

// Admin → Events: scrolling announcement strip above the hero
function AnnouncementBar({ text, link, style }) {
  const cls =
    "announcement-bar relative z-20 flex h-8 overflow-hidden text-[12px] font-medium sm:h-9 sm:text-[13.5px] transition-[filter] hover:brightness-110";
  const content = <AnnouncementTrack text={text} style={style} showArrow={Boolean(link)} />;
  const wrap = announcementWrapperStyle(style);
  if (!link) return <div className={cls} style={wrap}>{content}</div>;
  if (link.startsWith("/")) return <Link href={link} className={cls} style={wrap}>{content}</Link>;
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" className={cls} style={wrap}>
      {content}
    </a>
  );
}

// Admin → Events: decorations that swing from the top corners of the hero
function HangingImage({ src, side }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cloudinaryImage(src, { width: 448 })}
      srcSet={cloudinarySrcSet(src, [192, 288, 448])}
      sizes="(min-width: 1024px) 200px, (min-width: 640px) 140px, 88px"
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      fetchPriority="low"
      onError={(e) => (e.currentTarget.style.display = "none")}
      className={`pointer-events-none absolute top-[88px] z-[5] h-auto w-[88px] select-none sm:top-[104px] sm:w-[140px] lg:top-[116px] lg:w-[200px] ${
        side === "left" ? "left-1 animate-hang sm:left-3" : "right-1 animate-hang-reverse sm:right-3"
      }`}
    />
  );
}

function Showreel() {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);

  // Silent preview loop, started only once the page has loaded so it never competes with the
  // hero text, fonts and scripts. The poster shows until then.
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let idle;
    let timer;
    const start = () => {
      video.muted = true;
      if (!video.getAttribute("src")) video.src = reelSrc();
      video.play().catch(() => {});
    };
    const schedule = () => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(start, { timeout: 2000 });
      else timer = setTimeout(start, 200);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (idle) window.cancelIdleCallback(idle);
      clearTimeout(timer);
    };
  }, []);

  const show = () => {
    ref.current?.pause();
    setOpen(true);
  };
  const hide = useCallback(() => {
    setOpen(false);
    ref.current?.play().catch(() => {});
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label="Play the AfterRender showreel with sound"
        className="group relative block aspect-[4/4.1] w-full cursor-pointer overflow-hidden rounded-[24px] border border-white/20 bg-[linear-gradient(135deg,#9d5c7f_0%,#5a3049_45%,#1d0f1a_100%)] text-left sm:aspect-[16/10] xl:aspect-square"
      >
        <Image
          src={POSTER_URL}
          alt="AfterRender video editing showreel"
          fill
          priority
          sizes="(min-width: 1280px) 40vw, 92vw"
          className="object-cover"
        />
        <video
          ref={ref}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
          data-ambient=""
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.2s] ease-[var(--ease-ar)] group-hover:scale-[1.03]"
        />
        {/* Plum wash, as in the reference, so the caption always reads */}
        <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(140deg,rgba(157,92,127,0.38)_0%,rgba(60,28,50,0.25)_45%,rgba(18,10,18,0.85)_100%)]" />
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/5 bg-[linear-gradient(180deg,rgba(18,10,18,0)_0%,rgba(18,10,18,0.88)_100%)]" />
        <span className="absolute inset-x-0 bottom-0 flex items-center gap-3.5 p-5 sm:p-6">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/0 backdrop-blur-[2px] transition-[background-color,transform] duration-300 ease-[var(--ease-ar)] group-hover:scale-105 group-hover:bg-white/15">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-0.5 h-3.5 w-3.5 fill-white">
              <path d="M6 3.8v16.4c0 .8.9 1.3 1.6.8l12.3-8.2c.6-.4.6-1.2 0-1.6L7.6 3c-.7-.5-1.6 0-1.6.8Z" />
            </svg>
          </span>
          <span>
            <span className="block text-[16.5px] font-semibold tracking-[-0.01em]">AfterRender showreel</span>
            <span className="block text-[13px] text-white/65">
              Short-form, long-form and design work<span className="hidden sm:inline"> · play with sound</span>
            </span>
          </span>
        </span>
      </button>

      <Lightbox open={open} onClose={hide} title="AfterRender showreel" subtitle="Recent client work">
        {open && (
          <video
            src={reelSrc()}
            poster={POSTER_URL}
            autoPlay
            controls
            playsInline
            controlsList="nodownload"
            className="h-full w-full bg-black object-contain"
          />
        )}
      </Lightbox>
    </>
  );
}

// `event`: live admin event (announcement, offer, decorations, headline colors) or null.
// `priceStrip`: [{ price, label }] built on the server from the live plan prices.
export default function HomeHero({ event = null, priceStrip = [] }) {
  const gradient = event?.headlineGradient;
  const offer = event?.offer;

  return (
    <>
      {event?.announcementText && (
        <AnnouncementBar text={event.announcementText} link={event.announcementLink} style={event.announcementStyle} />
      )}
      <section aria-labelledby="home-hero-title" className="p-2 sm:p-3">
        <div className="relative overflow-hidden rounded-[22px] bg-[#120a12] sm:rounded-[28px]">
          {/* Backdrop: the reference's plum glow (or the event background, toned down) */}
          {event?.backgroundUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cloudinaryImage(event.backgroundUrl, { width: 1920 })}
              srcSet={cloudinarySrcSet(event.backgroundUrl, [640, 960, 1280, 1920, 2560])}
              sizes="100vw"
              alt=""
              aria-hidden="true"
              fetchPriority="high"
              decoding="async"
              onError={(e) => (e.currentTarget.style.display = "none")}
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_62%_at_14%_74%,rgba(88,44,76,0.92)_0%,rgba(52,26,45,0.55)_42%,rgba(18,10,18,0)_78%)]"
          />
          {event?.topLeftUrl && <HangingImage src={event.topLeftUrl} side="left" />}
          {event?.topRightUrl && <HangingImage src={event.topRightUrl} side="right" />}

          <Container className="relative !px-4 sm:!px-6 lg:!px-[68px]">
            <HomeNav />

            <div className="grid gap-10 pb-10 pt-9 sm:pt-12 lg:pt-[56px] xl:grid-cols-[minmax(0,1fr)_minmax(0,600px)] xl:gap-[10px] xl:pb-0 xl:pt-[65px]">
              <div className="ar-rise flex flex-col">
                <ul className="flex flex-wrap gap-2" aria-label="What we edit">
                  {offer && (
                    <li>
                      <a
                        href="#pricing"
                        className="inline-flex h-[34px] items-center rounded-lg px-3.5 text-[14px] font-semibold transition-[filter] hover:brightness-110"
                        style={{ backgroundColor: offer.badgeColor, color: "#fff" }}
                      >
                        {offer.text}
                      </a>
                    </li>
                  )}
                  {FORMATS.map((f) => (
                    <li key={f} className="inline-flex h-[34px] items-center rounded-lg bg-ar-chip px-3.5 text-[14px] text-white/90">
                      {f}
                    </li>
                  ))}
                </ul>

                <p className="mt-6 text-[17px] text-white/90 sm:text-[19px]">Your full video editing team</p>

                <h1
                  id="home-hero-title"
                  className="ar-display mt-5 text-[46px] leading-[1.06] sm:text-[64px] lg:mt-7 lg:text-[clamp(56px,5.4vw,78px)]"
                >
                  Unlimited Video Editing,{" "}
                  <strong
                    className={gradient ? "bg-clip-text text-transparent" : undefined}
                    style={gradient ? { backgroundImage: `linear-gradient(90deg, ${gradient.from}, ${gradient.via}, ${gradient.to})` } : undefined}
                  >
                    One Simple Subscription.
                  </strong>
                </h1>

                <p className="mt-6 max-w-[552px] text-[17px] font-light leading-[1.5] text-white/75 sm:text-[19.5px] lg:mt-8">
                  Short-form, long-form, graphic design and AI avatars, edited by a dedicated team and delivered in 24 to 72 hours. No
                  contracts.
                </p>

                <div className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <StartLink className={`${btnPrimary} sm:!px-[26px]`}>
                    Get my $15 video
                    <Spark />
                  </StartLink>
                  <a href="#contact" onClick={openContact} className={`${btnGhost} sm:!px-[26px]`}>
                    Book my free strategy call
                  </a>
                </div>
              </div>

              <div className="ar-rise [animation-delay:120ms] xl:mr-10">
                <Showreel />
              </div>
            </div>

            {priceStrip.length > 0 && (
              <dl className="grid grid-cols-2 gap-y-6 pb-8 pt-2 sm:flex sm:flex-wrap sm:justify-end sm:pb-12 lg:pb-[72px] lg:pt-14">
                {priceStrip.map(({ price, label, was }) => (
                  <div key={label} className="flex flex-col-reverse border-l border-white/25 pl-6 pr-4 sm:pr-8">
                    <dt className="mt-1.5 text-[14.5px] text-white/70">{label}</dt>
                    <dd className="text-[26px] font-light tracking-[-0.03em] sm:text-[32px]">
                      {was && (
                        <>
                          <span className="sr-only">Was {was}, now </span>
                          <s aria-hidden="true" className="mr-2 text-[16px] text-white/40">
                            {was}
                          </s>
                        </>
                      )}
                      {price}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </Container>
        </div>
      </section>
    </>
  );
}
