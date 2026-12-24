// Plan text for the subscription plans (Basic, Plus, Ultra). Pure data, no React: shared by the
// pricing page (PricingHero, PricingCompare) and the homepage plan cards. Prices live in pricingPlans.js.

const BASIC_FEATURES = [
  { label: "Same editor for all projects*" },
  { label: "Same post-production manager for all projects" },
  { label: "No limits on duration" },
  { label: "Unlimited brands and/or businesses" },
  { label: "Animations", note: "(motion graphics)" },
  { label: "Speed ramps" },
  { label: "Photography editing", note: "(Lightroom)" },
  { label: "Graphic design", note: "(Adobe Illustrator or Canva)" },
];

const NONSTOP_FEATURE = {
  label: "Unlimited requests and revisions",
  note: "(one at a time, nonstop workflow)",
  highlight: true,
};

// Plan text only. Prices come from admin (Events → Pricing) via the `prices` prop.
// Also used by the plan comparison table (PricingCompare), so both always show the same delivery times
export const PLANS = [
  {
    id: "basic",
    pitch: "For creators & small accounts needing 12-30 short videos monthly.",
    name: "Basic",
    description: "For all kinds of content (except weddings)",
    output: [
      { count: "12-30", label: "Short-form" },
      { count: "4-8", label: "Long-form" },
    ],
    standard: [
      { label: "Short-form", time: "Next day", batch: "Batch of 3" },
      { label: "Long-form", time: "1 to 3 days" },
    ],
    complex: [
      { label: "Short-form", time: "1 to 2 days" },
      { label: "Long-form", time: "2 to 5 days" },
    ],
    featuresTitle: "Features",
    features: {
      monthly: BASIC_FEATURES,
      quarterly: [NONSTOP_FEATURE, ...BASIC_FEATURES],
      semiAnnual: [NONSTOP_FEATURE, ...BASIC_FEATURES],
    },
    theme: "peach",
  },
  {
    id: "plus",
    pitch: "For growing brands needing high volume & After Effects motion graphics.",
    name: "Plus",
    description: "For all kinds of content (including weddings)",
    output: [
      { count: "24-60", label: "Short-form" },
      { count: "8-16", label: "Long-form" },
    ],
    standard: [
      { label: "Short-form", time: "Next day", batch: "Batch of 6" },
      { label: "Long-form", time: "1 to 3 days", batch: "Batch of 2" },
    ],
    complex: [
      { label: "Short-form", time: "1 to 2 days", batch: "Batch of 2" },
      { label: "Long-form", time: "2 to 5 days", batch: "Batch of 2" },
      { label: "1 Wedding Edit", time: "10 days" },
    ],
    featuresTitle: "All features in BASIC and also:",
    features: [{ label: "Video edits for weddings" }],
    theme: "indigo",
    featured: true,
  },
  {
    id: "ultra",
    pitch: "For heavy agencies needing same-day delivery and full production support.",
    name: "Ultra",
    description: "For all kinds of content (including weddings)",
    output: [
      { count: "48-110", label: "Short-form" },
      { count: "12-24", label: "Long-form" },
    ],
    standard: [
      { label: "6 Short-form", time: "Same day", badge: "fast" },
      { label: "2 Long-form", time: "Same day", badge: "fast" },
    ],
    complex: [
      { label: "2 Short-form", time: "Same day", badge: "fast" },
      { label: "1 Long-form", time: "Next day", badge: "next" },
      { label: "1 Wedding Edit", time: "5 days" },
    ],
    featuresTitle: "All features in PLUS and also:",
    features: [
      { label: "Same day deliveries where it applies" },
      { label: "Weekly calls with the team", note: "(upon request)" },
      { label: "Software integration", note: "(BETA)" },
    ],
    theme: "sky",
  },
];

// Plan comparison table rows (PricingCompare, CompareCompact and the redesigned pricing page)
const ALL = ["basic", "plus", "ultra"];

// Text rows: one value per plan, in PLAN_IDS order
export const TEXT_ROWS = [
  {
    label: "Editing requests",
    values: Array(3).fill({ text: "Unlimited requests & revisions", note: "One at a time, nonstop workflow" }),
  },
  {
    label: "Types of content",
    values: [
      { text: "All kinds of content", note: "Except weddings" },
      { text: "All kinds of content", note: "Including weddings" },
      { text: "All kinds of content", note: "Including weddings" },
    ],
  },
  { label: "Duration of final edits", values: Array(3).fill({ text: "No limits" }) },
  { label: "Brands or businesses", values: Array(3).fill({ text: "Unlimited" }) },
  { label: "Revisions", values: Array(3).fill({ text: "Unlimited" }) },
];

// Check rows: which plans include the feature
export const CHECK_ROWS = [
  { label: "Color grading", plans: ALL },
  { label: "Thumbnails / covers", plans: ALL },
  { label: "Captions", plans: ALL },
  { label: "Stock footage and music", plans: ALL },
  { label: "Same editor for all your projects", plans: ALL },
  { label: "Post-production manager", plans: ALL },
  { label: "Animations", note: "Motion graphics", plans: ALL },
  { label: "Speed ramps", plans: ALL },
  { label: "Photography editing", note: "Lightroom", plans: ALL },
  { label: "Graphic design", note: "Adobe Illustrator or Canva", plans: ALL },
  { label: "Video edits for weddings", plans: ["plus", "ultra"] },
  { label: "Same day deliveries", plans: ["ultra"] },
  { label: "Weekly calls with the team", note: "Upon request", plans: ["ultra"] },
  { label: "Software integration", note: "Beta", plans: ["ultra"] },
];
