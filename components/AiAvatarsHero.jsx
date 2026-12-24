import Image from "next/image";
import PageHero, { HeroChecks, HeroChips } from "@/components/home/PageHero";
import { CALENDLY_URL, Container, Spark, btnGhost, btnPrimary } from "@/components/home/ui";
import AiAvatarsVideo from "./AiAvatarsVideo";

const HERO_VIDEO_URL = "https://res.cloudinary.com/dlurrugno/video/upload/v1794320901/ai-avatars-hero-video-com_hs5yek.mp4";

const trustPoints = ["Looks & sounds like you", "Any language, any niche", "No camera needed"];

const toolLogos = [
  { src: "/images/ai-avatars-images/heygen.webp", alt: "HeyGen", width: 565, height: 168, className: "h-8 sm:h-10" },
  { src: "/images/ai-avatars-images/synthesia.webp", alt: "Synthesia", width: 989, height: 168, className: "h-6 sm:h-8" },
  // The Higgsfield image is only the symbol, so the name is written next to it
  { src: "/images/ai-avatars-images/higgsfield.webp", alt: "", width: 187, height: 168, className: "h-7 sm:h-9", label: "Higgsfield" },
];

// /ai-avatars hero on the 2026 design, then the sample video and the tools we build with
const AiAvatarsHero = ({ backgroundUrl = "", plansId = "plans" }) => {
  return (
    <>
      <PageHero backgroundUrl={backgroundUrl || null} labelledBy="avatars-title">
        <HeroChips label="What we make" items={["AI avatar", "Digital twin"]} />
        <h1 id="avatars-title" className="ar-display max-w-[780px] text-[44px] leading-[1.06] sm:text-[64px] lg:text-[78px]">
          Your Face, Your Voice. <strong>Zero Filming.</strong>
        </h1>
        <p className="mt-6 max-w-[620px] text-[17px] font-light leading-[1.5] text-white/80 sm:text-[19.5px] lg:mt-8">
          We create a lifelike AI avatar of you that presents, teaches and sells on camera, so you can post more videos
          every week without ever setting up a camera.
        </p>
        <div className="mt-8 flex flex-col gap-2.5 self-stretch sm:flex-row sm:items-center sm:self-auto">
          <a href={`#${plansId}`} className={`${btnPrimary} sm:!px-[26px]`}>
            See plans
            <Spark />
          </a>
          <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={`${btnGhost} sm:!px-[26px]`}>
            Book a free call
          </a>
        </div>
        <HeroChecks items={trustPoints} />
      </PageHero>

      <section aria-label="AI avatar sample" className="pt-20 lg:pt-[110px]">
        <Container>
          <div className="ar-reveal mx-auto max-w-[1040px]">
            <AiAvatarsVideo url={HERO_VIDEO_URL} title="AI Avatars by AfterRender" />
          </div>
          <div className="ar-reveal mx-auto mt-14 max-w-[1040px] border-t border-white/15 pt-10 text-center">
            <p className="text-[15px] text-white/60">Powered by the world&apos;s top AI avatar tools</p>
            <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-12 gap-y-6">
              {toolLogos.map(({ src, alt, width, height, className, label }) => (
                <li key={src} className="flex items-center gap-2.5">
                  <Image src={src} alt={alt} width={width} height={height} className={`${className} w-auto select-none brightness-0 invert opacity-80`} draggable={false} />
                  {label && <span className="whitespace-nowrap text-[22px] font-bold tracking-tight text-white/80 sm:text-[26px]">{label}</span>}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>
    </>
  );
};

export default AiAvatarsHero;
