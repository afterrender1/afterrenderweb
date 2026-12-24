import Faq from "@/components/home/Faq";
import { BookCallAside } from "@/components/home/ui";
import { UGC_FAQS } from "@/app/lib/faqData";

// /UGC-Videos FAQ: same questions as the page's FAQPage structured data
export default function UgcFAQ() {
  return <Faq items={UGC_FAQS} id="ugc-faq" light="UGC Video" bold="Questions." aside={<BookCallAside />} />;
}
