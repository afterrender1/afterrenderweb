import Link from "next/link";
import PageHero, { HeroChecks } from "@/components/home/PageHero";
import { CALENDLY_URL, btnGhost, btnPrimary } from "@/components/home/ui";

// /about-us hero on the 2026 design
export default function AboutUsHero() {
  return (
    <PageHero labelledBy="about-title">
      <h1 id="about-title" className="ar-display max-w-[780px] text-[44px] leading-[1.06] sm:text-[64px] lg:text-[78px]">
        Turning Ideas Into <strong>Visuals That Inspire.</strong>
      </h1>
      <p className="mt-6 max-w-[620px] text-[17px] font-light leading-[1.5] text-white/80 sm:text-[19.5px] lg:mt-8">
        At AfterRender, we blend creativity, strategy and technology to craft videos, graphics and AI-driven content
        that elevate brands and engage audiences across every platform.
      </p>
      <div className="mt-8 flex flex-col gap-2.5 self-stretch sm:flex-row sm:items-center sm:self-auto">
        <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
          Work with us
        </a>
        <Link href="/apply" className={btnGhost}>
          Join our team
        </Link>
      </div>
      <HeroChecks items={["Tailored visual craftsmanship", "AI-driven creative speed", "Scalable content partnerships"]} />
    </PageHero>
  );
}
