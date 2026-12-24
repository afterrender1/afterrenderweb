import { ArrowRight, Check } from "lucide-react";
import { CALENDLY_URL, Container, Heading, btnPrimary } from "@/components/home/ui";

const features = [
  "10 AI avatar videos every month",
  "Your custom AI avatar and voice",
  "Unlimited revisions",
  "Upgrade or downgrade anytime",
  "Dedicated project manager",
  "Pause or cancel anytime",
  "Unlimited brands",
  "No long-term contract",
  "Unlimited user seats",
  "Monday to Friday production",
];

// /ai-avatars membership on the 2026 design. "Book a call" opens the Calendly booking.
export default function AiAvatarsMembership() {
  return (
    <section id="plans" aria-labelledby="ai-membership-heading" className="scroll-mt-6 pt-28 lg:pt-[150px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <Heading id="ai-membership-heading" light="Your AI Avatar." bold="One Simple Plan." breakBold />
          <p className="max-w-[380px] text-[17px] font-light leading-[1.6] text-white/75 lg:mb-2">
            Your face, your voice, without the filming. Get 10 AI avatar videos every month, ready to share. No setup fees.
          </p>
        </div>

        <div className="ar-reveal relative mt-12 grid gap-2 rounded-[32px] border border-white/15 bg-ar-surface p-2 lg:mt-[56px] lg:grid-cols-[0.85fr_1.15fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/ai-avatars-images/50-off.webp"
            alt="50% off"
            width={1536}
            height={1024}
            draggable={false}
            className="pointer-events-none absolute -left-3 -top-7 z-20 h-auto w-24 select-none sm:-left-8 sm:-top-12 sm:w-40"
          />
          <div className="flex flex-col rounded-[26px] border border-white/30 bg-[linear-gradient(180deg,#7b4868_0%,#4e2b43_45%,#21121b_100%)] p-7 sm:p-9">
            <div className="flex flex-wrap items-center justify-end gap-3">
              <span className="rounded-full border border-white/50 px-3 py-1 text-[12.5px] font-medium text-white/90">Monthly membership</span>
            </div>
            <h3 className="mt-8 text-[34px] font-light tracking-[-0.03em] sm:mt-12">AI Creator</h3>
            <p className="mt-2 max-w-[300px] text-[16px] font-light leading-[1.55] text-white/75">
              Your own AI avatar. A month of content. More time for your business.
            </p>
            <div className="mt-10 lg:mt-auto lg:pt-16">
              <a
                href={CALENDLY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`${btnPrimary} w-full`}
              >
                Book a call
                <ArrowRight size={17} aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-0.5" />
              </a>
              <p className="mt-3 text-center text-[13.5px] text-white/65">Pause or cancel anytime.</p>
            </div>
          </div>

          <div className="px-5 py-7 sm:p-9">
            <h4 className="text-[24px] font-light tracking-[-0.03em]">Everything for your next video.</h4>
            <p className="mt-2 max-w-sm text-[15.5px] font-light leading-[1.55] text-white/65">
              From your custom avatar to the final edit, our team takes care of the production.
            </p>
            <ul className="mt-7 space-y-3.5 border-b border-white/15 pb-7">
              {features.slice(0, 2).map((feature) => (
                <li key={feature} className="flex items-center gap-3 text-[16px] font-medium">
                  <Check size={18} strokeWidth={2} className="shrink-0 text-ar-coral" aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[13.5px] font-medium text-white/55">Also included in your membership</p>
            <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {features.slice(2).map((feature) => (
                <li key={feature} className="flex items-start gap-2.5 text-[15px] font-light leading-[1.45] text-white/80">
                  <Check size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-ar-coral" aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
