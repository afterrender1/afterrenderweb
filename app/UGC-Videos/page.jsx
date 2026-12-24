import React from "react";
import SiteShell from "@/components/home/SiteShell";
import { CtaBand } from "@/components/home/proof";
import UgcHero from "@/components/UgcHero";
import UgcVideoCarousel from "@/components/UgcVideoCarousel";
import UgcHowItWorks from "@/components/UgcHowItWorks";
import UgcPricing from "@/components/UgcPricing";
import UgcFAQ from "@/components/UgcFAQ";
import JsonLd from "@/components/JsonLd";
import { UGC_FAQS } from "@/app/lib/faqData";
import { pageMetadata, jsonLdGraph, webPageJsonLd, serviceJsonLd, breadcrumbJsonLd, faqJsonLd } from "@/app/lib/seo";

const PATH = "/UGC-Videos";
const TITLE = "UGC Videos for TikTok & Meta Ads";
const DESCRIPTION =
  "Scroll-stopping UGC video ads for TikTok, Instagram Reels, YouTube Shorts and Facebook. Send your product, we write the hooks and scripts and deliver ready-to-run ads. Packages from $49.";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  keywords: [
    "UGC videos",
    "UGC video ads",
    "UGC ads for TikTok",
    "UGC ads for Meta",
    "TikTok UGC videos",
    "Facebook UGC ads",
    "Instagram Reels ads",
    "user generated content ads",
    "UGC creator videos",
    "AI UGC videos",
  ],
});

export default function UgcVideosPage() {
  return (
    <SiteShell
      before={
        <JsonLd
          data={jsonLdGraph(
            webPageJsonLd({ path: PATH, name: TITLE, description: DESCRIPTION }),
            serviceJsonLd({
              name: "UGC Video Ads",
              serviceType: "UGC video production",
              description: DESCRIPTION,
              path: PATH,
            }),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "UGC Videos", path: PATH },
            ]),
            faqJsonLd(UGC_FAQS, PATH)
          )}
        />
      }
    >
      <UgcHero />
      <UgcVideoCarousel />
      <UgcHowItWorks />
      <UgcPricing />
      <UgcFAQ />
      <CtaBand light="Ready For Ads" bold="That Feel Native?" />
    </SiteShell>
  );
}
