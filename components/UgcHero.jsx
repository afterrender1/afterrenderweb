import Link from "next/link";
import PageHero, { HeroChecks, HeroChips } from "@/components/home/PageHero";
import { CALENDLY_URL, Spark, btnGhost, btnPrimary } from "@/components/home/ui";

const TRUST_POINTS = ["Hooks & scripts written for you", "Made for TikTok & Meta ads", "Ready to post in 9:16"];

// /UGC-Videos hero on the 2026 design
export default function UgcHero() {
  return (
    <PageHero labelledBy="ugc-title">
      <HeroChips label="Made for" items={["UGC video ads", "TikTok ads", "Meta ads"]} />
      <h1 id="ugc-title" className="ar-display max-w-[780px] text-[44px] leading-[1.06] sm:text-[64px] lg:text-[78px]">
        Scroll-Stopping UGC Videos <strong>For Meta Ads.</strong>
      </h1>
      <p className="mt-6 max-w-[620px] text-[17px] font-light leading-[1.5] text-white/80 sm:text-[19.5px] lg:mt-8">
        Send us your product. We write the hooks and scripts, create authentic creator-style videos and deliver ads that
        feel native in the feed, built to make people stop, watch and buy.
      </p>
      <div className="mt-8 flex flex-col gap-2.5 self-stretch sm:flex-row sm:items-center sm:self-auto">
        <Link href="#packages" className={`${btnPrimary} sm:!px-[26px]`}>
          See packages
          <Spark />
        </Link>
        <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={`${btnGhost} sm:!px-[26px]`}>
          Book a free call
        </a>
      </div>
      <HeroChecks items={TRUST_POINTS} />
    </PageHero>
  );
}
