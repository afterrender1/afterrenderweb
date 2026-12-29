"use client";

import { useId, useState } from "react";
import { GENERAL_FAQS } from "@/app/lib/faqData";
import { Container, Heading } from "./ui";

const SECTION =
  "bg-[linear-gradient(180deg,rgba(11,7,16,0)_0%,#2a1525_26%,#45233d_54%,#2a1525_80%,rgba(11,7,16,0)_100%)] py-24 lg:pb-[150px] lg:pt-[180px]";

// Same questions and wording as the FAQPage structured data on the page (app/page.js, app/pricing/page.jsx).
// `aside`: optional content under the heading (e.g. a "Book a call" prompt).
// Other pages pass their own `items` (keep them in step with that page's FAQPage data) and heading id.
// An item's `answer` may be a node (e.g. a list) instead of plain text.
// `className`: replaces the section background and spacing (e.g. a page that paints its own backdrop)
export default function Faq({ aside = null, items = GENERAL_FAQS, id = "home-faq", light = "Questions,", bold = "Answered", className = SECTION }) {
  const [open, setOpen] = useState(0);
  const uid = useId();

  return (
    <section
      aria-labelledby={id}
      className={className}
    >
      <Container className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-8 xl:grid-cols-[560px_minmax(0,1fr)] xl:gap-0">
        <div className="ar-reveal">
          <Heading id={id} light={light} bold={bold} breakBold className="lg:!text-[70px]" />
          {aside}
        </div>
        <ul className="ar-reveal border-t border-white/25">
          {items.map(({ question, answer }, i) => {
            const isOpen = open === i;
            const panel = `${uid}-a${i}`;
            return (
              <li key={question} className="border-b border-white/25">
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panel}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-6 py-[26px] text-left text-[19px] font-light tracking-[-0.02em] sm:text-[22px]"
                  >
                    {question}
                    <span
                      aria-hidden="true"
                      className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 transition-[background-color,transform] duration-300 ease-[var(--ease-ar)] group-hover:bg-white/10 ${
                        isOpen ? "rotate-45" : ""
                      }`}
                    >
                      <span className="absolute h-px w-3.5 bg-white" />
                      <span className="absolute h-3.5 w-px bg-white" />
                    </span>
                  </button>
                </h3>
                <div
                  id={panel}
                  role="region"
                  inert={!isOpen}
                  className={`grid transition-[grid-template-rows,opacity] duration-[280ms] ease-[var(--ease-ar)] motion-reduce:transition-none ${
                    isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    {typeof answer === "string" ? (
                      <p className="max-w-[620px] pb-7 text-[16.5px] font-light leading-[1.6] text-white/70">{answer}</p>
                    ) : (
                      <div className="max-w-[620px] pb-7 text-[16.5px] font-light leading-[1.6] text-white/70">{answer}</div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
