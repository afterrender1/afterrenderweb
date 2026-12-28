// /applynow ("Apply for Ultimate Editing") content. The plans below are display-only for now:
// they are not the checkout plans (app/lib/planDetails.js) and nothing here is charged.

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
  { src: "/media/videos/showreel-1280.mp4", title: "Best edits" },
  { src: "/media/videos/jonathan-podcast.mp4", poster: "/media/videos/jonathan-podcast.jpg", title: "Podcast edit" },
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
  { title: ["In-House Editor", "Too Expensive?"], text: "A full-time hire costs thousands a month. Our plans start at $399, no contract." },
  { title: ["Edits That", "Look Generic?"], text: "We learn your brand style once and match it on every video: captions, colors, pacing." },
];

export const STEPS = [
  { title: "Send One Clip", text: "Sign up, share a link to your raw clip and tell us what the edit should do. No meeting needed." },
  { title: "Review Your Edit", text: "It’s ready in 24 hours. Approve it, ask for a change, or take your $15 back." },
  { title: "Post, Then Send The Next", text: "Pick a plan and your board opens. Request videos, approve edits and download them ready to post." },
];

// Same steps as the client dashboard's test edit tracker (components/dashboard/TestEdit.jsx)
export const DASHBOARD_STEPS = ["Sign up", "Test edit $15", "Review", "Choose plan"];

// Display-only plans. `modes`: what the 1 video / 5 videos / Monthly switch shows.
// The 1-video and 5-video prices are placeholders until the real packs are set up.
export const PLANS = [
  {
    id: "standard",
    name: "Standard",
    text: "Clean, fast edits of your own footage: Reels, TikToks and Shorts.",
    modes: {
      single: { label: "1 video", price: "$39", unit: "/video", note: "Pay once, no subscription", cta: "Buy 1 video" },
      pack: { label: "5 videos", price: "$179", unit: "/5 videos", note: "Pay once, use them any time", cta: "Buy 5 videos" },
      monthly: { label: "Monthly", price: "$399", unit: "/month", note: "Cancel anytime, save 15% quarterly", cta: "Start monthly" },
    },
    features: [
      "About 20 to 30 videos a month",
      "30 to 60 second videos",
      "Cuts, animated captions, music, SFX",
      "Your footage only (no B-roll)",
      "48-hour delivery on shorts, 72 hours on long-form",
      "Raw footage up to 30 GB per project",
      "Brand style guide",
      "Unlimited revisions",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    popular: true,
    text: "High-retention edits: motion graphics, B-roll, zooms and storytelling.",
    modes: {
      single: { label: "1 video", price: "$89", unit: "/video", note: "Pay once, no subscription", cta: "Buy 1 video" },
      pack: { label: "5 videos", price: "$399", unit: "/5 videos", note: "Pay once, use them any time", cta: "Buy 5 videos" },
      monthly: { label: "Monthly", price: "$1,199", unit: "/month", note: "Cancel anytime, save 15% quarterly", cta: "Start monthly" },
    },
    features: [
      "1 to 2 finished videos every day",
      "30 to 120 second videos",
      "Motion graphics, effects, advanced captions",
      "B-roll included",
      "24-hour delivery, 48 hours for talking-head",
      "Raw footage up to 65 GB per project",
      "Brand style guide",
      "Unlimited revisions",
    ],
  },
  {
    id: "dedicated",
    name: "Dedicated Editor",
    call: true,
    text: "One full-time editor who works only on your brand, plus a project manager.",
    modes: {
      monthly: { label: "Monthly", price: "$1,999", unit: "/month", note: "Billed monthly, 3-month minimum", cta: "Book a call" },
    },
    features: [
      "1 full-time editor, only for you",
      "About 30 to 50 short or 10 to 15 long-form videos",
      "Short-form, long-form YouTube and ads",
      "Project manager and backup editor",
      "Daily updates in your Slack or WhatsApp",
      "Unlimited revisions",
    ],
  },
];

export const PRICE_STRIP = [
  { price: "$15", label: "First video" },
  { price: PLANS[0].modes.monthly.price, unit: "/mo", label: "Standard" },
  { price: PLANS[1].modes.monthly.price, unit: "/mo", label: "Premium" },
];

export const COMPARE_COLUMNS = ["AfterRender", "Freelancer", "In-house editor", "Typical agency"];
export const COMPARE_ROWS = [
  { label: "Monthly cost", values: ["From $39/video or $399/mo", "Paid per video", "Thousands a month", "Thousands a month"] },
  { label: "Turnaround", values: ["24 to 72 hours", "Varies", "Fast", "1 to 2 weeks"] },
  { label: "Unlimited revisions", values: ["Yes", "Rarely", "Yes", "Limited"] },
  { label: "Backup if someone’s away", values: ["Yes, team", "No", "No", "Yes"] },
  { label: "Contract", values: ["None", "None", "Employment", "Usually"] },
];

export const START_POINTS = ["Edited and back in 24 hours", "The $15 comes off your first month", "Full refund within 3 days if you’re not happy"];

export const CONTACT_EMAIL = "arham@afterrender.com";
