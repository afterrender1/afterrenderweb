// Customer data for the dashboard (server only). Cached per request so the sidebar, the banners
// and the page share one lookup. Always keyed by the signed-in user's id / email from the session,
// never by anything from the URL.
import { cache } from "react";
import dbConnect from "@/app/lib/db";
import Onboarding from "@/app/models/Onboarding";
import PaymentRequest from "@/app/models/PaymentRequest";
import Subscription from "@/app/models/Subscription";
import EditItem from "@/app/models/EditItem";
import { renewalCatalog, syncBilling } from "@/app/lib/billing";
import { packageVideos } from "@/app/lib/videoPlans";
import { ADS_SOURCE, isAdsItemId } from "@/app/lib/adsPlans";

const plain = (doc) => ({ ...doc, _id: String(doc._id) });
// email: pass it only when verified (verifiedEmail from owner.js); without one, only orders linked to the account
const ownedBy = (userId, email) => (email ? { $or: [{ userId }, { email: String(email).toLowerCase() }] } : { userId });

export const getOnboarding = cache(async (userId) => {
    await dbConnect();
    return Onboarding.findOne({ userId }).lean();
});

export const getLatestOrder = cache(async (userId, email) => {
    await dbConnect();
    return PaymentRequest.findOne(ownedBy(userId, email)).sort({ createdAt: -1 }).select("phone instagram").lean();
});

// Subscriptions, invoices, packages and open renewal requests in one go
export const getBilling = cache(async (userId, email) => {
    await dbConnect();
    await syncBilling();
    const [subscriptions, requests] = await Promise.all([
        Subscription.find(ownedBy(userId, email)).sort({ startedAt: -1 }).lean(),
        PaymentRequest.find(ownedBy(userId, email))
            .sort({ createdAt: -1 })
            .select("invoiceNumber kind renewsSubscriptionId itemId itemName itemType source periodLabel billingCycle unitPrice months total status paidAt createdAt paymentLink videosDelivered")
            .lean(),
    ]);

    const invoices = requests.map((r) => ({ ...plain(r), renewsSubscriptionId: r.renewsSubscriptionId ? String(r.renewsSubscriptionId) : null }));
    const openRenewalFor = (subId) =>
        invoices.find((r) => r.renewsSubscriptionId && String(r.renewsSubscriptionId) === String(subId) && (r.status === "new" || r.status === "link_sent")) || null;

    return {
        subscriptions: subscriptions.map((s) => ({ ...plain(s), requestIds: (s.requestIds || []).map(String), openRenewal: openRenewalFor(s._id) })),
        invoices,
        packages: invoices
            .filter((r) => r.itemType === "package" && r.status === "paid")
            .map((r) => ({ ...r, videos: packageVideos(r.itemId) })),
        // First orders that aren't paid yet (renewals show with their subscription instead)
        pendingOrders: invoices.filter((r) => r.kind !== "renewal" && (r.status === "new" || r.status === "link_sent")),
        // "ads" once the customer has ordered from the ads page: the dashboard then offers that page's plans
        family: invoices.some((r) => r.source === ADS_SOURCE || isAdsItemId(r.itemId)) || subscriptions.some((s) => isAdsItemId(s.planId)) ? ADS_SOURCE : "site",
    };
});

export const getEditItems = cache(async (userId) => {
    await dbConnect();
    return (await EditItem.find({ userId }).sort({ createdAt: -1 }).lean()).map(plain);
});

export const getRenewalCatalog = cache(() => renewalCatalog());
