import Faq from "@/components/home/Faq";
import { ArrowRight } from "lucide-react";
import { WEBSITE_FAQS } from "@/app/lib/faqData";
import { BookCallAside, CALENDLY_URL, Container, Heading, btnGhost, btnPrimary } from "@/components/home/ui";

const WHATSAPP_URL = `https://wa.me/923235100033?text=${encodeURIComponent("Hi! I'd like a plan and quote for my website.")}`;

const processSteps = [
  { title: "Discovery Call", description: "We learn about your business, goals, audience and competitors." },
  { title: "Design", description: "We craft a custom design and refine it with you until it feels right." },
  { title: "Development", description: "We build it fast, responsive and SEO-ready on a modern stack." },
  { title: "Launch & Support", description: "We go live, hand over everything and stay on for support." },
];

// /website sections on the 2026 design. `portfolio` and `testimonials` are rendered, in that order,
// between the process and FAQ sections.
const WebsiteSections = ({ portfolio = null, testimonials = null }) => {
  return (
    <>
      {/* Process */}
      <section aria-labelledby="web-process-title" className="pt-28 lg:pt-[150px]">
        <Container>
          <div className="ar-reveal">
            <Heading id="web-process-title" light="From Idea To" bold="Launch Day." />
            <p className="mt-5 text-[17px] font-light text-white/70">A simple, transparent process so you always know what&apos;s happening next.</p>
          </div>
          <ol className="ar-reveal mt-12 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:mt-[56px] lg:grid-cols-4">
            {processSteps.map(({ title, description }, i) => (
              <li key={title} className="flex gap-4 border-t border-white/25 pt-8">
                <span className="text-[24px] font-extralight leading-[1.2] text-ar-coral-deep">{i + 1}</span>
                <div>
                  <h3 className="text-[24px] font-light leading-[1.2] tracking-[-0.03em]">{title}</h3>
                  <p className="mt-3 max-w-[300px] text-[16.5px] font-light leading-[1.55] text-white/70">{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {portfolio}
      {testimonials}

      <Faq items={WEBSITE_FAQS} id="web-faq" aside={<BookCallAside />} />

      {/* CTA */}
      <section aria-labelledby="web-cta-title">
        <Container>
          <div className="ar-reveal flex flex-col gap-8 rounded-[28px] border border-white/25 bg-[linear-gradient(100deg,#7b4868_0%,#4e2b43_45%,#21121b_100%)] px-7 py-10 sm:px-12 lg:flex-row lg:items-center lg:justify-between lg:rounded-[32px] lg:px-[56px] lg:py-[48px]">
            <div>
              <h2 id="web-cta-title" className="ar-display text-[34px] sm:text-[44px] lg:text-[46px]">
                Ready For A Website <strong>That Works?</strong>
              </h2>
              <p className="mt-3 max-w-[560px] text-[16.5px] font-light leading-[1.55] text-white/80">
                Book a free 15-minute call and get a plan and quote for your website.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row">
              <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
                Book a free call
                <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-0.5" />
              </a>
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={btnGhost}>
                WhatsApp us
              </a>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
};

export default WebsiteSections;
