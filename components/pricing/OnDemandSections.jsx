import Link from "next/link";
import { Container, Heading } from "@/components/home/ui";

const STEPS = [
  { title: "Pick a pack", text: "Choose the format and the number of videos. Pay once, no subscription." },
  { title: "Send your footage", text: "Submit each project from your client dashboard with a link to your raw files." },
  { title: "Get your edits", text: "Review the finished videos on your dashboard and download them when they’re ready." },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="od-steps" className="pt-28 lg:pt-[150px]">
      <Container>
        <Heading id="od-steps" light="How On Demand" bold="Works." className="ar-reveal" />
        <ol className="ar-reveal mt-12 grid gap-x-5 gap-y-10 lg:mt-[56px] lg:grid-cols-3">
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className="flex gap-4 border-t border-white/25 pt-8">
              <span className="text-[24px] font-extralight leading-[1.2] text-ar-coral-deep">{i + 1}</span>
              <div>
                <h3 className="text-[24px] font-light leading-[1.2] tracking-[-0.03em]">{title}</h3>
                <p className="mt-3 max-w-[340px] text-[16.5px] font-light leading-[1.55] text-white/70">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

// "Posting Every Week? Go Monthly." — `from`: the live lowest monthly plan price, already formatted
export function GoMonthly({ from }) {
  return (
    <section aria-labelledby="od-monthly" className="pt-24 lg:pt-[130px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-8 rounded-[28px] border border-white/25 bg-[linear-gradient(100deg,#7b4868_0%,#4e2b43_45%,#21121b_100%)] px-7 py-10 sm:px-12 lg:flex-row lg:items-center lg:justify-between lg:rounded-[32px] lg:px-[56px] lg:py-[48px]">
          <div>
            <h2 id="od-monthly" className="ar-display text-[34px] sm:text-[44px] lg:text-[46px]">
              Posting Every Week? <strong>Go Monthly.</strong>
            </h2>
            <p className="mt-3 max-w-[560px] text-[16.5px] font-light leading-[1.55] text-white/80">
              Plans start at {from}/month with unlimited requests and revisions, so every video costs less.
            </p>
          </div>
          <Link
            href="/pricing"
            className="inline-flex h-[50px] shrink-0 items-center justify-center self-start rounded-full bg-white px-7 text-[15.5px] font-semibold text-[#0b0710] transition-[background-color] duration-300 hover:bg-[#f3eef2] lg:self-auto"
          >
            See monthly plans
          </Link>
        </div>
      </Container>
    </section>
  );
}
