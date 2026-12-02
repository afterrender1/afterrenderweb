import React from "react";
import Image from "next/image";
import { Instagram, Quote } from "lucide-react";
import TESTIMONIALS from "@/app/data/applyTestimonials.json";

// Client results for /applynow. Content lives in app/data/applyTestimonials.json:
// { image, handle, link }. Empty image / handle are simply not shown.
// Phones: a swipeable row; lg+: four columns.
export default function ApplyTestimonials({ serifClass = "" }) {
  const items = TESTIMONIALS.filter((t) => t.image || t.handle);
  if (!items.length) return null;

  return (
    <section className="pb-20 sm:pb-28">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 text-center">
        <h2 className="text-[28px] sm:text-4xl md:text-[44px] font-extrabold tracking-tight text-gray-950 leading-[1.15]">
          Built on Trust,{" "}
          <span className={`${serifClass} italic font-normal text-transparent bg-clip-text bg-gradient-to-r from-[#1E6FE0] via-[#48A2FF] to-[#7CC0FF] pr-1`}>
            Proven by Results
          </span>
        </h2>
      </div>

      <ul
        className="no-scrollbar mt-10 sm:mt-14 mx-auto max-w-7xl flex lg:grid lg:grid-cols-4 gap-4 sm:gap-5 overflow-x-auto lg:overflow-visible snap-x snap-mandatory scroll-px-4 sm:scroll-px-6 px-4 sm:px-6 lg:px-8 pb-2"
        aria-label="Client results"
      >
        {items.map((t, i) => (
          <li
            key={i}
            className="snap-start shrink-0 w-[80%] sm:w-[320px] lg:w-auto flex flex-col items-center text-center rounded-2xl bg-white border border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] px-5 py-6 sm:px-6"
          >
            {/* Photo over a soft brand-blue backdrop */}
            <div className="relative h-32 w-32 sm:h-36 sm:w-36 shrink-0 overflow-hidden rounded-full ring-4 ring-[#48A2FF]/15">
              <span aria-hidden="true" className="absolute inset-0 rounded-full bg-gradient-to-br from-[#48A2FF] to-[#C9E4FF]" />
              {t.image?.startsWith("/") ? (
                // Local files (public/images/trusted) go through next/image: resized + WebP/AVIF instead of 2MB PNGs
                <Image src={t.image} alt={t.handle || "Client"} fill sizes="144px" className="relative object-cover" />
              ) : t.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- any image URL can be pasted into the JSON
                <img src={t.image} alt={t.handle || "Client"} loading="lazy" decoding="async" className="relative h-full w-full rounded-full object-cover" />
              ) : (
                <span className="absolute inset-0 grid place-items-center rounded-full text-white/90">
                  <Quote className="w-9 h-9" fill="currentColor" strokeWidth={0} aria-hidden="true" />
                </span>
              )}
            </div>


            {t.handle && (
              <div className="mt-5">
                {t.link ? (
                  <a
                    href={t.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-[#48A2FF]/40 bg-[#48A2FF]/[0.06] text-[13px] font-semibold text-[#1E6FE0] hover:bg-[#48A2FF]/[0.12] transition-colors"
                  >
                    <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.handle}
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-gray-200 text-[13px] font-semibold text-gray-700">
                    <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.handle}
                  </span>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
