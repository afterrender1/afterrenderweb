import { ArrowRight, Building2, Check, FileText, Megaphone, ShieldCheck, Target, UserRound } from "lucide-react";
import VideoThumbnail from "./VideoThumbnail";
import { Container, Heading } from "@/components/home/ui";

const CLOUDINARY_VIDEO = "https://res.cloudinary.com/dlurrugno/video/upload";
const RECORD_VIDEO = "v1789471786/Alex_short_1_agkwns";
const DELIVER_VIDEO = "v1788183792/Matt_Short_03_jjo3qx";
const clip = (id, width, posterAt = 0) => ({
  poster: `${CLOUDINARY_VIDEO}/so_${posterAt},w_${width},c_limit,q_auto/${id}.jpg`,
});

// Shared tinted panel at the top of every step card
const Panel = ({ children }) => (
  <div
    className="relative h-[168px] sm:h-[176px] overflow-hidden rounded-[20px] border border-white/10"
    style={{
      background:
        "radial-gradient(120% 90% at 100% 0%, rgba(121,71,103,0.6) 0%, rgba(59,30,52,0.3) 45%, rgba(21,17,23,0) 75%), #120d14",
    }}
  >
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        backgroundImage: "radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1.4px)",
        backgroundSize: "14px 14px",
        maskImage: "radial-gradient(80% 80% at 50% 50%, black, transparent 85%)",
        WebkitMaskImage: "radial-gradient(80% 80% at 50% 50%, black, transparent 85%)",
      }}
    />
    <div className="relative h-full w-full">{children}</div>
  </div>
);

const pill =
  "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1f1922] px-2.5 py-1 text-[11px] font-semibold text-white/80";
const activePill = `${pill} !border-ar-coral/40 !bg-ar-coral/15 !text-white`;
const frame = "relative overflow-hidden border border-white/20 bg-ar-surface shadow-[0_12px_26px_-12px_rgba(0,0,0,0.9)]";

// 1. Brief: business, offer and audience go in, a script comes back for approval
const BriefVisual = () => (
  <Panel>
    <div className="flex h-full items-center justify-center gap-3 px-4">
      <div className="flex flex-col items-start gap-2">
        <span className={pill}>
          <Building2 className="w-3 h-3 text-white/45" aria-hidden="true" />
          Business
        </span>
        <span className={pill}>
          <Megaphone className="w-3 h-3 text-white/45" aria-hidden="true" />
          Offer
        </span>
        <span className={pill}>
          <Target className="w-3 h-3 text-white/45" aria-hidden="true" />
          Audience
        </span>
      </div>
      <ArrowRight className="w-3.5 h-3.5 shrink-0 text-white/45" aria-hidden="true" />
      <div className="w-[104px] rounded-xl border border-white/15 bg-[#1f1922] p-2.5">
        <p className="flex items-center gap-1 text-[10px] font-bold text-white/90">
          <FileText className="w-3 h-3 text-ar-coral" aria-hidden="true" />
          Script
        </p>
        <div className="mt-2 space-y-1.5" aria-hidden="true">
          <span className="block h-1.5 w-full rounded-full bg-white/15" />
          <span className="block h-1.5 w-4/5 rounded-full bg-white/15" />
          <span className="block h-1.5 w-3/5 rounded-full bg-white/15" />
        </div>
        <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-ar-coral/15 px-1.5 py-0.5 text-[9.5px] font-bold text-white">
          <Check className="w-2.5 h-2.5 text-ar-coral" strokeWidth={3} aria-hidden="true" />
          Approved
        </span>
      </div>
    </div>
  </Panel>
);

// 2. Record: a real creator on camera
const RecordVisual = () => (
  <Panel>
    <div className="flex h-full items-center justify-center gap-4 px-4">
      <div className={`${frame} w-[78px] aspect-[9/16] rounded-[14px]`}>
        <VideoThumbnail {...clip(RECORD_VIDEO, 160)} label="A real UGC creator filming" className="absolute inset-0 h-full w-full object-cover" />
        <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-1.5 py-0.5 text-[8.5px] font-bold text-white">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 motion-safe:animate-pulse" aria-hidden="true" />
          REC
        </span>
      </div>
      <div className="flex flex-col items-start gap-2">
        <span className={activePill}>
          <UserRound className="w-3 h-3 text-ar-coral" aria-hidden="true" />
          Real creator
        </span>
        <span className={pill}>
          <ShieldCheck className="w-3 h-3 text-white/45" aria-hidden="true" />
          No AI avatars
        </span>
        <span className={pill}>
          <Check className="w-3 h-3 text-white/45" strokeWidth={3} aria-hidden="true" />
          You review it
        </span>
      </div>
    </div>
  </Panel>
);

// 3. Edit & Deliver: the same ad in 9:16 and 4:5, ready for Meta
const DeliverVisual = () => {
  const video = clip(DELIVER_VIDEO, 200, 2);
  return (
    <Panel>
      <div className="flex h-full items-end justify-center gap-3 px-4 pb-4">
        <figure className="flex flex-col items-center gap-1.5">
          <div className={`${frame} w-[64px] aspect-[9/16] rounded-xl`}>
            <VideoThumbnail {...video} label="Finished ad in 9:16" className="absolute inset-0 h-full w-full object-cover" />
          </div>
          <figcaption className="text-[10px] font-bold text-white/60">9:16</figcaption>
        </figure>
        <figure className="flex flex-col items-center gap-1.5">
          <div className={`${frame} w-[84px] aspect-[4/5] rounded-xl`}>
            <VideoThumbnail {...video} label="Finished ad in 4:5" className="absolute inset-0 h-full w-full object-cover" />
          </div>
          <figcaption className="text-[10px] font-bold text-white/60">4:5</figcaption>
        </figure>
        <span
          className="absolute top-3 right-3 inline-flex items-center rounded-full px-2.5 py-1 text-[10.5px] font-bold text-[#0b0710] bg-white"
        >
          Meta Ads ready
        </span>
      </div>
    </Panel>
  );
};

const STEPS = [
  {
    title: "Brief",
    text: "Share your business, offer and audience. We write the script for you to approve.",
    Visual: BriefVisual,
  },
  {
    title: "Record",
    text: "A real human UGC creator films your video. No AI avatars. You review it before editing.",
    Visual: RecordVisual,
  },
  {
    title: "Edit & Deliver",
    text: "We edit it for Meta Ads and send it to you in 9:16 and 4:5, ready to run.",
    Visual: DeliverVisual,
  },
];

// "How it works": the three UGC steps on the 2026 design
export default function UgcHowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="ugc-how-title" className="pt-28 lg:pt-[150px]">
      <Container>
        <div className="ar-reveal max-w-[720px]">
          <Heading id="ugc-how-title" light="UGC Ads In" bold="3 Simple Steps." />
          <p className="mt-5 text-[17px] font-light text-white/70">Real humans. Real videos. Real results.</p>
        </div>

        <ol className="mt-12 grid gap-4 md:grid-cols-3 lg:mt-[56px]">
          {STEPS.map(({ title, text, Visual }, index) => (
            <li key={title} className="ar-reveal flex flex-col rounded-[28px] border border-white/15 bg-ar-surface p-3">
              <Visual />
              <div className="px-4 pb-5 pt-6">
                <p className="text-[14px] font-medium text-ar-coral">Step {index + 1}</p>
                <h3 className="mt-1.5 text-[24px] font-light tracking-[-0.03em]">{title}</h3>
                <p className="mt-2.5 text-[15.5px] font-light leading-[1.55] text-white/70">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
