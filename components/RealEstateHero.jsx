import PageHero, { HeroChecks, HeroChips } from "@/components/home/PageHero";
import { CALENDLY_URL, Spark, btnGhost, btnPrimary } from "@/components/home/ui";

// /real-estate hero on the 2026 design
const RealEstateHero = () => {
  return (
    <PageHero labelledBy="re-title">
      <HeroChips label="How it works" items={["Done for you", "Filmed twice a week"]} />
      <h1 id="re-title" className="ar-display max-w-[820px] text-[44px] leading-[1.06] sm:text-[64px] lg:text-[78px]">
        Video Content For Your Business, <strong>Handled Start To Finish.</strong>
      </h1>
      <p className="mt-6 max-w-[620px] text-[17px] font-light leading-[1.5] text-white/80 sm:text-[19.5px] lg:mt-8">
        We write the scripts, film at your location twice a week, edit everything, and post it to your channels. You just
        show up on camera, or don&apos;t. We can work around you.
      </p>
      <div className="mt-8 flex flex-col gap-2.5 self-stretch sm:flex-row sm:items-center sm:self-auto">
        <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={`${btnPrimary} sm:!px-[26px]`}>
          Book a free call
          <Spark />
        </a>
        <a href="#packages" className={`${btnGhost} sm:!px-[26px]`}>
          See packages
        </a>
      </div>
      <HeroChecks items={["Scripts written for every video", "Filmed at your location", "We upload it for you"]} />
    </PageHero>
  );
};

export default RealEstateHero;
