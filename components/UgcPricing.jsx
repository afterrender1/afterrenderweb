// /UGC-Videos packages. "Get started" opens the Calendly booking for now (no checkout for these packages yet).
import { Check } from "lucide-react";
import { CALENDLY_URL } from "@/app/lib/seo";
import { Container, Heading } from "@/components/home/ui";

export const UGC_PACKAGES = [
  {
    id: "starter",
    name: "Starter",
    price: 49,
    description: "Raw UGC video",
    pitch: "1 raw video, filmed by a real human creator",
    featuresTitle: "What's included",
    features: [
      "Filmed by a real human creator (male or female, your choice)",
      "40–45 seconds long",
      "Clean, unedited footage",
      "2 versions: 9:16 + 16:9",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 99,
    description: "Edited and ready to run on Meta.",
    pitch: "1 video, professionally edited for Meta Ads",
    featuresTitle: "Everything in Starter, plus:",
    features: ["Professional editing for Meta Ads", "Captions, hook and CTA", "2 versions: 9:16 + 16:9"],
    featured: true,
  },
  {
    id: "growth",
    name: "Growth",
    price: 249,
    description: "3 UGC videos",
    pitch: "Save $48 compared with 3 Pro videos",
    featuresTitle: "What's included",
    features: ["Everything in Pro, for 3 videos", "Different hooks or angles to test", "Save $48 compared with 3 Pro videos"],
  },
];

function PackageCard({ pkg }) {
  const { featured } = pkg;
  return (
    <li
      className={`ar-reveal flex flex-col rounded-[28px] border px-7 pb-7 pt-7 ${
        featured ? "border-white/45 bg-[linear-gradient(180deg,#7b4868_0%,#4e2b43_45%,#21121b_100%)]" : "border-white/15 bg-ar-surface"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] font-medium text-ar-coral">UGC pack</p>
        {featured && <span className="rounded-full border border-white/50 px-3 py-1 text-[12.5px] font-medium text-white/90">Most popular</span>}
      </div>
      <h3 className="mt-3 text-[24px] font-light tracking-[-0.02em]">{pkg.name}</h3>
      <p className="mt-6 flex items-baseline gap-2">
        <span className="text-[52px] font-extralight leading-none tracking-[-0.05em]">${pkg.price}</span>
        <span className="text-[15px] font-light text-white/65">USD, one-time</span>
      </p>
      <p className="mt-5 text-[15.5px] font-light leading-[1.5] text-white/70">{pkg.description}</p>
      <a
        href={CALENDLY_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`mt-7 inline-flex h-[50px] items-center justify-center rounded-full text-[15.5px] font-semibold transition-[background-color,border-color] duration-300 ${
          featured ? "bg-white text-[#0b0710] hover:bg-[#f3eef2]" : "border border-white/40 hover:border-white/80 hover:bg-white/[0.06]"
        }`}
      >
        Get started
        <span className="sr-only"> with the {pkg.name} UGC package (opens a booking page)</span>
      </a>
      <div className="mt-7 border-t border-white/15 pt-6">
        <p className="text-[16px] font-medium leading-snug">{pkg.pitch}</p>
        <h4 className="mt-5 text-[14px] font-medium text-white/60">{pkg.featuresTitle}</h4>
        <ul className="mt-3 space-y-2.5">
          {pkg.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5 text-[15px] font-light leading-[1.45] text-white/80">
              <Check aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-ar-coral" strokeWidth={2} />
              {feature}
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

// /UGC-Videos packages on the 2026 design. "Get started" opens the Calendly booking for now
// (no checkout for these packages yet).
export default function UgcPricing() {
  return (
    <section id="packages" aria-labelledby="ugc-packages-title" className="scroll-mt-6 pt-28 lg:pt-[150px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <Heading id="ugc-packages-title" light="Simple Pricing," bold="No Subscription." />
          <p className="max-w-[360px] text-[17px] font-light leading-[1.6] text-white/75 lg:mb-2">
            Pick a package and book a quick call. We&apos;ll confirm the details and get started on your videos.
          </p>
        </div>
        <ul className="mt-12 grid items-start gap-4 lg:mt-[56px] lg:grid-cols-3 lg:gap-5">
          {UGC_PACKAGES.map((pkg) => (
            <PackageCard key={pkg.id} pkg={pkg} />
          ))}
        </ul>
      </Container>
    </section>
  );
}
