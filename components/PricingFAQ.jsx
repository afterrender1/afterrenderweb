"use client";

import React, { useState } from "react";
import Link from "next/link";
import ScrollToBooking from "./ScrollToBooking";
import { Plus_Jakarta_Sans, Playfair_Display } from "@/app/lib/fonts";
import { ChevronDown, ArrowRight } from "lucide-react";
import { GENERAL_FAQS } from "@/app/lib/faqData";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  style: ["italic", "normal"],
  weight: ["400", "600", "700"],
});

const FAQItem = ({ question, answer, isOpen, onClick }) => {
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs hover:border-gray-300 transition-all duration-200 cursor-pointer overflow-hidden"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between p-5 sm:p-6 text-left cursor-pointer gap-4"
      >
        <span className="text-gray-900 font-semibold text-sm sm:text-[15px] leading-snug">
          {question}
        </span>
        <div className="shrink-0">
          <ChevronDown
            className={`w-4 h-4 text-gray-500 transition-transform duration-300 ${
              isOpen ? "rotate-180 text-gray-900" : ""
            }`}
          />
        </div>
      </button>

      {/* The answer is always in the HTML (crawlers and FAQ structured data need it); closed it
          collapses to zero height with a grid-rows transition instead of being removed */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-[250ms] ease-in-out motion-reduce:transition-none ${
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className="px-5 sm:px-6 pb-5 text-gray-600 text-xs sm:text-[13.5px] leading-relaxed border-t border-gray-100/80 pt-3">
            {answer}
          </div>
        </div>
      </div>
    </div>
  );
};

// Optional props let other pages reuse the same FAQ UI; /pricing passes none and is unchanged
const PricingFAQ = ({ faqs = GENERAL_FAQS, heading, bookingTargetId }) => {
  const [openIndex, setOpenIndex] = useState(null);
  const [showAll, setShowAll] = useState(false);


  const handleToggle = (index) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  // All questions are rendered (so they're all in the HTML); past the first 5 they stay hidden until "Show more"
  const VISIBLE_COUNT = 5;

  return (
    <section
      className={`${jakarta.className} relative bg-[#FAFAFA] text-black py-16 sm:py-24 px-4 sm:px-6 lg:px-8 overflow-hidden`}
    >
      <div className="max-w-6xl mx-auto">
        {/* Top Tag & Divider Line */}
        <div className="flex items-center gap-3 mb-10">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold tracking-widest uppercase text-gray-400">
            <span className="w-2 h-2 rounded-full bg-[#CEFF00] inline-block" />
            <span>FAQ</span>
          </div>
          <div className="flex-1 h-[1px] bg-gray-200" />
        </div>

        {/* 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          {/* Left Column: Heading & CTA */}
          <div className="lg:col-span-5 flex flex-col justify-between h-full lg:sticky lg:top-32">
            <div>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-gray-950 tracking-tight leading-[1.15] mb-4">
                {heading ? (
                  heading
                ) : (
                  <>
                <span>Answers to the </span>
                <span className="block">frequently asked </span>
                <span
                  className={`${playfair.className} italic font-normal text-gray-900`}
                >
                  questions.
                </span>
                  </>
                )}
              </h2>
            </div>

            {/* Still have questions CTA Box */}
            <div className="mt-8 sm:mt-14 pt-6 border-t border-gray-200/60 lg:border-t-0">
              <h4 className="text-base font-bold text-gray-950 mb-1.5">
                Still have questions?
              </h4>
              <p className="text-xs sm:text-[13px] text-gray-500 leading-relaxed max-w-xs mb-4">
                Didn’t find what you were looking for? Our team is just a message
                away.
              </p>
              {/* On a page with its own booking widget (e.g. /applynow), scroll to it instead of leaving */}
              {bookingTargetId ? (
                <ScrollToBooking targetId={bookingTargetId} className="inline-flex items-center gap-2 bg-white hover:bg-gray-50 text-gray-900 border border-gray-300/90 rounded-full px-5 py-2 text-xs font-semibold shadow-2xs hover:shadow-xs transition-all duration-200 group">
                <span>Book a Call</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </ScrollToBooking>
              ) : (
              <Link
                href="https://calendly.com/afterrenderagency/new-meeting"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white hover:bg-gray-50 text-gray-900 border border-gray-300/90 rounded-full px-5 py-2 text-xs font-semibold shadow-2xs hover:shadow-xs transition-all duration-200 group"
              >
                <span>Book a Call</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              )}
            </div>
          </div>

          {/* Right Column: Accordion Questions */}
          <div className="lg:col-span-7 flex flex-col">
            {/* gap (not space-y) so the hidden questions don't leave a margin behind */}
            <div className="flex flex-col gap-3.5">
              {faqs.map((faq, index) => (
                <div key={index} hidden={!showAll && index >= VISIBLE_COUNT}>
                  <FAQItem
                    question={faq.question}
                    answer={faq.answer}
                    isOpen={openIndex === index}
                    onClick={() => handleToggle(index)}
                  />
                </div>
              ))}
            </div>

            {/* Show more button */}
            {faqs.length > VISIBLE_COUNT && (
              <div className="flex justify-end mt-4">
                <button
                  type="button"
                  onClick={() => setShowAll(!showAll)}
                  className="text-xs font-semibold text-gray-600 hover:text-black transition-colors cursor-pointer"
                >
                  {showAll ? "Show less" : "Show more"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default PricingFAQ;
