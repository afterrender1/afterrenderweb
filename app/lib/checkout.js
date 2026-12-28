// Checkout: what the customer is buying and validation of their details.
// Shared by the checkout page (browser), /api/checkout (server) and the admin inbox. Pure, no DB imports.
import { BILLING_PERIODS, ON_DEMAND_PACKAGES, PLAN_TIERS, withPricingDefaults } from "@/app/lib/pricingPlans";
import { resolveAdsItem } from "@/app/lib/adsPlans";

export const PERIOD_MONTHS = { monthly: 1, quarterly: 3, semiAnnual: 6 };

const BILLING_CYCLE_TEXT = {
    monthly: "Billed monthly",
    quarterly: "Billed every 3 months",
    semiAnnual: "Billed every 6 months",
};

// "/checkout?plan=plus&period=quarterly" (subscriptions) or "/checkout?plan=short5" (packages)
export const checkoutHref = (plan, period) => {
    const params = new URLSearchParams({ plan });
    if (period) params.set("period", period);
    return `/checkout?${params.toString()}`;
};

// "$1,000" (fixed locale so server and browser render the same text)
export const formatUsd = (n) => `$${Number(n || 0).toLocaleString("en-US")}`;

// A customer's full name. Orders from the ads page box store "-" as the last name (it isn't asked there): leave it out.
export const customerName = (firstName, lastName) =>
    [firstName, lastName]
        .map((part) => String(part ?? "").trim())
        .filter((part) => part && part !== "-")
        .join(" ");

const clampDiscount = (value) => {
    const pct = Number(value);
    return Number.isInteger(pct) && pct > 0 ? Math.min(90, pct) : 0;
};

// URL params + live pricing (admin → Events) → the item being bought. null = unknown plan.
// Subscriptions use the same discounted monthly price as the plan cards; packages are never discounted.
// The ads page plans (app/lib/adsPlans.js) have their own fixed prices: the Event price and discount never apply.
export function resolveCheckoutItem({ plan, period } = {}, { prices = null, discountPercent = 0 } = {}) {
    const ads = resolveAdsItem({ plan, period });
    if (ads) return ads;
    const pricing = withPricingDefaults(prices);

    const tier = PLAN_TIERS.find((t) => t.id === plan);
    if (tier) {
        const billing = BILLING_PERIODS.find((p) => p.id === period) || BILLING_PERIODS[0];
        const discount = clampDiscount(discountPercent);
        const basePrice = pricing[tier.id][billing.id];
        const unitPrice = discount ? Math.round(basePrice * (1 - discount / 100)) : basePrice;
        const months = PERIOD_MONTHS[billing.id];
        return {
            type: "subscription",
            id: tier.id,
            name: `${tier.name} Plan`,
            periodId: billing.id,
            periodLabel: billing.label,
            billingCycle: BILLING_CYCLE_TEXT[billing.id],
            months,
            basePrice,
            discountPercent: discount,
            unitPrice,
            total: unitPrice * months,
            periods: BILLING_PERIODS.map((p) => p.id),
        };
    }

    const pkg = ON_DEMAND_PACKAGES.find((p) => p.id === plan);
    if (pkg) {
        const price = pricing.packages[pkg.id];
        return {
            type: "package",
            id: pkg.id,
            name: pkg.title,
            description: pkg.description,
            kind: pkg.kind,
            periodId: null,
            periodLabel: "One-time",
            billingCycle: "One-time payment",
            months: null,
            basePrice: price,
            discountPercent: 0,
            unitPrice: price,
            total: price,
        };
    }

    return null;
}

/* ---------- Customer details ---------- */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_RE = /^\+?[0-9\s().-]+$/;
const INSTAGRAM_RE = /^[A-Za-z0-9._]{1,30}$/;

