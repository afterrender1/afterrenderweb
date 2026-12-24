import { Check } from "lucide-react";
import { cloudinaryImage, cloudinarySrcSet } from "@/app/lib/cloudinaryUrl";
import HomeNav from "./HomeNav";
import { Container } from "./ui";

// Hero card shared by the inner pages: the navbar, the plum glow (or the live event background,
// toned down) and the page's own content. `align`: "left" (default) or "center".
export default function PageHero({ backgroundUrl = null, align = "left", labelledBy, children }) {
  return (
    <section aria-labelledby={labelledBy} className="p-2 sm:p-3">
      <div className="relative overflow-hidden rounded-[22px] bg-[#120a12] sm:rounded-[28px]">
        {backgroundUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cloudinaryImage(backgroundUrl, { width: 1920 })}
            srcSet={cloudinarySrcSet(backgroundUrl, [640, 960, 1280, 1920, 2560])}
            sizes="100vw"
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_72%_at_12%_62%,rgba(88,44,76,0.92)_0%,rgba(52,26,45,0.55)_42%,rgba(18,10,18,0)_78%)]"
        />
        <Container className="relative !px-4 sm:!px-6 lg:!px-[68px]">
          <HomeNav />
          <div
            className={`ar-rise flex flex-col pb-14 pt-12 sm:pb-16 sm:pt-[72px] lg:pb-[80px] lg:pt-[96px] ${
              align === "center" ? "items-center text-center" : "items-start"
            }`}
          >
            {children}
          </div>
        </Container>
      </div>
    </section>
  );
}

// Small chips above a hero heading ("Short-form", "Real estate", …)
export function HeroChips({ items, label }) {
  return (
    <ul aria-label={label} className="mb-7 flex flex-wrap gap-2">
      {items.map((t) => (
        <li key={t} className="inline-flex h-[34px] items-center rounded-lg bg-ar-chip px-3.5 text-[14px] text-white/90">
          {t}
        </li>
      ))}
    </ul>
  );
}

// "✓ Pay once  ✓ No contract" row under the hero buttons
export function HeroChecks({ items }) {
  return (
    <ul className="mt-8 flex flex-wrap gap-x-7 gap-y-2.5">
      {items.map((t) => (
        <li key={t} className="flex items-center gap-2 text-[15.5px] text-white/80">
          <Check size={15} strokeWidth={2} className="text-ar-coral" aria-hidden="true" />
          {t}
        </li>
      ))}
    </ul>
  );
}
