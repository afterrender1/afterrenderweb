import { Check, ArrowRight, Clock } from "lucide-react";
import PageHero, { HeroChecks, HeroChips } from "@/components/home/PageHero";
import { CALENDLY_URL, btnGhost, btnPrimary } from "@/components/home/ui";
import WebsiteShowcaseCarousel from "./WebsiteShowcaseCarousel";

const WHATSAPP_NUMBER = "923235100033";
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  "Hi! I'm interested in the $300 Landing Page Website package."
)}`;

const pages = [
  { label: "Home", note: "Hero, offers & highlights" },
  { label: "About", note: "Your story & your team" },
  { label: "Services", note: "What you offer, clearly" },
  { label: "Contact", note: "Form, map & WhatsApp" },
];

const features = [
  "Fully mobile responsive",
  "SEO-ready structure",
  "Fast loading speed",
  "Custom design, no templates",
  "Contact form & WhatsApp button",
  "Free SSL & 7 days support",
];

const highlights = ["Custom design", "Mobile-first", "SEO-ready", "Delivered in 5–7 days"];

// /website hero on the 2026 design: headline and the $300 package card, then recent websites.
// `backgroundUrl`: the live event background; `showcase`: portfolio items for the carousel.
const WebsiteHero = ({ backgroundUrl = "", showcase = [] }) => {
  return (
    <PageHero backgroundUrl={backgroundUrl || null} labelledBy="web-title">
      <div id="pricing" className="grid w-full scroll-mt-6 items-center gap-12 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-16">
        <div className="min-w-0">
          <HeroChips label="What we build" items={["Landing pages", "Business websites", "Portfolio sites"]} />
          <h1 id="web-title" className="ar-display max-w-[720px] text-[44px] leading-[1.06] sm:text-[64px] lg:text-[74px]">
            We Build Websites <strong>That Win Clients.</strong>
          </h1>
          <p className="mt-6 max-w-[560px] text-[17px] font-light leading-[1.5] text-white/80 sm:text-[19.5px] lg:mt-8">
            A fast, modern and mobile-friendly website for your business, designed and built by our team and delivered
            ready to launch.
          </p>
          <HeroChecks items={highlights} />
        </div>

        <div className="w-full rounded-[28px] border border-white/20 bg-[#0b0710]/70 backdrop-blur-sm">
          <div className="p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3 text-[13px]">
              <span className="font-medium text-ar-coral">Website package</span>
              <span className="flex items-center gap-1.5 text-white/60">
                <Clock size={13} aria-hidden="true" />
                5–7 day delivery
              </span>
            </div>
            <h2 className="mt-3 text-[24px] font-light tracking-[-0.02em]">Landing Page Website</h2>
            <p className="mt-1.5 text-[15px] font-light leading-[1.5] text-white/65">
              Everything a new business needs to look professional online and start getting enquiries.
            </p>
            <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-[52px] font-extralight leading-none tracking-[-0.05em]">$300</span>
              <span className="text-[15px] text-white/60">USD</span>
              <del className="text-[15px] text-white/45">
                <span className="sr-only">Regular price </span>$400
              </del>
              <span className="text-[13.5px] font-medium text-ar-coral">Save $100</span>
            </div>
            <p className="mt-2 text-[13.5px] text-white/60">One-time payment, no monthly fees</p>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-[1.3fr_1fr]">
              <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={`${btnPrimary} !px-5`}>
                Book a free call
                <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-0.5" />
              </a>
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={`${btnGhost} !px-5`}>
                WhatsApp us
              </a>
            </div>
          </div>

          <div className="border-t border-white/15 px-6 py-6 sm:px-7">
            <p className="text-[13px] font-medium text-white/55">4 custom pages</p>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
              {pages.map(({ label, note }) => (
                <div key={label} className="min-w-0">
                  <dt className="text-[14.5px] font-medium">{label}</dt>
                  <dd className="text-[13px] leading-snug text-white/55">{note}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-[13px] font-medium text-white/55">Included on every page</p>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
              {features.map((text) => (
                <li key={text} className="flex items-start gap-2 text-[13.5px] leading-snug text-white/80">
                  <Check size={14} strokeWidth={2.25} className="mt-0.5 shrink-0 text-ar-coral" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <p className="rounded-b-[28px] border-t border-white/15 px-6 py-4 text-[13.5px] text-white/60 sm:px-7">
            Need more pages or e-commerce?{" "}
            <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">
              Get a custom quote
            </a>
          </p>
        </div>
      </div>

      {showcase.length > 0 && (
        <div className="mt-14 w-full">
          <WebsiteShowcaseCarousel items={showcase} />
        </div>
      )}
    </PageHero>
  );
};

export default WebsiteHero;
