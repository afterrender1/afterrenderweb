import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BENEFITS, SUCCESS_STORIES, TRUSTPILOT_URL } from "@/app/lib/socialProof";
import StartLink from "./StartLink";
import { Container, Heading, Spark, btnGhost, btnPrimary } from "./ui";

// "Why Our Work Delivers Results." — six benefits in a ruled grid
export function Benefits({ className = "" }) {
  return (
    <section aria-labelledby="benefits-title" className={`pt-28 lg:pt-[150px] ${className}`}>
      <Container>
        <Heading id="benefits-title" light="Why Our Work" bold="Delivers Results." className="ar-reveal" />
        <ul className="mt-12 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:mt-[56px] lg:grid-cols-3 lg:gap-y-[56px]">
          {BENEFITS.map(({ title, description }) => (
            <li key={title} className="ar-reveal border-t border-white/25 pt-8">
              <h3 className="text-[24px] font-light leading-[1.2] tracking-[-0.03em]">{title}</h3>
              <p className="mt-3 max-w-[380px] text-[16.5px] font-light leading-[1.55] text-white/70">{description}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

// "Success Stories From Real Clients." — client results with their numbers
export function SuccessStories({ className = "" }) {
  return (
    <section aria-labelledby="stories-title" className={`pt-28 lg:pt-[150px] ${className}`}>
      <Container>
        <div className="ar-reveal flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <Heading id="stories-title" light="Success Stories From" bold="Real Clients." className="max-w-[640px]" />
          <a
            href={TRUSTPILOT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex shrink-0 items-center gap-1.5 text-[16px] font-medium text-white/90 transition-colors hover:text-white sm:mb-3"
          >
            See more reviews on Trustpilot
            <ArrowUpRight size={17} strokeWidth={1.75} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-[56px] lg:grid-cols-3 xl:grid-cols-5">
          {SUCCESS_STORIES.map(({ id, name, company, quotePrefix, highlight, quoteSuffix, metrics }) => (
            <li key={id} className="ar-reveal flex flex-col rounded-[28px] border border-white/15 bg-ar-surface px-6 pb-7 pt-7">
              <p className="text-[17px] font-medium capitalize">{name.toLowerCase()}</p>
              <p className="mt-0.5 text-[14px] text-white/60">{company}</p>
              <blockquote className="mt-5 flex-1 text-[15px] font-light leading-[1.55] text-white/75">
                “{quotePrefix}
                <strong className="font-medium text-white">{highlight}</strong>
                {quoteSuffix}”
              </blockquote>
              <dl className="mt-2">
                {metrics.map(({ value, label }) => (
                  <div key={label} className="border-t border-white/15 py-4 last:pb-0">
                    <dd className="text-[30px] font-extralight leading-none tracking-[-0.04em]">{value}</dd>
                    <dt className="mt-2 text-[14px] text-white/60">{label}</dt>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

// "Want Your Footage To Look Like This?" closing band: $15 video + strategy call (opens the
// homepage calendar through its #contact deep link)
export function CtaBand({ light = "Want Your Footage", bold = "To Look Like This?" }) {
  return (
    <section aria-labelledby="cta-title" className="pt-28 lg:pt-[140px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-8 border-t border-white/20 pt-14 lg:flex-row lg:items-center lg:justify-between lg:pt-[60px]">
          <Heading id="cta-title" light={light} bold={bold} breakBold className="lg:!text-[52px]" />
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <StartLink className={`${btnPrimary} sm:!px-[26px]`}>
              Get my $15 video
              <Spark />
            </StartLink>
            <Link href="/#contact" className={`${btnGhost} sm:!px-[26px]`}>
              Book my free strategy call
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
