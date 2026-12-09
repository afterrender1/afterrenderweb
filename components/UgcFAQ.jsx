"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Plus_Jakarta_Sans, Playfair_Display } from "@/app/lib/fonts";
import { UGC_FAQS } from "@/app/lib/faqData";
import { CALENDLY_URL } from "@/app/lib/seo";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  style: ["italic", "normal"],
  weight: ["400", "600", "700"],
});

const FAQItem = ({ id, question, answer, isOpen, onToggle }) => (
  <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs hover:border-[#48A2FF]/40 transition-colors duration-200 overflow-hidden">
    <h3>
      <button
        type="button"
        id={`${id}-q`}
        aria-expanded={isOpen}
        aria-controls={`${id}-a`}
        onClick={onToggle}
        className="w-full flex items-center justify-between p-5 sm:p-6 text-left cursor-pointer gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#48A2FF]/40 rounded-2xl"
      >
        <span className="text-gray-900 font-semibold text-sm sm:text-[15px] leading-snug">{question}</span>
        <ChevronDown
          aria-hidden="true"
          className={`w-4 h-4 shrink-0 text-gray-500 transition-transform duration-300 ${isOpen ? "rotate-180 text-[#48A2FF]" : ""}`}
        />
      </button>
    </h3>

    {/* The answer stays in the HTML (crawlers and the FAQ structured data need it); closed it collapses to zero height */}
    <div
      id={`${id}-a`}
      role="region"
      aria-labelledby={`${id}-q`}
      inert={!isOpen}
      className={`grid transition-[grid-template-rows,opacity] duration-[250ms] ease-in-out motion-reduce:transition-none ${
        isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
      }`}
    >
      <div className="overflow-hidden">
        <p className="px-5 sm:px-6 pb-5 pt-3 text-gray-600 text-xs sm:text-[13.5px] leading-relaxed border-t border-gray-100/80">{answer}</p>
      </div>
    </div>
  </div>
);

export default function UgcFAQ() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section className={`${jakarta.className} relative bg-[#FAFAFA] text-black py-16 sm:py-24 px-4 sm:px-6 lg:px-8 overflow-hidden`}>
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-10">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold tracking-widest uppercase text-gray-400">
            <span className="w-2 h-2 rounded-full bg-[#CEFF00] inline-block" aria-hidden="true" />
            <span>FAQ</span>
          </div>
          <div className="flex-1 h-[1px] bg-gray-200" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          <div className="lg:col-span-5 flex flex-col justify-between h-full lg:sticky lg:top-32">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-gray-950 tracking-tight leading-[1.15] mb-4">
              <span>UGC video </span>
              <span className={`${playfair.className} italic font-normal text-gray-900`}>questions.</span>
            </h2>

            <div className="mt-8 sm:mt-14 pt-6 border-t border-gray-200/60 lg:border-t-0">
              <p className="text-base font-bold text-gray-950 mb-1.5">Still have questions?</p>
              <p className="text-xs sm:text-[13px] text-gray-500 leading-relaxed max-w-xs mb-4">
                Didn&apos;t find what you were looking for? Book a quick call and we&apos;ll walk you through it.
              </p>
              <Link
                href={CALENDLY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white hover:bg-gray-50 text-gray-900 border border-gray-300/90 rounded-full px-5 py-2 text-xs font-semibold shadow-2xs hover:shadow-xs transition-all duration-200 group"
              >
                <span>Book a Call</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3.5">
            {UGC_FAQS.map((faq, index) => (
              <FAQItem
                key={faq.question}
                id={`ugc-faq-${index}`}
                question={faq.question}
                answer={faq.answer}
                isOpen={openIndex === index}
                onToggle={() => setOpenIndex(openIndex === index ? null : index)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
