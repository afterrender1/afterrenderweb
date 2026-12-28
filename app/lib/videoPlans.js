// What each plan lets a customer request, and the default due dates. Pure (no DB), shared by the
// server and the dashboard. Delivery times follow the plans on /pricing (the slower end of each range).
// The ads page plans (Standard, Premium, Dedicated Editor and their packs) come from app/lib/adsPlans.js.
import { ON_DEMAND_PACKAGES } from "@/app/lib/pricingPlans";
import { ADS_PACKS, ADS_TIERS, adsPlanId } from "@/app/lib/adsPlans";

export const FORMATS = [
    { id: "short", label: "Short-form", hint: "Reels, TikTok, Shorts" },
    { id: "long", label: "Long-form", hint: "YouTube and longer videos" },
    { id: "realEstate", label: "Real estate", hint: "Property and listing videos" },
    { id: "wedding", label: "Wedding", hint: "Full wedding edit" },
];
export const FORMAT_IDS = FORMATS.map((f) => f.id);
export const formatLabel = (id) => FORMATS.find((f) => f.id === id)?.label || "Video";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Subscription plans: formats and hours until the video is due
const PLAN_RULES = {
    basic: { rank: 1, due: { short: DAY, long: 3 * DAY } },
    plus: { rank: 2, due: { short: DAY, long: 3 * DAY, wedding: 10 * DAY } },
    ultra: { rank: 3, due: { short: 12 * HOUR, long: DAY, wedding: 5 * DAY } },
    ...Object.fromEntries(ADS_TIERS.map((t) => [adsPlanId(t.id), { rank: t.rank, due: Object.fromEntries(t.formats.map((f) => [f, t.due[f]])) }])),
};

// On Demand packages: the one format each covers
const PACKAGE_RULES = {
    short5: { format: "short", due: 2 * DAY },
    short10: { format: "short", due: 2 * DAY },
    realEstate5: { format: "realEstate", due: 2 * DAY },
    realEstate10: { format: "realEstate", due: 2 * DAY },
    youtube2: { format: "long", due: 5 * DAY },
    youtube4: { format: "long", due: 5 * DAY },
    ...Object.fromEntries(ADS_PACKS.map((p) => [p.id, { format: p.format, due: p.due }])),
};

// How many videos a pre-paid package includes (On Demand packs and the ads page packs). 0 = not a package.
const PACKAGE_VIDEOS = Object.fromEntries([...ON_DEMAND_PACKAGES, ...ADS_PACKS].map((p) => [p.id, p.videos]));
export const packageVideos = (itemId) => PACKAGE_VIDEOS[itemId] || 0;

export const MAX_VIDEOS_PER_REQUEST = 10;
// Safety cap on unfinished videos per customer (requests stay unlimited; this only stops runaway submissions)
export const MAX_OPEN_VIDEOS = 60;
// A video waiting for review counts as delivered after this long
export const AUTO_DELIVER_DAYS = 7;

export const planFormats = (planId) => Object.keys(PLAN_RULES[planId]?.due || {});
export const packageFormat = (itemId) => PACKAGE_RULES[itemId]?.format || null;
export const planRank = (planId) => PLAN_RULES[planId]?.rank || 0;

// Default due date for one video of this format from this source
export function defaultDueAt(source, format, from = new Date()) {
    const ms = source?.kind === "package" ? PACKAGE_RULES[source.itemId]?.due : PLAN_RULES[source?.planId]?.due?.[format];
    return new Date(new Date(from).getTime() + (ms || 3 * DAY));
}

// Subscription states that still allow new requests (renewal_due is the 3-day grace period)
export const REQUESTABLE_STATES = ["active", "cancel_scheduled", "renewal_due"];
