import FloatWhatsappButton from "@/components/FloatWhatsappButton";
import JsonLd from "@/components/JsonLd";
import Faq from "@/components/home/Faq";
import SiteShell from "@/components/home/SiteShell";
import { FunnelFooter } from "@/components/applynow/funnel";
import {
  ApplyHero,
  Compare,
  FinalCta,
  FootageCta,
  Guarantee,
  LongForm,
  MadeFor,
  Offer,
  Pains,
  Plans,
  Shorts,
  Start,
  Steps,
} from "@/components/applynow/sections";
import { APPLY_FAQS } from "@/app/lib/faqData";
import { pageMetadata, faqJsonLd, jsonLdGraph } from "@/app/lib/seo";

export const metadata = pageMetadata({
  title: "Apply for Ultimate Editing",
  description:
    "Get your first video edited for $15. Send one raw clip and it comes back in 24 hours with motion graphics, captions and sound design. Plans from $399/month, no contracts.",
  path: "/apply-now-for-ultimate-editting",
  keywords: ["apply for video editing", "$15 video edit", "video editing subscription", "hire video editing agency", "book a call with a video editor"],
});

export default function ApplyNowPage() {
  return (
    <SiteShell before={<JsonLd data={jsonLdGraph(faqJsonLd(APPLY_FAQS, "/apply-now-for-ultimate-editting"))} />} footer={<FunnelFooter />}>
      <ApplyHero />
      <MadeFor />
      <Offer />
      <Shorts />
      <LongForm />
      <FootageCta />
      <Pains />
      <Steps />
      <Plans />
      <Guarantee />
      <Compare />
      <Start />
      <Faq
        items={APPLY_FAQS}
        id="faq"
        className="scroll-mt-6 bg-[linear-gradient(180deg,#9a5a76_0%,#5e3352_22%,#2c1627_62%,rgba(11,7,16,0)_100%)] pb-6 pt-20 lg:pt-[110px]"
      />
      <FinalCta />
      <FloatWhatsappButton />
    </SiteShell>
  );
}
