import Faq from "@/components/home/Faq";
import { BookCallAside } from "@/components/home/ui";
import {
  REAL_ESTATE_FAQS,
  REAL_ESTATE_INDUSTRIES,
  REAL_ESTATE_INDUSTRIES_INTRO,
  REAL_ESTATE_INDUSTRIES_OUTRO,
} from "@/app/lib/faqData";

// Shared with the lead form (it imports `industries` from here)
export const industries = REAL_ESTATE_INDUSTRIES;

// "What kinds of businesses do you work with?": same sentences as the shared data, with the industry chips
const IndustriesAnswer = () => (
  <>
    <p>{REAL_ESTATE_INDUSTRIES_INTRO}</p>
    <ul className="my-4 flex flex-wrap gap-2">
      {REAL_ESTATE_INDUSTRIES.map((industry) => (
        <li key={industry} className="inline-flex h-[32px] items-center rounded-lg bg-ar-chip px-3 text-[14px] text-white/90">
          {industry}
        </li>
      ))}
    </ul>
    <p>{REAL_ESTATE_INDUSTRIES_OUTRO}</p>
  </>
);

// /real-estate FAQ on the 2026 design: same questions as the page's FAQPage structured data
const RealEstateFAQ = () => {
  const items = REAL_ESTATE_FAQS.map((faq) => (faq.industries ? { ...faq, answer: <IndustriesAnswer /> } : faq));
  return <Faq items={items} id="re-faq" aside={<BookCallAside />} />;
};

export default RealEstateFAQ;
