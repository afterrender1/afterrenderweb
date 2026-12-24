// Admin numbers for the production side (server only): MRR, clients, today's work, turnaround, activity.
import dbConnect from "@/app/lib/db";
import VideoRequest, { OPEN_VIDEO_STATUSES } from "@/app/models/VideoRequest";
import Activity from "@/app/models/Activity";
import Subscription from "@/app/models/Subscription";
import PaymentRequest from "@/app/models/PaymentRequest";
import { syncBilling } from "@/app/lib/billing";
import { subscriptionState } from "@/app/lib/subscriptions";
import { ON_DEMAND_PACKAGES } from "@/app/lib/pricingPlans";
import { autoDeliver, adminVideo, currentFilter } from "@/app/lib/videos";
import { listEditors } from "@/app/lib/editors";

const DAY_MS = 24 * 3600 * 1000;
const PACKAGE_VIDEOS = Object.fromEntries(ON_DEMAND_PACKAGES.map((p) => [p.id, p.videos]));
const WORKING = ["queued", "editing", "changes"];

// The board: every open video, delivered ones from the last 14 days and cancelled ones from the last 30
// (older delivered videos are in the history list), plus the editors to filter by
export async function getProductionBoard(now = new Date()) {
    await dbConnect();
    await autoDeliver({}, now);
    const [videos, editors] = await Promise.all([
        VideoRequest.find(currentFilter({}, now))
            .sort({ createdAt: -1 })
            .limit(1500)
            .lean(),
        listEditors(now),
    ]);
    return { videos: videos.map(adminVideo), editors };
}

export async function getProductionOverview(now = new Date()) {
    await dbConnect();
    await syncBilling();
    await autoDeliver({}, now);
    const monthAgo = new Date(now.getTime() - 30 * DAY_MS);
    const endOfDay = new Date(now.getTime() + DAY_MS);

    const [subs, packages, working, turnaround, activity, editors] = await Promise.all([
        Subscription.find({ cancelledAt: null }).select("planId unitPrice email userId currentPeriodEnd cancelAtPeriodEnd cancelledAt").lean(),
        PaymentRequest.find({ itemType: "package", status: "paid" }).select("itemId videosDelivered email userId").lean(),
        VideoRequest.find({ status: { $in: WORKING } }).select("dueAt status").lean(),
        VideoRequest.aggregate([
            { $match: { firstDeliveredAt: { $gte: monthAgo } } },
            { $project: { ms: { $subtract: ["$firstDeliveredAt", "$createdAt"] } } },
            { $group: { _id: null, avg: { $avg: "$ms" }, n: { $sum: 1 } } },
        ]),
        Activity.find().sort({ createdAt: -1 }).limit(25).lean(),
        listEditors(now),
    ]);

    // MRR: monthly price of every subscription that's paid up right now (renewal grace and expired don't count)
    const live = subs.filter((s) => ["active", "cancel_scheduled"].includes(subscriptionState(s, now).key));
    const mrr = live.reduce((sum, s) => sum + (s.unitPrice || 0), 0);

    // Active clients: a live subscription, or a package with videos left
    const clientKey = (d) => d.userId || d.email;
    const clients = new Set(live.map(clientKey));
    packages.filter((p) => (p.videosDelivered || 0) < (PACKAGE_VIDEOS[p.itemId] || 0)).forEach((p) => clients.add(clientKey(p)));

    const [counts] = await VideoRequest.aggregate([
        { $match: { status: { $in: OPEN_VIDEO_STATUSES } } },
        { $group: { _id: null, open: { $sum: 1 }, review: { $sum: { $cond: [{ $eq: ["$status", "review"] }, 1, 0] } } } },
    ]);

    return {
        mrr,
        liveSubscriptions: live.length,
        activeClients: clients.size,
        open: counts?.open || 0,
        inReview: counts?.review || 0,
        dueToday: working.filter((v) => new Date(v.dueAt) >= now && new Date(v.dueAt) <= endOfDay).length,
        late: working.filter((v) => new Date(v.dueAt) < now).length,
        avgTurnaroundHours: turnaround[0]?.n ? Math.round(turnaround[0].avg / 3600000) : null,
        deliveredLast30: turnaround[0]?.n || 0,
        editors: editors.filter((e) => e.active).map((e) => ({ id: e.id, name: e.name, email: e.email, capacity: e.capacity, inProgress: e.inProgress, dueSoon: e.dueSoon, late: e.late })),
        activity: activity.map((a) => ({ id: String(a._id), type: a.type, text: a.text, at: a.createdAt })),
    };
}

