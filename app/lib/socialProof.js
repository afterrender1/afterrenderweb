// Social proof shown on several pages (benefits, client success stories). Pure data, no React.

export const TRUSTPILOT_URL = "https://www.trustpilot.com/review/afterrender.com";

export const BENEFITS = [
  {
    title: "7,000+ Videos Delivered",
    description:
      "We’ve created high-performing content for clients across industries consistently, creatively, and at scale.",
    highlight: false,
  },
  {
    title: "Lightning-Fast Turnaround",
    description:
      "Most requests are delivered within 1–2 business days perfect for brands that move fast.",
    highlight: false,
  },
  {
    title: "Unlimited Revisions",
    description:
      "We tweak until it’s perfect. No limits. No extra charges.",
    highlight: false,
  },
  {
    title: "Professional Editing Team",
    description:
      "Leverage the speed of AI with the touch of experienced editors and designers.",
    highlight: false,
  },
  {
    title: "We Can Do It All!",
    description:
      "From New Year to Christmas, we get it done. Every season, every challenge - handled. All year long, we can do it!",
    highlight: true,
    img: "/images/cardbg.webp"
  },
  {
    title: "Trusted by 700+ Brands",
    description:
      "From startups to influencers to global teams they rely on AfterRender to scale their content production.",
    highlight: false,
  },
];

export const SUCCESS_STORIES = [
  {
    id: 1,
    name: "DEBORAH",
    company: "Medical Creator",
    image: "/images/clients/deborah.png",
    quotePrefix: "AfterRender really are the ",
    highlight: "ultimate content team",
    quoteSuffix:
      ". The videos came out clean, educational, and engaging — not easy to pull off.",
    metrics: [
      { value: "700+hrs", label: "Editing time saved" },
      { value: "$14k+", label: "Cost Saving" },
      { value: "120+", label: "Videos Delivered" },
    ],
  },
  {
    id: 2,
    name: "TRACTION",
    company: "Digital Entrepreneur",
    image: "/images/clients/traction.png",
    quotePrefix: "Been great working with them, ",
    highlight: "always super fast",
    quoteSuffix: " and smooth. My content finally looks and feels like my brand.",
    metrics: [
      { value: "1.9k+hrs", label: "Editing time saved" },
      { value: "$35k+", label: "Cost Saving" },
      { value: "150+", label: "Videos Delivered" },
    ],
  },
  {
    id: 3,
    name: "FINEPOINT",
    company: "SaaS Company",
    image: "/images/clients/finep.png",
    quotePrefix: "AfterRender built a full creative system for us. ",
    highlight: "The quality & communication",
    quoteSuffix: " is top tier, with better engagement and lower ad costs.",
    metrics: [
      { value: "3k+hrs", label: "Editing time saved" },
      { value: "$50k+", label: "Cost Saving" },
      { value: "200+", label: "Videos Delivered" },
    ],
  },
  {
    id: 4,
    name: "CRYPTO SIMBA",
    company: "Crypto Trader",
    image: "/images/clients/crypto.png",
    quotePrefix: "The turnaround time is unbelievable. Every video hits the right tone with ",
    highlight: "clean edits and high watch time",
    quoteSuffix: " across our channels.",
    metrics: [
      { value: "1.2k+hrs", label: "Editing time saved" },
      { value: "$22k+", label: "Cost Saving" },
      { value: "180+", label: "Videos Delivered" },
    ],
  },
  {
    id: 5,
    name: "AUDREY",
    company: "Fitness Coach",
    image: "/images/clients/metabolic.png",
    quotePrefix: "Loved how simple the process was. ",
    highlight: "The best subscription decision",
    quoteSuffix: " — I just sent my clips and the final videos came back polished.",
    metrics: [
      { value: "2.4k+hrs", label: "Editing time saved" },
      { value: "$40k+", label: "Cost Saving" },
      { value: "250+", label: "Videos Delivered" },
    ],
  },
];