// "@name", "instagram.com/name", "https://www.instagram.com/name/?hl=en" → "name"
export const normalizeInstagram = (value) =>
    String(value ?? "")
        .trim()
        .replace(/^https?:\/\//i, "")
        .replace(/^(www\.)?instagram\.com\//i, "")
        .replace(/^@+/, "")
        .split(/[/?#]/)[0]
        .trim();

const clean = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Returns the cleaned details and a message per invalid field ({} when everything is valid)
export function validateCustomer(input = {}) {
    const data = {
        firstName: clean(input.firstName, 60),
        lastName: clean(input.lastName, 60),
        email: clean(input.email, 200).toLowerCase(),
        phone: clean(input.phone, 30),
        instagram: normalizeInstagram(input.instagram).slice(0, 60),
    };

    const errors = {};
    if (!data.firstName) errors.firstName = "First name is required";
    if (!data.lastName) errors.lastName = "Last name is required";

    if (!data.email) errors.email = "Email is required";
    else if (!EMAIL_RE.test(data.email)) errors.email = "Enter a valid email address";

    const digits = data.phone.replace(/\D/g, "").length;
    if (!data.phone) errors.phone = "Phone number is required";
    else if (!PHONE_CHARS_RE.test(data.phone) || digits < 7 || digits > 15) errors.phone = "Enter a valid phone number";

    if (data.instagram && !INSTAGRAM_RE.test(data.instagram)) errors.instagram = "Enter a valid Instagram handle";

    return { data, errors };
}

/* ---------- Admin: payment request statuses ---------- */

export const REQUEST_STATUSES = [
    { id: "new", label: "New" },
    { id: "link_sent", label: "Payment link sent" },
    { id: "paid", label: "Paid" },
    { id: "cancelled", label: "Cancelled" },
];

export const REQUEST_STATUS_IDS = REQUEST_STATUSES.map((s) => s.id);

/* ---------- Admin: "Send payment link" email ---------- */

const isHttpsUrl = (value) => {
    try {
        return new URL(value).protocol === "https:";
    } catch {
        return false;
    }
};

// "a@b.com, c@d.com" → ["a@b.com", "c@d.com"] (deduped, lowercase)
export const splitEmails = (value) => [
    ...new Set(
        String(value ?? "")
            .split(/[,;\s]+/)
            .map((e) => e.trim().toLowerCase())
            .filter(Boolean)
    ),
];

export const LINK_EMAIL_LIMITS = { subject: 150, message: 4000, url: 2000, cc: 5 };

// Fields of the admin's "Send payment link" form → cleaned values + a message per invalid field
export function validatePaymentLinkEmail(input = {}) {
    const data = {
        to: String(input.to ?? "").trim().toLowerCase(),
        cc: splitEmails(input.cc),
        subject: String(input.subject ?? "").replace(/[\r\n]+/g, " ").trim(),
        paymentUrl: String(input.paymentUrl ?? "").trim(),
        message: String(input.message ?? "").replace(/\r\n/g, "\n").trim(),
    };

    const errors = {};
    if (!data.to) errors.to = "Recipient email is required";
    else if (!EMAIL_RE.test(data.to)) errors.to = "Enter a valid email address";

    if (data.cc.length > LINK_EMAIL_LIMITS.cc) errors.cc = `Up to ${LINK_EMAIL_LIMITS.cc} CC addresses`;
    else if (data.cc.some((e) => !EMAIL_RE.test(e))) errors.cc = "One of the CC addresses isn't valid";

    if (!data.subject) errors.subject = "Subject is required";
    else if (data.subject.length > LINK_EMAIL_LIMITS.subject) errors.subject = `Keep the subject under ${LINK_EMAIL_LIMITS.subject} characters`;

    if (!data.paymentUrl) errors.paymentUrl = "Payment link is required";
    else if (data.paymentUrl.length > LINK_EMAIL_LIMITS.url || !isHttpsUrl(data.paymentUrl))
        errors.paymentUrl = "Paste a full secure link starting with https://";

    if (!data.message) errors.message = "Message is required";
    else if (data.message.length > LINK_EMAIL_LIMITS.message) errors.message = `Keep the message under ${LINK_EMAIL_LIMITS.message} characters`;

    return { data, errors };
}

// "Plus Plan · Quarterly (Billed every 3 months)" / "5x Short Form · One-time payment"
export const requestBillingText = (r) =>
    r.itemType === "subscription" ? `${r.periodLabel} · ${r.billingCycle}` : r.billingCycle || "One-time payment";

// Pre-filled subject and message for a payment request (the admin can edit both)
export const paymentLinkDefaults = (r) => ({
    to: r.email,
    cc: "",
    subject: r.kind === "renewal" ? `Your AfterRender renewal invoice: ${r.itemName}` : `Your AfterRender invoice: ${r.itemName}`,
    paymentUrl: r.paymentLink || "",
    message: [
        `Hi ${r.firstName},`,
        "",
        r.kind === "renewal"
            ? `Thanks for staying with AfterRender. Your invoice for the next period of your ${r.itemName} (${r.periodLabel}) is available below to review.`
            : `Thank you for getting started with AfterRender. Your ${r.itemName} is ready to go, and your invoice is available below to review.`,
        "",
        r.kind === "renewal"
            ? "As soon as the invoice is settled, your plan continues and your editor keeps working through your queue."
            : "As soon as the invoice is settled, we'll reach out to get you onboarded and start on your first video.",
        "",
        "If you have any questions, just reply to this email.",
        "",
        "Best regards,",
        "The AfterRender Team",
    ].join("\n"),
});
