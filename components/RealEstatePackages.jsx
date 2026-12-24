import { Check } from "lucide-react";
import { CALENDLY_URL, Container, Heading } from "@/components/home/ui";

const packages = [
  {
    name: "Starter",
    badge: "STARTER",
    price: "2,500",
    tagline: "Good for businesses getting started with regular video.",
    featured: false,
    features: [
      "10 videos shot on mobile",
      "Scripts written for every video",
      "Edited in Adobe Premiere Pro and After Effects",
      "5 static posts",
      "We upload everything to your channels",
      "Shoots twice a week at your location",
    ],
  },
  {
    name: "Pro",
    badge: "MOST POPULAR",
    price: "5,000",
    tagline: "For brands that want a more polished, cinematic look.",
    featured: true,
    features: [
      "10 videos shot on a professional cinema camera",
      "Color graded in DaVinci Resolve for a high-end finish",
      "Scripts written for every video",
      "Edited in Adobe Premiere Pro and After Effects",
      "7 static posts",
      "We upload everything to your channels",
      "Shoots twice a week at your location",
    ],
  },
  {
    name: "Premium",
    badge: "PREMIUM",
    price: "15,000",
    tagline: "For businesses that want to post every single day.",
    featured: false,
    features: [
      "30 videos shot on a professional cinema camera",
      "Color graded in DaVinci Resolve",
      "Scripts written for every video",
      "Edited in Adobe Premiere Pro and After Effects",
      "10 static posts",
      "We upload everything to your channels",
      "Shoots twice a week at your location",
    ],
  },
];

// /real-estate monthly packages on the 2026 design. "Book a free call" opens the Calendly booking.
const RealEstatePackages = () => {
  return (
    <section id="packages" aria-labelledby="re-packages-title" className="scroll-mt-6 pt-28 lg:pt-[150px]">
      <Container>
        <Heading id="re-packages-title" light="Pick The Plan That" bold="Fits Your Pace." className="ar-reveal max-w-[760px]" />
        <ul className="mt-12 grid items-stretch gap-4 lg:mt-[56px] lg:grid-cols-3 lg:gap-5">
          {packages.map((pkg) => (
            <li
              key={pkg.name}
              className={`ar-reveal flex flex-col rounded-[28px] border px-7 pb-7 pt-7 ${
                pkg.featured ? "border-white/45 bg-[linear-gradient(180deg,#7b4868_0%,#4e2b43_45%,#21121b_100%)]" : "border-white/15 bg-ar-surface"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[24px] font-light tracking-[-0.02em]">{pkg.name} plan</h3>
                {pkg.featured && <span className="rounded-full border border-white/50 px-3 py-1 text-[12.5px] font-medium text-white/90">Most popular</span>}
              </div>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="text-[52px] font-extralight leading-none tracking-[-0.05em]">${pkg.price}</span>
                <span className="text-[15px] font-light text-white/65">/month</span>
              </p>
              <p className="mt-5 text-[15.5px] font-light leading-[1.5] text-white/70">{pkg.tagline}</p>
              <a
                href={CALENDLY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`mt-7 inline-flex h-[50px] items-center justify-center rounded-full text-[15.5px] font-semibold transition-[background-color,border-color] duration-300 ${
                  pkg.featured ? "bg-white text-[#0b0710] hover:bg-[#f3eef2]" : "border border-white/40 hover:border-white/80 hover:bg-white/[0.06]"
                }`}
              >
                Book a free call
                <span className="sr-only"> about the {pkg.name} plan</span>
              </a>
              <ul className="mt-7 flex-1 space-y-2.5 border-t border-white/15 pt-6">
                {pkg.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-[15px] font-light leading-[1.45] text-white/80">
                    <Check aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-ar-coral" strokeWidth={2} />
                    {feature}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
};

export default RealEstatePackages;
