// Plans sold only on the ads landing page (/apply-now-for-ultimate-editting): Standard, Premium and Dedicated Editor.
// One catalog for the page, checkout, dashboards, admin and emails. Pure (no DB, no React).
// They are a separate plan family from /pricing (Basic, Plus, Ultra): different ids, no admin Event discount,
// and renewals / plan changes stay inside the family.

export const ADS_SOURCE = "ads";
export const ADS_PAGE = "/apply-now-for-ultimate-editting";

const HOUR = 60 * 60 * 1000;

// Quarterly: 15% off the monthly price, billed every 3 months
export const QUARTERLY_DISCOUNT = 15;
const quarterlyPrice = (monthly) => Math.round(monthly * (1 - QUARTERLY_DISCOUNT / 100));

export const ADS_PERIODS = {
    monthly: { id: "monthly", label: "Monthly", months: 1, billingCycle: "Billed monthly" },
    quarterly: { id: "quarterly", label: "Quarterly", months: 3, billingCycle: "Billed every 3 months" },
};

// rank: Standard < Premium < Dedicated (credit from a pack only goes to the same or a higher tier)
export const ADS_TIERS = [
    {
        id: "standard",
        name: "Standard",
        rank: 1,
        text: "Clean, fast edits of your own footage: Reels, TikToks and Shorts.",
        monthly: 399,
        single: 39,
        pack: 179,
        periods: ["monthly", "quarterly"],
        formats: ["short", "long"],
        due: { short: 48 * HOUR, long: 72 * HOUR },
        // What the editor needs to know (never prices)
        scope: ["30 to 60 second videos", "Cuts, animated captions, music, SFX", "Client footage only (no B-roll)", "Raw footage up to 30 GB per project"],
        volume: "About 20 to 30 videos a month",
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
        rank: 2,
        popular: true,
        text: "High-retention edits: motion graphics, B-roll, zooms and storytelling.",
        monthly: 1199,
        single: 89,
        pack: 399,
        periods: ["monthly", "quarterly"],
        formats: ["short", "long"],
        due: { short: 24 * HOUR, long: 48 * HOUR },
        scope: ["30 to 120 second videos", "Motion graphics, effects, advanced captions", "B-roll included", "Raw footage up to 65 GB per project"],
        volume: "1 to 2 finished videos every day",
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
        rank: 3,
        // Sold after a call: the page shows "Book a call", the team sends the checkout link
        call: true,
        text: "One full-time editor who works only on your brand, plus a project manager.",
        monthly: 1999,
        periods: ["monthly"],
        minimumNote: "Billed monthly, 3-month minimum",
        formats: ["short", "long"],
        due: { short: 24 * HOUR, long: 72 * HOUR },
        scope: ["Full-time editor for this client only", "Short-form, long-form YouTube and ads", "Project manager and backup editor"],
        volume: "About 30 to 50 short or 10 to 15 long-form videos a month",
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

const tierById = new Map(ADS_TIERS.map((t) => [t.id, t]));

// Item ids (never clash with basic / plus / ultra or the On Demand packs)
const SUB_PREFIX = "ads_";
export const adsPlanId = (tierId) => `${SUB_PREFIX}${tierId}`;
export const adsPackId = (tierId, videos) => `${SUB_PREFIX}${tierId}_${videos}`;

// Pre-paid packs: 1 video and 5 videos of Standard and Premium (short-form only)
export const ADS_PACKS = ADS_TIERS.filter((t) => t.single && t.pack).flatMap((t) => [
    { id: adsPackId(t.id, 1), tierId: t.id, videos: 1, price: t.single, title: `${t.name} · 1 video`, description: `1 ${t.name} short-form edit`, format: "short", due: t.due.short },
    { id: adsPackId(t.id, 5), tierId: t.id, videos: 5, price: t.pack, title: `${t.name} · 5 videos`, description: `5 ${t.name} short-form edits`, format: "short", due: t.due.short },
]);
const packById = new Map(ADS_PACKS.map((p) => [p.id, p]));

export const isAdsItemId = (id) => typeof id === "string" && id.startsWith(SUB_PREFIX);
export const adsPack = (itemId) => packById.get(itemId) || null;
// The tier behind a subscription id ("ads_premium") or a pack id ("ads_premium_5")
export const adsTierOf = (itemId) => {
    if (!isAdsItemId(itemId)) return null;
    const pack = packById.get(itemId);
    return tierById.get(pack ? pack.tierId : itemId.slice(SUB_PREFIX.length)) || null;
};
export const adsSubscriptionTier = (planId) => (isAdsItemId(planId) && !packById.has(planId) ? adsTierOf(planId) : null);

// "ads" for Standard / Premium / Dedicated items, "site" for everything else (Basic, Plus, Ultra, On Demand)
export const planFamily = (itemId) => (isAdsItemId(itemId) ? ADS_SOURCE : "site");

export const adsPeriodPrice = (tier, periodId) => (periodId === "quarterly" ? quarterlyPrice(tier.monthly) : tier.monthly);

// URL params → checkout item (same shape as resolveCheckoutItem). null = not an ads item or not sold that way.
export function resolveAdsItem({ plan, period } = {}) {
    const pack = packById.get(plan);
    if (pack) {
        return {
            type: "package",
            id: pack.id,
            name: pack.title,
            description: pack.description,
            kind: "short",
            source: ADS_SOURCE,
            tierRank: tierById.get(pack.tierId).rank,
            videos: pack.videos,
            periodId: null,
            periodLabel: "One-time",
            billingCycle: "One-time payment",
            months: null,
            basePrice: pack.price,
            discountPercent: 0,
            unitPrice: pack.price,
            total: pack.price,
        };
    }
    const tier = adsSubscriptionTier(plan);
    if (!tier) return null;
    const periodId = tier.periods.includes(period) ? period : tier.periods[0];
    const p = ADS_PERIODS[periodId];
    const unitPrice = adsPeriodPrice(tier, periodId);
    return {
        type: "subscription",
        id: adsPlanId(tier.id),
        name: `${tier.name} Plan`,
        description: tier.text,
        source: ADS_SOURCE,
        tierRank: tier.rank,
        periods: tier.periods,
        periodId,
        periodLabel: p.label,
        billingCycle: p.billingCycle,
        months: p.months,
        basePrice: unitPrice,
        discountPercent: 0,
        unitPrice,
        total: unitPrice * p.months,
    };
}

// Every Standard / Premium / Dedicated plan × period (renewal and plan-change pickers)
export const adsRenewalCatalog = () =>
    ADS_TIERS.flatMap((tier) =>
        tier.periods.map((periodId) => {
            const item = resolveAdsItem({ plan: adsPlanId(tier.id), period: periodId });
            return { planId: item.id, planName: item.name, periodId, periodLabel: item.periodLabel, unitPrice: item.unitPrice, total: item.total, months: item.months, family: ADS_SOURCE };
        })
    );

// The renewal catalog rows a subscription on planId can pick from: its own plan family only. With
// customer, call-only plans (Dedicated) are left out unless it's the plan they're already on (the team sells those).
export const catalogFor = (catalog, planId, { customer = false } = {}) =>
    (catalog || []).filter((c) => (c.family || "site") === planFamily(planId) && !(customer && adsTierOf(c.planId)?.call && c.planId !== planId));

// The credit line on invoices and emails: ads page credits name the order they came from
export const creditLabel = (order) => (order?.source === ADS_SOURCE || isAdsItemId(order?.itemId) ? `Credit${order.creditFrom ? ` (${order.creditFrom})` : ""}` : "Test edit credit");

// What the editor sees about the plan behind a video (no prices or billing)
export const adsScopeFor = (itemId) => {
    const tier = adsTierOf(itemId);
    return tier ? { tier: tier.name, notes: tier.scope } : null;
};
