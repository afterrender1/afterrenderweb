// Customer records for admin → Clients (the list) and admin → Clients → one customer (the detail page). Server only.
// One place builds a customer's plans, packs, invoices, onboarding and shared files, so both pages agree.
import mongoose from "mongoose";
import { ObjectId } from "mongodb";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import Onboarding from "@/app/models/Onboarding";
import Subscription from "@/app/models/Subscription";
import EditItem from "@/app/models/EditItem";
import VideoRequest, { OPEN_VIDEO_STATUSES } from "@/app/models/VideoRequest";
import Activity from "@/app/models/Activity";
import { STAFF_ROLES } from "@/app/lib/auth";
import { syncBilling } from "@/app/lib/billing";
import { packageVideos } from "@/app/lib/videoPlans";
import { activePlanOf, subscriptionState } from "@/app/lib/subscriptions";
import { ADS_CREDIT_DAYS, creditFor } from "@/app/lib/testEdits";
import { adminVideo } from "@/app/lib/videos";
import { ADS_TIERS, adsPlanId, resolveAdsItem } from "@/app/lib/adsPlans";
import { clientTicketSummaries } from "@/app/lib/tickets";

export const MAX_CUSTOMERS = 500;
const DAY_MS = 24 * 60 * 60 * 1000;
const str = (doc) => ({ ...doc, _id: String(doc._id) });
// A $15 refund as the team sees it here: never the payout details (they're only shown, then deleted, in Payment requests)
const safeRefund = (refund) => (refund ? { status: refund.status, method: refund.method, requestedAt: refund.requestedAt, refundedAt: refund.refundedAt } : undefined);
const invoiceOf = (r) => ({ ...str(r), refund: safeRefund(r.refund) });

// Profile fields only: passwords live in "account" and are never read here
const USER_FIELDS = { name: 1, email: 1, image: 1, createdAt: 1, blocked: 1, editorId: 1 };
const LIST_REQUEST_FIELDS =
    "userId email phone instagram invoiceNumber kind renewsSubscriptionId itemName itemId itemType source periodLabel billingCycle unitPrice months total status paidAt createdAt videosDelivered paymentLink refund.status";
// The detail page also shows the credit, the $15 video's state and what Send login needs. Never the refund payout details.
const DETAIL_REQUEST_FIELDS = `${LIST_REQUEST_FIELDS} firstName lastName basePrice discountPercent periodId creditApplied creditFrom videoId existingAccount accessEmails testEdit.title testEdit.footageLink testEdit.brief refund.method refund.requestedAt refund.refundedAt`;

// Paid invoices, all time. A refunded $15 test order was paid back, so it doesn't count.
export const lifetimePaid = (invoices = []) => invoices.filter((r) => r.status === "paid" && r.refund?.status !== "refunded").reduce((sum, r) => sum + (r.total || 0), 0);

