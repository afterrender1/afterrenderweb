import React from "react";
import Image from "next/image";
import { Instagram, Quote } from "lucide-react";
import { Container, Heading } from "@/components/home/ui";
import TESTIMONIALS from "@/app/data/applyTestimonials.json";

// Client results for /applynow. Content lives in app/data/applyTestimonials.json:
// { image, handle, link }. Empty image / handle are simply not shown.
// Phones: a swipeable row; lg+: four columns.
export default function ApplyTestimonials() {
  const items = TESTIMONIALS.filter((t) => t.image || t.handle);
  if (!items.length) return null;

  return (
    <section aria-labelledby="apply-results-title" className="pt-28 lg:pt-[150px]">
      <Container>
        <Heading id="apply-results-title" light="Built On Trust," bold="Proven By Results." className="ar-reveal" />
      </Container>

      <ul
        className="no-scrollbar mt-12 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:scroll-px-8 sm:px-8 lg:mt-[56px] lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-20"
        aria-label="Client results"
      >
        {items.map((t, i) => (
          <li
            key={i}
            className="snap-start shrink-0 w-[80%] sm:w-[320px] lg:w-auto flex flex-col items-center text-center rounded-[28px] border border-white/15 bg-ar-surface px-6 py-8"
          >
            {/* Photo over a soft brand-blue backdrop */}
            <div className="relative h-32 w-32 sm:h-36 sm:w-36 shrink-0 overflow-hidden rounded-full ring-1 ring-white/20">
              <span aria-hidden="true" className="absolute inset-0 rounded-full bg-[radial-gradient(80%_100%_at_20%_0%,#794767_0%,#3b1e34_60%,#21121b_100%)]" />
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
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-white/35 text-[13.5px] font-medium text-white transition-[background-color,border-color] hover:border-white/70 hover:bg-white/[0.06]"
                  >
                    <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.handle}
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-white/20 text-[13.5px] font-medium text-white/80">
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
