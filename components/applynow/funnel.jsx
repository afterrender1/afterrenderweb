// Page chrome for the Meta Ads landing page (/apply-now-for-ultimate-editting). Visitors stay in the funnel: the logo is
// not a link, and the header and footer only scroll within the page, open the $15 order box or a call. The legal pages
// open in a new tab, so the ad page stays open behind them.
import Image from "next/image";
import BoxLink from "./BoxLink";
import CallButton from "./CallButton";
import { Container, Spark, btnPrimary } from "@/components/home/ui";
import { TEST_EDIT } from "@/app/lib/testEdit";

const price = `$${TEST_EDIT.price}`;

const ANCHORS = [
  { label: "How it works", href: "#how-it-works" },
  { label: "Plans", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

const LEGAL = [
  { name: "Privacy Policy", href: "/privacy-policy" },
  { name: "Refund Policy", href: "/refund-policy" },
  { name: "Terms & Conditions", href: "/terms-conditions" },
];

const anchorCls =
  "relative text-[15.5px] font-medium text-white/80 transition-colors duration-200 hover:text-white after:absolute after:-bottom-1.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-white/60 after:transition-transform after:duration-300 hover:after:scale-x-100 motion-reduce:after:transition-none";

// The brand, not a link (nothing on this page leads to the main website)
export function BrandMark({ className = "" }) {
  return (
    <span className={`inline-flex shrink-0 select-none ${className}`}>
      <Image
        src="/logos/arlogo-white.png"
        alt="AfterRender"
        width={1666}
        height={210}
        priority
        sizes="(min-width: 1440px) 15vw, 208px"
        className="h-auto w-[150px] sm:w-[178px] lg:w-[206px]"
        draggable={false}
      />
    </span>
  );
}

export function FunnelNav() {
  return (
    <header className="relative z-30">
      <nav aria-label="On this page" className="flex items-center justify-between gap-6 pb-5 pt-6 sm:pb-6 lg:pb-[26px] lg:pt-[26px]">
        <BrandMark />
        <div className="flex items-center gap-8 lg:gap-9">
          <ul className="hidden items-center gap-8 md:flex lg:gap-9">
            {ANCHORS.map(({ label, href }) => (
              <li key={href}>
                <a href={href} className={anchorCls}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
          <BoxLink className={`${btnPrimary} !h-[44px] !px-5 !text-[14.5px] sm:!h-[50px] sm:!px-[26px] sm:!text-[16px]`}>
            Get my {price} video
            <Spark />
          </BoxLink>
        </div>
      </nav>
    </header>
  );
}

const footLink = "text-white/60 transition-colors duration-200 hover:text-white";

export function FunnelFooter() {
  return (
    <footer className="pt-16 lg:pt-[72px]">
      <Container>
        <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <BrandMark />
            <p className="mt-4 max-w-[300px] text-[16px] leading-[1.5] text-white/70">Unlimited video editing for creators, coaches and brands.</p>
          </div>
          <div className="flex flex-col gap-3 text-[15px] sm:items-end">
            <a href="mailto:arham@afterrender.com" className={footLink}>
              arham@afterrender.com
            </a>
            <a href="tel:+13076677665" className={footLink}>
              +1 (307) 667-7665
            </a>
            <CallButton className={footLink}>Book a call</CallButton>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/20 py-8 text-[14.5px] text-white/60 sm:flex-row sm:items-center sm:justify-between lg:mt-[48px]">
          <p suppressHydrationWarning>© {new Date().getFullYear()} AfterRender. All rights reserved.</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {LEGAL.map(({ name, href }) => (
              <li key={name}>
                <a href={href} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">
                  {name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </footer>
  );
}