// Everything the team sees about these customers (Better Auth "user" documents), in the same order
async function customerRecords(users, { requestFields = LIST_REQUEST_FIELDS, now = new Date() } = {}) {
    const db = mongoose.connection.db;
    const ids = users.map((u) => String(u._id));
    const emails = users.map((u) => u.email);

    const [requests, onboardings, subscriptions, editItems, sessions] = await Promise.all([
        PaymentRequest.find({ $or: [{ userId: { $in: ids } }, { email: { $in: emails } }] })
            .select(requestFields)
            .sort({ createdAt: -1 })
            .lean(),
        Onboarding.find({ userId: { $in: ids } }).lean(),
        Subscription.find({ $or: [{ userId: { $in: ids } }, { email: { $in: emails } }] })
            .sort({ startedAt: -1 })
            .lean(),
        EditItem.find({ userId: { $in: ids } }).sort({ createdAt: -1 }).lean(),
        // Session userIds may be stored as ObjectId or string, so match both and group by the string
        db
            .collection("session")
            .aggregate([
                { $match: { userId: { $in: [...ids, ...users.map((u) => u._id)] } } },
                {
                    $group: {
                        _id: { $toString: "$userId" },
                        lastSeen: { $max: "$updatedAt" },
                        activeSessions: { $sum: { $cond: [{ $gt: ["$expiresAt", now] }, 1, 0] } },
                    },
                },
            ])
            .toArray(),
    ]);

    const onboardingByUser = new Map(onboardings.map((o) => [o.userId, o]));
    const sessionByUser = new Map(sessions.map((s) => [s._id, s]));
    const mine = (list, u, id) => list.filter((d) => d.userId === id || d.email === u.email);

    return users.map((u) => {
        const id = String(u._id);
        const invoices = mine(requests, u, id).map(invoiceOf);
        const latest = invoices[0];
        const onboarding = onboardingByUser.get(id);
        const session = sessionByUser.get(id);
        const subs = mine(subscriptions, u, id).map((s) => {
            const open = invoices.find((r) => r.renewsSubscriptionId && String(r.renewsSubscriptionId) === String(s._id) && ["new", "link_sent"].includes(r.status));
            return { ...str(s), requestIds: (s.requestIds || []).map(String), openRenewal: open ? { _id: open._id, status: open.status, invoiceNumber: open.invoiceNumber } : null };
        });
        return {
            id,
            name: u.name || "",
            email: u.email,
            image: u.image || null,
            createdAt: u.createdAt,
            blocked: Boolean(u.blocked),
            editorId: u.editorId || null,
            lastSeen: session?.lastSeen || null,
            activeSessions: session?.activeSessions || 0,
            phone: latest?.phone && latest.phone !== "-" ? latest.phone : "",
            instagram: onboarding?.instagram || latest?.instagram || "",
            lifetimeTotal: lifetimePaid(invoices),
            subscriptions: subs,
            packages: invoices
                .filter((r) => r.itemType === "package" && r.status === "paid")
                .map((r) => ({ _id: r._id, itemName: r.itemName, invoiceNumber: r.invoiceNumber, paidAt: r.paidAt, videosDelivered: r.videosDelivered || 0, videos: packageVideos(r.itemId), source: r.source })),
            invoices,
            onboarding: onboarding ? str(onboarding) : null,
            editItems: editItems.filter((e) => e.userId === id).map(str),
        };
    });
}

// admin → Clients: every customer account (the admin and editors aren't listed), newest first
export async function listCustomers(now = new Date()) {
    await dbConnect();
    await syncBilling();
    const users = await mongoose.connection.db
        .collection("user")
        .find({ role: { $nin: STAFF_ROLES } }, { projection: USER_FIELDS })
        .sort({ createdAt: -1 })
        .limit(MAX_CUSTOMERS)
        .toArray();
    return customerRecords(users, { now });
}

// The $15 credit for this customer: used (on which order), available (from which order), refunded, expired or none.
// Same server rules as checkout (creditFor); this only reads them.
async function creditStatus(user, invoices, videos, now) {
    const used = invoices.find((r) => r.creditApplied > 0 && r.status !== "cancelled");
    if (used) return { status: "used", amount: used.creditApplied, on: used.invoiceNumber || null, from: used.creditFrom || null };
    const item = resolveAdsItem({ plan: adsPlanId(ADS_TIERS[0].id), period: "monthly" });
    const credit = await creditFor(user, item, now).catch(() => ({ amount: 0 }));
    if (credit.amount > 0) return { status: "available", amount: credit.amount, from: credit.from || null, label: credit.label || "" };
    const test = invoices.find((r) => r.itemType === "test" && r.status === "paid");
    if (!test) return { status: "none" };
    const refunded = test.refund || videos.some((v) => v.planRef?.kind === "test" && v.planRef?.id === test._id && v.refund);
    if (refunded) return { status: "refunded", from: test.invoiceNumber || null };
    const expired = test.paidAt && now.getTime() - new Date(test.paidAt).getTime() > ADS_CREDIT_DAYS * DAY_MS;
    return expired ? { status: "expired", from: test.invoiceNumber || null, days: ADS_CREDIT_DAYS } : { status: "none" };
}

