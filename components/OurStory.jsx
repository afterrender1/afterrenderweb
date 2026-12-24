import Image from "next/image";
import { Container, Heading } from "@/components/home/ui";

// /about-us "Our story": the founder's note on the 2026 design
export default function OurStory({ founderImage = "/images/ArhamKhan.webp", signatureImage = "/images/signature.svg", founderName = "Arham" }) {
  return (
    <section aria-labelledby="story-title" className="pt-28 lg:pt-[150px]">
      <Container className="grid items-center gap-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-20">
        <div className="ar-reveal">
          <p className="text-[15px] font-medium uppercase tracking-[0.16em] text-ar-coral">Our story</p>
          <Heading
            id="story-title"
            light="Turning A Passion For Creativity"
            bold="Into Endless Possibilities."
            className="mt-5 max-w-[720px]"
          />
          <div className="mt-8 max-w-[600px] space-y-5 text-[17px] font-light leading-[1.65] text-white/75">
            <p>
              Afterrender started with a simple idea: help brands stand out with edits people actually stop scrolling
              for. Today, we&apos;re a creative partner to businesses around the world, shaping stories, designs and
              experiences that connect with the people who matter most to them.
            </p>
            <p>
              We&apos;ve always believed great storytelling goes beyond good visuals. It&apos;s about making an impact.
              That belief has guided us from our very first project to the thousands of edits we deliver today, and
              it&apos;s what keeps every video we touch focused on one thing: results for our clients.
            </p>
          </div>
        </div>

        <figure className="ar-reveal relative mx-auto w-full max-w-[460px] pt-16">
          <div className="relative h-[260px] rounded-[28px] border border-white/10 bg-[radial-gradient(80%_100%_at_20%_0%,#794767_0%,#3b1e34_55%,#21121b_100%)] sm:h-[300px]">
            <div className="absolute bottom-0 left-1/2 h-[150%] w-[92%] -translate-x-1/2">
              <Image src={founderImage} alt={founderName} fill sizes="(min-width: 1024px) 420px, 90vw" className="object-contain object-bottom" />
            </div>
          </div>
          {signatureImage && (
            <div className="absolute -left-2 top-0 h-16 w-36">
              <Image src={signatureImage} alt={`${founderName}'s signature`} fill className="-rotate-6 object-contain invert" />
            </div>
          )}
          <figcaption className="mt-4 text-[15px] text-white/60">{founderName}, founder of AfterRender</figcaption>
        </figure>
      </Container>
    </section>
  );
}
