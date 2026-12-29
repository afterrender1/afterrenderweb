// Apply for Ultimate Editing page content. Its plans (Standard, Premium, Dedicated Editor) come from
// app/lib/adsPlans.js, the same catalog checkout charges from; /pricing sells different plans.
import { ADS_TIERS, QUARTERLY_DISCOUNT, adsPackId, adsPlanId } from "@/app/lib/adsPlans";
import { checkoutHref, formatUsd } from "@/app/lib/checkout";

// Background art. Leave null to show the plum glow; drop the files in public/images/applynow/
// and set the paths (e.g. "/images/applynow/hero.webp") once they are ready.
export const HERO_IMAGE = null;
export const FINAL_CTA_IMAGE = null;

export const FORMATS = ["Reels", "Shorts", "TikToks", "YouTube", "Ads"];
export const NICHES = ["Coaching", "Real estate", "Fitness", "Local business", "YouTube"];

export const STATS = [
  { value: "$15", label: "starting price for one video" },
  { value: "3 days", label: "money-back guarantee" },
  { value: "24–72 hrs", label: "from footage to finished edit" },
  { value: "Unlimited", label: "revisions on every plan" },
];

// "Made for creators" player: local files only (no Cloudinary)
export const PLAYER_CLIPS = [
  // length: seconds, shown before anything downloads (the player loads nothing until play)
  { src: "/media/videos/showreel-1280.mp4", poster: "/media/videos/showreel-1280.webp", title: "Best edits", length: 27.3 },
  { src: "/media/videos/jonathan-podcast.mp4", poster: "/media/videos/jonathan-podcast.jpg", title: "Podcast edit", length: 191.6 },
];

export const OFFER_POINTS = [
  "One Premium edit of a clip up to 60 seconds",
  "Motion graphics, captions and sound design",
  "Back in 24 hours, with one revision included",
  "Not happy? Full refund, and you keep the video",
];

export const SHORTS = [
  { title: "Coaching", format: "Instagram Reel", src: "/media/auth/reel-6.mp4", poster: "/media/auth/reel-6.jpg" },
  { title: "Real estate", format: "TikTok", src: "/media/auth/reel-4.mp4", poster: "/media/auth/reel-4.jpg" },
  { title: "Fitness", format: "YouTube Short", src: "/media/auth/reel-1.mp4", poster: "/media/auth/reel-1.jpg" },
  { title: "Local business", format: "Ad", src: "/media/auth/reel-2.mp4", poster: "/media/auth/reel-2.jpg" },
];

export const BEFORE_AFTER = { src: "/media/videos/jonathan-podcast.mp4", poster: "/media/videos/jonathan-podcast.jpg" };

export const PAINS = [
  { title: ["Editing At", "2am Yourself?"], text: "Hand it off. You record, we do the rest, and you get your evenings back." },
  { title: ["Freelancer", "Went Quiet?"], text: "A dedicated editor plus a backup team. Deadlines don’t depend on one person." },
  { title: ["In-House Editor", "Too Expensive?"], text: `A full-time hire costs thousands a month. Our plans start at ${formatUsd(ADS_TIERS[0].monthly)}, no contract.` },
  { title: ["Edits That", "Look Generic?"], text: "We learn your brand style once and match it on every video: captions, colors, pacing." },
];

export const STEPS = [
  { title: "Send One Clip", text: "Sign up, share a link to your raw clip and tell us what the edit should do. No meeting needed." },
  { title: "Review Your Edit", text: "It’s ready in 24 hours. Approve it, ask for a change, or take your $15 back." },
  { title: "Post, Then Send The Next", text: "Pick a plan and your board opens. Request videos, approve edits and download them ready to post." },
];

// Same steps as the client dashboard's test edit tracker (components/dashboard/TestEdit.jsx)
export const DASHBOARD_STEPS = ["Sign up", "Test edit $15", "Review", "Choose plan"];

// The page's plans, built from the one ads-page catalog (app/lib/adsPlans.js) that checkout charges from.
// `modes`: what the 1 video / 5 videos / Monthly switch shows; href goes to checkout (none for call-only plans).
const packMode = (t, videos) => ({
  label: videos === 1 ? "1 video" : `${videos} videos`,
  price: formatUsd(videos === 1 ? t.single : t.pack),
  unit: videos === 1 ? "/video" : `/${videos} videos`,
  note: videos === 1 ? "Pay once, no subscription" : "Pay once, use them any time",
  cta: videos === 1 ? "Buy 1 video" : `Buy ${videos} videos`,
  href: checkoutHref(adsPackId(t.id, videos)),
});
export const PLANS = ADS_TIERS.map((t) => ({
  id: t.id,
  name: t.name,
  popular: Boolean(t.popular),
  call: Boolean(t.call),
  text: t.text,
  features: t.features,
  modes: {
    ...(t.single ? { single: packMode(t, 1) } : {}),
    ...(t.pack ? { pack: packMode(t, 5) } : {}),
    monthly: {
      label: "Monthly",
      price: formatUsd(t.monthly),
      unit: "/month",
      note: t.minimumNote || `Cancel anytime, save ${QUARTERLY_DISCOUNT}% quarterly`,
      cta: t.call ? "Book a call" : "Start monthly",
      href: t.call ? null : checkoutHref(adsPlanId(t.id), "monthly"),
    },
  },
}));

export const PRICE_STRIP = [
  { price: "$15", label: "First video" },
  { price: PLANS[0].modes.monthly.price, unit: "/mo", label: "Standard" },
  { price: PLANS[1].modes.monthly.price, unit: "/mo", label: "Premium" },
];

export const COMPARE_COLUMNS = ["AfterRender", "Freelancer", "In-house editor", "Typical agency"];
export const COMPARE_ROWS = [
  { label: "Monthly cost", values: [`From ${formatUsd(ADS_TIERS[0].single)}/video or ${formatUsd(ADS_TIERS[0].monthly)}/mo`, "Paid per video", "Thousands a month", "Thousands a month"] },
  { label: "Turnaround", values: ["24 to 72 hours", "Varies", "Fast", "1 to 2 weeks"] },
  { label: "Unlimited revisions", values: ["Yes", "Rarely", "Yes", "Limited"] },
  { label: "Backup if someone’s away", values: ["Yes, team", "No", "No", "Yes"] },
  { label: "Contract", values: ["None", "None", "Employment", "Usually"] },
];

export const START_POINTS = ["Edited and back in 24 hours", "The $15 comes off your first month", "Full refund within 3 days if you’re not happy"];

export const CONTACT_EMAIL = "arham@afterrender.com";