// The $15 test edit: the latest order, what it waits for, and its video
function testEditSummary(invoices, videos) {
    const order = invoices.find((r) => r.itemType === "test" && r.status !== "cancelled") || invoices.find((r) => r.itemType === "test");
    if (!order) return null;
    const video = videos.find((v) => v.planRef?.kind === "test" && v.planRef?.id === order._id && v.status !== "cancelled") || null;
    // Same states settleOrder reports: no account with this email yet, or no clip and brief yet
    const waiting = order.status === "paid" && !video ? (!order.userId ? "account" : "clip") : null;
    return {
        _id: order._id,
        invoiceNumber: order.invoiceNumber || null,
        status: order.status,
        paidAt: order.paidAt || null,
        waiting,
        refund: order.refund ? { status: order.refund.status, method: order.refund.method || null, requestedAt: order.refund.requestedAt || null, refundedAt: order.refund.refundedAt || null } : null,
        video: video ? { id: video.id, status: video.status, dueAt: video.dueAt, refund: video.refund || "", refundUntil: video.refundUntil } : null,
    };
}

// admin → Clients → one customer: the list record plus videos, activity, KPIs, the $15 test edit and its credit.
// null when there's no such customer (or it's the admin's / an editor's account).
export async function getCustomerDetail(id, now = new Date()) {
    if (!ObjectId.isValid(id) || String(new ObjectId(id)) !== String(id)) return null;
    await dbConnect();
    await syncBilling();
    const db = mongoose.connection.db;
    const user = await db.collection("user").findOne({ _id: new ObjectId(id), role: { $nin: STAFF_ROLES } }, { projection: { ...USER_FIELDS, emailVerified: 1 } });
    if (!user) return null;

    const [record] = await customerRecords([user], { requestFields: DETAIL_REQUEST_FIELDS, now });
    const [videoDocs, activities, editor, tickets] = await Promise.all([
        VideoRequest.find({ clientId: record.id }).sort({ createdAt: -1 }).limit(300).lean(),
        Activity.find({ clientId: record.id }).sort({ createdAt: -1 }).limit(100).lean(),
        user.editorId && ObjectId.isValid(user.editorId) ? db.collection("user").findOne({ _id: new ObjectId(user.editorId) }, { projection: { name: 1, email: 1 } }) : null,
        clientTicketSummaries(record.id),
    ]);
    const videos = videoDocs.map(adminVideo);
    const plan = activePlanOf(record.subscriptions, now);
    const owner = { id: record.id, email: record.email, emailVerified: user.emailVerified === true };

    return {
        ...record,
        emailVerified: user.emailVerified === true,
        editorName: editor ? editor.name || editor.email : "",
        kpis: {
            lifetimeTotal: record.lifetimeTotal,
            activePlan: plan ? { _id: plan._id, planName: plan.planName, periodLabel: plan.periodLabel, state: subscriptionState(plan, now).key, currentPeriodEnd: plan.currentPeriodEnd } : null,
            packsRemaining: record.packages.reduce((sum, p) => sum + Math.max(0, (p.videos || 0) - (p.videosDelivered || 0)), 0),
            videosDelivered: videoDocs.filter((v) => v.status === "delivered").length,
            videosOpen: videoDocs.filter((v) => OPEN_VIDEO_STATUSES.includes(v.status)).length,
        },
        videos,
        tickets,
        activities: activities.map((a) => ({ _id: String(a._id), type: a.type, text: a.text, videoId: a.videoId || null, createdAt: a.createdAt })),
        testEdit: testEditSummary(record.invoices, videos),
        credit: await creditStatus(owner, record.invoices, videos, now),
    };
}
