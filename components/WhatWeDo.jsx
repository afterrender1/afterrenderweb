import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, Heading } from "@/components/home/ui";

const capabilities = [
  {
    number: "01",
    tag: "Video Production",
    title: "High-Retention Video Editing",
    description:
      "We turn raw footage into high-retention cinematic assets. From viral YouTube Shorts and Instagram Reels to high-production long-form videos, our edits use psychological hooks, seamless pacing, and custom sound design to maximize watch time.",
    deliverables: [
      "YouTube Long-Form Edits",
      "Shorts, TikToks & Reels",
      "SaaS Product Walkthroughs",
      "Podcasts & Interview Edits",
    ],
  },
  {
    number: "02",
    tag: "Graphic Design",
    title: "High-CTR Visuals & Brand Design",
    description:
      "Design that captures attention and drives conversions. We craft scroll-stopping static and animated ad creatives, high-CTR YouTube thumbnails, engaging multi-slide social carousels, and full brand asset kits.",
    deliverables: [
      "High-CTR YouTube Thumbnails",
      "Paid Ad Creatives (Static & Motion)",
      "Social Media Carousels",
      "Slide Decks & Brand Collateral",
    ],
  },
  {
    number: "03",
    tag: "Next-Gen Workflows",
    title: "AI-Powered Creative Speed",
    description:
      "By fusing seasoned creative directors with generative AI tools and smart rendering pipelines, we deliver top-tier studio quality in 24 to 48 hours without compromising on craftsmanship or brand tone.",
    deliverables: [
      "24–48 Hour Standard Turnaround",
      "AI B-Roll & Visual Enhancements",
      "Dynamic Subtitling & Motion VFX",
      "Rapid Multi-Variant Testing",
    ],
  },
  {
    number: "04",
    tag: "Unlimited Model",
    title: "All-in-One Creative Partner",
    description:
      "No more juggling unreliable freelancers or paying bloated agency retainers. AfterRender provides a dedicated creative team on a flexible monthly subscription with unlimited requests, revisions, and zero contracts.",
    deliverables: [
      "Dedicated Project Manager & Editors",
      "Unlimited Requests & Revisions",
      "Pause, Scale, or Cancel Anytime",
      "Seamless Slack / Trello Workflow",
    ],
  },
];

const scopeChips = [
  "YouTube Edits",
  "Viral Reels & Shorts",
  "High-CTR Thumbnails",
  "Paid Ad Creatives",
  "SaaS Product Demos",
  "Motion Graphics",
  "Brand Identity Kits",
  "Pitch Decks",
  "Podcast Audio/Video",
  "Social Carousels",
  "Realtors",
  "Real Estate Videos",
  "Service Base Business Videos"
];

// /about-us "What we do": four services as ruled rows on the 2026 design
export default function WhatWeDo() {
  return (
    <section aria-labelledby="whatwedo-title" className="pt-28 lg:pt-[150px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[760px]">
            <Heading id="whatwedo-title" light="Transforming Ideas Into A Scalable" bold="Growth Engine." />
            <p className="mt-6 max-w-[620px] text-[17px] font-light leading-[1.6] text-white/70">
              From viral short-form clips to full-scale YouTube channel management and high-converting advertising
              assets, here is how AfterRender powers creators, modern founders and ambitious brands.
            </p>
          </div>
          <Link
            href="/our-work"
            className="group inline-flex shrink-0 items-center gap-2 self-start text-[16px] font-medium text-white/90 underline decoration-white/30 underline-offset-[6px] transition-colors hover:decoration-white lg:mb-3 lg:self-auto"
          >
            Explore our portfolio
            <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-12 border-t border-white/25 lg:mt-[56px]">
          {capabilities.map((cap) => (
            <article key={cap.number} className="ar-reveal grid gap-x-10 gap-y-4 border-b border-white/15 py-9 lg:grid-cols-12 lg:py-11">
              <div className="flex items-baseline gap-3 lg:col-span-3 lg:flex-col lg:gap-1.5">
                <span className="text-[15px] font-medium text-ar-coral">{cap.number}</span>
                <span className="text-[13px] font-medium uppercase tracking-[0.12em] text-white/55">{cap.tag}</span>
              </div>
              <div className="lg:col-span-5">
                <h3 className="text-[24px] font-light leading-[1.2] tracking-[-0.03em] sm:text-[28px]">{cap.title}</h3>
                <p className="mt-3 text-[16px] font-light leading-[1.6] text-white/70">{cap.description}</p>
              </div>
              <ul className="grid gap-x-6 gap-y-2 text-[15.5px] text-white/85 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1 lg:pt-1">
                {cap.deliverables.map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span aria-hidden="true" className="text-ar-coral">–</span>
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className="ar-reveal mt-12">
          <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-white/55">Everything your brand needs under one roof</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {scopeChips.map((chip) => (
              <li key={chip} className="inline-flex h-[34px] items-center rounded-lg bg-ar-chip px-3.5 text-[14px] text-white/90">
                {chip}
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
