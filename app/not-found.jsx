import Link from "next/link";
import { ArrowRight } from "lucide-react";
import SiteShell from "@/components/home/SiteShell";
import PageHero from "@/components/home/PageHero";
import { btnGhost, btnPrimary } from "@/components/home/ui";

export const metadata = {
  title: "Page not found | AfterRender",
  robots: { index: false },
};

// 404 on the 2026 design (Next's default page is light)
export default function NotFound() {
  return (
    <SiteShell>
      <PageHero labelledBy="not-found-title" align="center">
        <p className="text-[15px] font-medium text-ar-coral">404</p>
        <h1 id="not-found-title" className="ar-display mt-4 text-[40px] sm:text-[56px] lg:text-[68px]">
          This Page <strong>Doesn&apos;t Exist.</strong>
        </h1>
        <p className="mt-6 max-w-[560px] text-[16px] font-light leading-[1.6] text-white/75 sm:text-[18px]">
          The link may be old or mistyped. Head back home or see what we&apos;ve made for our clients.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/" className={`group ${btnPrimary}`}>
            Back to home
            <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
          <Link href="/our-work" className={btnGhost}>
            See our work
          </Link>
        </div>
      </PageHero>
    </SiteShell>
  );
}
