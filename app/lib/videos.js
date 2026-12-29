// Video workflow (server only): what a customer may request, the requests themselves, and every step an
// editor, the customer or the admin can take on a video. Each step is one conditional update, so two clicks
// (or two people) can never move a video twice. Emails go out after the response and never block a step.
import crypto from "node:crypto";
import mongoose from "mongoose";
import { ObjectId } from "mongodb";
import { after } from "next/server";
import dbConnect from "@/app/lib/db";
import VideoRequest, { OPEN_VIDEO_STATUSES } from "@/app/models/VideoRequest";
import Activity from "@/app/models/Activity";
import PaymentRequest from "@/app/models/PaymentRequest";
import Subscription from "@/app/models/Subscription";
import Onboarding from "@/app/models/Onboarding";
import { syncBilling } from "@/app/lib/billing";
import { subscriptionState, easternParts } from "@/app/lib/subscriptions";
import { sendMail, teamInbox } from "@/app/lib/mailer";
import { appOrigin } from "@/app/lib/appUrl";
import {
    AUTO_DELIVER_DAYS,
    FORMAT_IDS,
    MAX_OPEN_VIDEOS,
    MAX_VIDEOS_PER_REQUEST,
    REQUESTABLE_STATES,
    defaultDueAt,
    formatLabel,
    packageFormat,
    packageVideos,
    planFormats,
    planRank,
} from "@/app/lib/videoPlans";
import * as mails from "@/app/lib/videoEmails";
import { adsScopeFor } from "@/app/lib/adsPlans";
import { ownerQuery } from "@/app/lib/owner";
import { REFUND_DETAILS_MAX, REFUND_METHOD_IDS, REFUND_REASON_MAX, TEST_EDIT, refundDeadline, refundMethodLabel } from "@/app/lib/testEdit";

const DAY_MS = 24 * 60 * 60 * 1000;

export class VideoError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export const TITLE_MAX = 120;
export const BRIEF_MAX = 3000;
export const NOTE_MAX = 2000;
export const LINK_MAX = 2000;

export const dashboardUrl = () => `${appOrigin()}/dashboard/edits`;
export const editorUrl = () => `${appOrigin()}/editor`;
export const productionUrl = () => `${appOrigin()}/admin/production`;

const users = () => mongoose.connection.db.collection("user");
const toObjectId = (id) => (ObjectId.isValid(String(id)) ? new ObjectId(String(id)) : null);
export const findUser = async (id, projection = { name: 1, email: 1, role: 1, blocked: 1, editorId: 1, editorCapacity: 1 }) => {
    const _id = toObjectId(id);
    return _id ? users().findOne({ _id }, { projection }) : null;
};

// ---------- small helpers ----------

const text = (value, max) => String(value ?? "").trim().slice(0, max);

// http(s) links only (Drive, Dropbox, Frame.io, WeTransfer…)
export function cleanLink(value, { required = false, label = "Link" } = {}) {
    const raw = String(value ?? "").trim();
    if (!raw) {
        if (required) throw new VideoError(400, `${label} is required.`);
        return "";
    }
    if (raw.length > LINK_MAX) throw new VideoError(400, `${label} is too long.`);
    let url;
    try {
        url = new URL(raw);
    } catch {
        throw new VideoError(400, `${label} must be a full link starting with https://`);
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new VideoError(400, `${label} must be a full link starting with https://`);
    return url.toString();
}

// Sends after the response is out (or right away outside a request, e.g. in tests). Failures are logged only.
export function sendLater(messages) {
    const list = messages.filter((m) => m && m.to);
    if (!list.length) return;
    const run = () =>
        Promise.allSettled(list.map((m) => sendMail(m))).then((results) =>
            results.forEach((r, i) => r.status === "rejected" && console.error(`Video email to ${list[i].to} failed:`, r.reason))
        );
    try {
        after(run);
    } catch {
        run();
    }
}

export async function logActivity(type, textValue, ids = {}) {
    try {
        await Activity.create({ type, text: textValue, videoId: ids.videoId ? String(ids.videoId) : null, clientId: ids.clientId || null, editorId: ids.editorId || null });
    } catch (err) {
        console.error("Activity log failed:", err);
    }
}

// A video waiting for review for AUTO_DELIVER_DAYS counts as delivered (checked whenever videos are read; no cron needed)
export async function autoDeliver(filter = {}, now = new Date()) {
    const due = new Date(now.getTime() - AUTO_DELIVER_DAYS * DAY_MS);
    const res = await VideoRequest.updateMany(
        { ...filter, status: "review", reviewAt: { $lte: due } },
        { $set: { status: "delivered", deliveredAt: now }, $push: { events: { at: now, type: "auto_delivered", text: `Marked delivered after ${AUTO_DELIVER_DAYS} days in review` } } }
    );
    return res.modifiedCount || 0;
}

// First day of this month, US Eastern (the business's calendar)
export function monthStart(now = new Date()) {
    const { y, m } = easternParts(now);
    // Midnight ET is 04:00 UTC in summer (EDT) and 05:00 UTC in winter (EST)
    const edt = new Date(Date.UTC(y, m - 1, 1, 4));
    return easternParts(edt).d === 1 ? edt : new Date(Date.UTC(y, m - 1, 1, 5));
}

// ---------- what the customer can request ----------

const ownedBy = ownerQuery;

// Everything the dashboard needs to decide what the customer may request now:
//  status: "active" | "renewal_due" | "package" | "package_used" | "ended" | "none"
//  sources: the plans / packages new videos can be billed to, best first
export async function getClientAccess(user, now = new Date()) {
    await dbConnect();
    await syncBilling();
    const [subs, packages] = await Promise.all([
        Subscription.find(ownedBy(user)).sort({ startedAt: -1 }).lean(),
        PaymentRequest.find({ ...ownedBy(user), itemType: "package", status: "paid" }).sort({ paidAt: 1 }).select("itemId itemName videosDelivered paidAt invoiceNumber").lean(),
    ]);

    const packageIds = packages.map((p) => String(p._id));
    const openCounts = packageIds.length
        ? await VideoRequest.aggregate([
              { $match: { "planRef.kind": "package", "planRef.id": { $in: packageIds }, status: { $ne: "cancelled" }, counted: false } },
              { $group: { _id: "$planRef.id", n: { $sum: 1 } } },
          ])
        : [];
    const openByPackage = new Map(openCounts.map((o) => [o._id, o.n]));

    const subscriptionSources = subs
        .map((s) => ({ s, state: subscriptionState(s, now) }))
        .filter(({ state }) => REQUESTABLE_STATES.includes(state.key))
        .map(({ s, state }) => ({ kind: "subscription", id: String(s._id), planId: s.planId, name: s.planName, state: state.key, formats: planFormats(s.planId), rank: planRank(s.planId) }))
        .sort((a, b) => b.rank - a.rank);

    const packageSources = packages.map((p) => {
        const videos = packageVideos(p.itemId);
        const delivered = p.videosDelivered || 0;
        const open = openByPackage.get(String(p._id)) || 0;
        const format = packageFormat(p.itemId);
        return { kind: "package", id: String(p._id), itemId: p.itemId, planId: p.itemId, name: p.itemName, videos, delivered, open, remaining: Math.max(0, videos - delivered - open), formats: format ? [format] : [] };
    });
    const usablePackages = packageSources.filter((p) => p.remaining > 0 && p.formats.length);

    const formats = FORMAT_IDS.filter((f) => subscriptionSources.some((s) => s.formats.includes(f)) || usablePackages.some((p) => p.formats.includes(f)));

    let status = "none";
    if (subscriptionSources.length) status = subscriptionSources.every((s) => s.state === "renewal_due") ? "renewal_due" : "active";
    else if (usablePackages.length) status = "package";
    else if (packageSources.length) status = "package_used";
    else if (subs.length) status = "ended";

    return { status, canRequest: formats.length > 0, formats, subscriptions: subscriptionSources, packages: packageSources };
}

// The plan or package a new video of this format is billed to: the best subscription first, then the oldest package with room
export function pickSource(access, format) {
    const sub = access.subscriptions.find((s) => s.formats.includes(format));
    if (sub) return sub;
    return access.packages.find((p) => p.remaining > 0 && p.formats.includes(format)) || null;
}

// ---------- shapes sent to the browser ----------

const lastLink = (v) => v.versions?.[v.versions.length - 1]?.link || "";
const baseVideo = (v) => ({
    id: String(v._id),
    batchId: v.batchId,
    title: v.title,
    format: v.format,
    formatLabel: formatLabel(v.format),
    brief: v.brief,
    footageLink: v.footageLink,
    referenceLink: v.referenceLink,
    status: v.status,
    dueAt: v.dueAt,
    deliveryLink: lastLink(v),
    versions: (v.versions || []).map((x) => ({ link: x.link, note: x.note, at: x.at })),
    changeRequests: (v.changeRequests || []).map((c) => ({ note: c.note, at: c.at })),
    createdAt: v.createdAt,
    startedAt: v.startedAt,
    reviewAt: v.reviewAt,
    autoDeliverAt: v.status === "review" && v.reviewAt ? new Date(new Date(v.reviewAt).getTime() + AUTO_DELIVER_DAYS * DAY_MS) : null,
    deliveredAt: v.deliveredAt,
    cancelledAt: v.cancelledAt,
    // $15 test edit: its one revision, and a refund the client asked for
    test: v.planRef?.kind === "test",
    revisionsLeft: v.planRef?.kind === "test" ? Math.max(0, TEST_EDIT.revisions - (v.changeRequests?.length || 0)) : null,
    refund: v.refund || "",
    refundUntil: v.planRef?.kind === "test" ? refundDeadline(v.firstDeliveredAt) : null,
});

const withoutRefund = ({ refund, refundUntil, ...video }) => video;

// Customer: no editor ids, no internal events
export const clientVideo = (v) => ({ ...baseVideo(v), editorName: v.editorName || "", planName: v.planRef?.name || "" });

// Editor: the customer's name and email only (no billing). `canUndo` = the last delivery can still be taken back.
// scope: what an ads page plan includes (tier and limits, never prices), null for other plans.
// Editor: no refund state (that's between the client and the team)
export const editorVideo = (v) => ({ ...withoutRefund(baseVideo(v)), clientName: v.clientName, clientEmail: v.clientEmail, canUndo: canUndoDelivery(v), scope: adsScopeFor(v.planRef?.planId) });

// Admin: everything, plus the plan and the editor
export const adminVideo = (v) => ({
    ...baseVideo(v),
    clientId: v.clientId,
    clientName: v.clientName,
    clientEmail: v.clientEmail,
    editorId: v.editorId,
    editorName: v.editorName,
    planRef: v.planRef,
    scope: adsScopeFor(v.planRef?.planId),
    counted: v.counted,
    firstDeliveredAt: v.firstDeliveredAt,
    events: (v.events || []).slice(-30),
});

const canUndoDelivery = (v) => v.status === "review" && v.events?.[v.events.length - 1]?.type === "review";

// ---------- lists: open work in full, delivered history one page at a time ----------

// Delivered videos stay on the boards for this long; older ones are only in the history lists
export const RECENT_DELIVERED_DAYS = 14;
const RECENT_CANCELLED_DAYS = 30;
const HISTORY_PAGE_MAX = 50;

// Everything still open, plus recently delivered / cancelled videos, inside `scope` (one client, one editor or everyone)
export function currentFilter(scope = {}, now = new Date(), { delivered = true, cancelled = true } = {}) {
    const or = [{ status: { $in: OPEN_VIDEO_STATUSES } }];
    if (delivered) or.push({ status: "delivered", deliveredAt: { $gte: new Date(now.getTime() - RECENT_DELIVERED_DAYS * DAY_MS) } });
    if (cancelled) or.push({ status: "cancelled", cancelledAt: { $gte: new Date(now.getTime() - RECENT_CANCELLED_DAYS * DAY_MS) } });
    return { ...scope, $or: or };
}

// "2026-12" → that month in US Eastern time, as [start, end)
export function monthRange(month) {
    if (!month) return null;
    const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(month));
    if (!m) throw new VideoError(400, "Pick a valid month.");
    const y = Number(m[1]);
    const mo = Number(m[2]);
    return { start: monthStart(new Date(Date.UTC(y, mo - 1, 15))), end: monthStart(new Date(Date.UTC(y, mo, 15))) };
}

// Page cursor: the last row's delivery time and id, so new deliveries never shift the pages
export const encodeCursor = (v) => `${new Date(v.deliveredAt || 0).getTime()}_${v._id}`;
export function decodeCursor(value) {
    if (!value) return null;
    const m = /^(\d{1,15})_([a-f0-9]{24})$/.exec(String(value));
    if (!m) throw new VideoError(400, "That list is out of date. Reload and try again.");
    return { at: new Date(Number(m[1])), id: new mongoose.Types.ObjectId(m[2]) };
}

// Delivered videos inside `scope`, newest first, optionally one month only
export async function listDeliveredHistory(scope = {}, { month, before, limit = 20 } = {}) {
    const size = Math.min(Math.max(Number(limit) || 20, 1), HISTORY_PAGE_MAX);
    const range = monthRange(month);
    const cursor = decodeCursor(before);
    await dbConnect();
    const filter = { ...scope, status: "delivered" };
    if (range) filter.deliveredAt = { $gte: range.start, $lt: range.end };
    if (cursor) filter.$or = [{ deliveredAt: { $lt: cursor.at } }, { deliveredAt: cursor.at, _id: { $lt: cursor.id } }];
    const docs = await VideoRequest.find(filter).sort({ deliveredAt: -1, _id: -1 }).limit(size + 1).lean();
    const items = docs.slice(0, size);
    return { items, next: docs.length > size ? encodeCursor(items[items.length - 1]) : null };
}

// Videos first sent for review this month (US Eastern), inside `scope`
export async function countDeliveredThisMonth(scope = {}, now = new Date()) {
    await dbConnect();
    return VideoRequest.countDocuments({ ...scope, firstDeliveredAt: { $gte: monthStart(now) }, status: { $ne: "cancelled" } });
}

// ---------- customer ----------

// Open videos and cancelled ones from the last 30 days. Delivered ones come from listDeliveredHistory.
export async function listClientVideos(user, now = new Date()) {
    await dbConnect();
    await autoDeliver({ clientId: String(user.id) }, now);
    return VideoRequest.find(currentFilter({ clientId: String(user.id) }, now, { delivered: false })).sort({ createdAt: -1 }).limit(500).lean();
}

export function deliveredThisMonth(videos, now = new Date()) {
    const start = monthStart(now);
    return videos.filter((v) => v.firstDeliveredAt && new Date(v.firstDeliveredAt) >= start && v.status !== "cancelled").length;
}

// Validates the form. One request = `count` videos of one format (each gets its own card).
export function parseRequest(input = {}) {
    const title = text(input.title, TITLE_MAX + 1);
    if (!title) throw new VideoError(400, "Give the request a title.");
    if (title.length > TITLE_MAX) throw new VideoError(400, `Keep the title under ${TITLE_MAX} characters.`);
    const format = String(input.format || "");
    if (!FORMAT_IDS.includes(format)) throw new VideoError(400, "Choose a video type.");
    const count = Number(input.count ?? 1);
    if (!Number.isInteger(count) || count < 1 || count > MAX_VIDEOS_PER_REQUEST) throw new VideoError(400, `You can request 1 to ${MAX_VIDEOS_PER_REQUEST} videos at a time.`);
    const brief = text(input.brief, BRIEF_MAX + 1);
    if (brief.length > BRIEF_MAX) throw new VideoError(400, `Keep the brief under ${BRIEF_MAX} characters.`);
    return {
        title,
        format,
        count,
        brief,
        footageLink: cleanLink(input.footageLink, { required: true, label: "Footage link" }),
        referenceLink: cleanLink(input.referenceLink, { label: "Reference link" }),
    };
}

export async function createVideoRequest(user, input, now = new Date()) {
    const data = parseRequest(input);
    await dbConnect();

    const onboarding = await Onboarding.findOne({ userId: String(user.id) }).select("_id").lean();
    if (!onboarding) throw new VideoError(403, "Finish onboarding first, so your editor knows your style.");

    const access = await getClientAccess(user, now);
    if (!access.canRequest) throw new VideoError(403, access.status === "package_used" ? "Your package is used up. Buy another pack to request more videos." : "Choose a plan to request videos.");
    const source = pickSource(access, data.format);
    if (!source) throw new VideoError(403, `${formatLabel(data.format)} isn't included in your plan.`);
    if (source.kind === "package" && data.count > source.remaining) {
        throw new VideoError(403, `Your ${source.name} has ${source.remaining} video${source.remaining === 1 ? "" : "s"} left.`);
    }

    const open = await VideoRequest.countDocuments({ clientId: String(user.id), status: { $in: OPEN_VIDEO_STATUSES } });
    if (open + data.count > MAX_OPEN_VIDEOS) throw new VideoError(429, "You have a lot of videos in progress. Approve a few, then send the next request.");

    // The client's editor, if one is assigned and still active
    const client = await findUser(user.id);
    let editor = client?.editorId ? await findUser(client.editorId) : null;
    if (editor && (editor.role !== "editor" || editor.blocked)) editor = null;

    const batchId = crypto.randomUUID();
    const dueAt = defaultDueAt(source, data.format, now);
    const docs = Array.from({ length: data.count }, (_, i) => ({
        batchId,
        clientId: String(user.id),
        clientEmail: String(user.email).toLowerCase(),
        clientName: client?.name || user.name || "",
        editorId: editor ? String(editor._id) : null,
        editorName: editor?.name || "",
        title: data.count > 1 ? `${data.title} #${i + 1}` : data.title,
        format: data.format,
        brief: data.brief,
        footageLink: data.footageLink,
        referenceLink: data.referenceLink,
        status: "queued",
        dueAt,
        planRef: { kind: source.kind, id: source.id, planId: source.planId || "", name: source.name },
        events: [{ at: now, type: "created", by: String(user.id), text: "Requested" }],
    }));
    const created = await VideoRequest.insertMany(docs);

    const who = client?.name || user.email;
    await logActivity("request", `${who} requested ${data.count === 1 ? `"${data.title}"` : `${data.count} videos ("${data.title}")`}`, { clientId: String(user.id), editorId: editor ? String(editor._id) : null });

    const videos = created.map((v) => ({ title: v.title, format: v.format, dueAt: v.dueAt }));
    const clientInfo = { name: who, email: user.email };
    sendLater([
        { to: user.email, ...mails.requestReceivedEmail({ name: client?.name || user.name, videos, url: dashboardUrl() }) },
        editor && { to: editor.email, ...mails.newWorkEmail({ name: editor.name, client: clientInfo, videos, url: editorUrl() }) },
        { to: teamInbox(), ...mails.teamNewRequestEmail({ client: clientInfo, videos, editorName: editor?.name || "", url: productionUrl() }) },
    ]);

    return created.map((v) => v.toObject());
}

const getOwned = async (id, filter) => {
    const _id = toObjectId(id);
    if (!_id) throw new VideoError(404, "Video not found.");
    const video = await VideoRequest.findOne({ _id, ...filter }).lean();
    if (!video) throw new VideoError(404, "Video not found.");
    return video;
};

// Customer steps: approve, ask for changes, or cancel a video nobody has started
export async function clientAction(user, id, action, input = {}, now = new Date()) {
    await dbConnect();
    const clientId = String(user.id);
    await autoDeliver({ clientId });
    const video = await getOwned(id, { clientId });

    if (action === "approve") {
        const updated = await VideoRequest.findOneAndUpdate(
            { _id: video._id, clientId, status: "review" },
            { $set: { status: "delivered", deliveredAt: now }, $push: { events: { at: now, type: "approved", by: clientId, text: "Approved" } } },
            { new: true }
        ).lean();
        if (!updated) throw new VideoError(409, "This video can't be approved right now.");
        await logActivity("approved", `${video.clientName || video.clientEmail} approved "${video.title}"`, { videoId: video._id, clientId, editorId: video.editorId });
        return updated;
    }

    const isTest = video.planRef?.kind === "test";

    if (action === "changes") {
        if (isTest && (video.changeRequests?.length || 0) >= TEST_EDIT.revisions) {
            throw new VideoError(409, "Your test edit includes 1 revision, and it's been used. Approve it or ask for a refund.");
        }
        const note = text(input.note, NOTE_MAX + 1);
        if (!note) throw new VideoError(400, "Tell your editor what to change.");
        if (note.length > NOTE_MAX) throw new VideoError(400, `Keep the note under ${NOTE_MAX} characters.`);
        const updated = await VideoRequest.findOneAndUpdate(
            { _id: video._id, clientId, status: "review" },
            { $set: { status: "changes", reviewAt: null }, $push: { changeRequests: { note, at: now }, events: { at: now, type: "changes", by: clientId, text: "Changes requested" } } },
            { new: true }
        ).lean();
        if (!updated) throw new VideoError(409, "Changes can only be requested while the video is in review.");
        await logActivity("changes", `${video.clientName || video.clientEmail} asked for changes on "${video.title}"`, { videoId: video._id, clientId, editorId: video.editorId });
        const editor = video.editorId ? await findUser(video.editorId) : null;
        if (editor && !editor.blocked) {
            sendLater([{ to: editor.email, ...mails.changesRequestedEmail({ name: editor.name, client: { name: video.clientName, email: video.clientEmail }, video, note, url: editorUrl() }) }]);
        }
        return updated;
    }

    if (action === "refund") return requestTestRefund(user, video, input, now);

    if (action === "cancel") {
        if (isTest) throw new VideoError(409, "A paid test edit can't be cancelled. Once it's ready you can ask for a refund.");
        const updated = await VideoRequest.findOneAndUpdate(
            { _id: video._id, clientId, status: "queued", counted: false },
            { $set: { status: "cancelled", cancelledAt: now }, $push: { events: { at: now, type: "cancelled", by: clientId, text: "Cancelled by the client" } } },
            { new: true }
        ).lean();
        if (!updated) throw new VideoError(409, "Only videos that haven't been started can be cancelled.");
        await logActivity("cancelled", `${video.clientName || video.clientEmail} cancelled "${video.title}"`, { videoId: video._id, clientId, editorId: video.editorId });
        return updated;
    }

    throw new VideoError(400, "Unknown action.");
}

// "Not for me": the client asks for their $15 back. Only for a test edit that's been delivered for review and not
// approved yet. The video counts as delivered (they keep it) and the admin refunds by hand from Payment requests.
async function requestTestRefund(user, video, input, now) {
    if (video.planRef?.kind !== "test") throw new VideoError(400, "Only the $15 test edit can be refunded here.");
    if (video.refund) throw new VideoError(409, "You've already asked for a refund.");
    if (!video.firstDeliveredAt || !["review", "changes"].includes(video.status)) {
        throw new VideoError(409, video.status === "delivered" ? "This test edit was approved, so it can't be refunded." : "You can ask for a refund once your test edit is ready.");
    }
    // The money-back guarantee: within 3 days of the first delivery. Still approved and paid back by hand.
    if (now.getTime() > refundDeadline(video.firstDeliveredAt).getTime()) {
        throw new VideoError(409, `The ${TEST_EDIT.refundDays}-day refund window has passed. Message us if something's wrong.`);
    }
    const method = String(input.method || "");
    if (!REFUND_METHOD_IDS.includes(method)) throw new VideoError(400, "Choose how we should send your refund.");
    const details = text(input.details, REFUND_DETAILS_MAX + 1);
    if (!details) throw new VideoError(400, "Tell us where to send the refund.");
    if (details.length > REFUND_DETAILS_MAX) throw new VideoError(400, `Keep the payment details under ${REFUND_DETAILS_MAX} characters.`);
    const reason = text(input.reason, REFUND_REASON_MAX + 1);
    if (reason.length > REFUND_REASON_MAX) throw new VideoError(400, `Keep the reason under ${REFUND_REASON_MAX} characters.`);

    // The order first (only one refund per order), then the video; if the video changed meanwhile, the order is put back
    const orderId = toObjectId(video.planRef.id);
    const order = orderId
        ? await PaymentRequest.findOneAndUpdate(
              { _id: orderId, itemType: "test", status: "paid", refund: { $exists: false } },
              { $set: { refund: { status: "requested", method, details, reason, requestedAt: now, refundedAt: null } } },
              { new: true }
          ).lean()
        : null;
    if (!order) throw new VideoError(409, "This test edit can't be refunded right now. Message us and we'll sort it out.");

    // Its $15 already came off a plan or pack (the ads page credit): it can't also be refunded. Checked after the refund
    // is recorded, so a checkout running at the same moment either sees the refund (no credit) or is seen here.
    if (order.invoiceNumber && (await PaymentRequest.exists({ creditFrom: order.invoiceNumber, creditApplied: { $gt: 0 }, status: { $ne: "cancelled" } }))) {
        await PaymentRequest.updateOne({ _id: order._id, "refund.status": "requested" }, { $unset: { refund: "" } });
        throw new VideoError(409, "Your $15 was already taken off your plan as a credit, so it can't be refunded too. Message us if something's wrong.");
    }

    const updated = await VideoRequest.findOneAndUpdate(
        { _id: video._id, clientId: String(user.id), status: { $in: ["review", "changes"] }, refund: { $in: ["", null] } },
        {
            $set: { status: "delivered", deliveredAt: now, reviewAt: null, refund: "requested" },
            $push: { events: { at: now, type: "refund", by: String(user.id), text: "Refund requested" } },
        },
        { new: true }
    ).lean();
    if (!updated) {
        await PaymentRequest.updateOne({ _id: order._id, "refund.status": "requested" }, { $unset: { refund: "" } });
        throw new VideoError(409, "This video just changed. Refresh and try again.");
    }

    const who = video.clientName || video.clientEmail;
    await logActivity("refund", `${who} asked for a refund of their $15 test edit`, { videoId: video._id, clientId: video.clientId, editorId: video.editorId });
    sendLater([
        { to: teamInbox(), replyTo: video.clientEmail, ...mails.teamRefundRequestedEmail({ client: { name: video.clientName, email: video.clientEmail }, video, method: refundMethodLabel(method), reason, invoice: order.invoiceNumber, url: `${appOrigin()}/admin/payment-requests?request=${order._id}` }) },
    ]);
    return updated;
}

// ---------- package counter ----------

// "+1 delivered" on the package, once per video
async function countDelivery(video) {
    const res = await VideoRequest.updateOne({ _id: video._id, counted: false }, { $set: { counted: true } });
    if (res.modifiedCount && video.planRef?.kind === "package" && ObjectId.isValid(video.planRef.id)) {
        await PaymentRequest.updateOne({ _id: video.planRef.id }, { $inc: { videosDelivered: 1 } });
    }
}

async function uncountDelivery(video) {
    const res = await VideoRequest.updateOne({ _id: video._id, counted: true }, { $set: { counted: false } });
    if (res.modifiedCount && video.planRef?.kind === "package" && ObjectId.isValid(video.planRef.id)) {
        await PaymentRequest.updateOne({ _id: video.planRef.id, videosDelivered: { $gt: 0 } }, { $inc: { videosDelivered: -1 } });
    }
}

// ---------- editor ----------

// Open videos plus the last 14 days of delivered ones (older ones: listDeliveredHistory)
export async function listEditorVideos(editorId, now = new Date()) {
    await dbConnect();
    await autoDeliver({ editorId: String(editorId) }, now);
    return VideoRequest.find(currentFilter({ editorId: String(editorId) }, now, { cancelled: false })).sort({ dueAt: 1 }).limit(1000).lean();
}

// Why a step can't run on this video right now (409), from its current status
function blockedMessage(video, action) {
    if (video.status === "cancelled") return "This video was cancelled. Restore it first.";
    if (video.status === "delivered") return "This video is already delivered.";
    if (action === "start") return "This video is already in progress.";
    return "This video was already sent for review.";
}

// The video workflow shared by editors and the admin: start, deliver (send a link for review: "+1 delivered") and undo
// the last delivery. `actor`: { by, name, scope, admin }. An editor only reaches videos assigned to them
// (scope { editorId }); the admin reaches every video, assigned or not (scope {}), and its steps are logged as the team's.
async function runWorkflow(actor, id, action, input, now) {
    await dbConnect();
    const { by, scope, admin } = actor;
    const who = admin ? `${actor.name || "Admin"} (admin)` : actor.name || "Editor";
    const video = await getOwned(id, scope);
    const ids = { videoId: video._id, clientId: video.clientId, editorId: video.editorId || (admin ? null : by) };

    if (action === "start") {
        const updated = await VideoRequest.findOneAndUpdate(
            { _id: video._id, ...scope, status: { $in: ["queued", "changes"] } },
            { $set: { status: "editing", startedAt: video.startedAt || now }, $push: { events: { at: now, type: "editing", by, text: admin ? "Editing started by the team" : "Editing started" } } },
            { new: true }
        ).lean();
        if (!updated) throw new VideoError(409, blockedMessage(video, action));
        if (!video.startedAt) {
            await logActivity("editing", `${who} started "${video.title}"`, ids);
            sendLater([{ to: video.clientEmail, ...mails.editingStartedEmail({ name: video.clientName, video: updated, url: dashboardUrl() }) }]);
        }
        return updated;
    }

    if (action === "deliver") {
        const link = cleanLink(input.link, { required: true, label: "Video link" });
        const note = text(input.note, NOTE_MAX);
        const n = (video.versions?.length || 0) + 1;
        const updated = await VideoRequest.findOneAndUpdate(
            { _id: video._id, ...scope, status: { $in: ["queued", "editing", "changes"] } },
            {
                $set: { status: "review", reviewAt: now, startedAt: video.startedAt || now, firstDeliveredAt: video.firstDeliveredAt || now },
                $push: { versions: { link, note, at: now, by }, events: { at: now, type: "review", by, text: `Version ${n} sent for review${admin ? " by the team" : ""}` } },
            },
            { new: true }
        ).lean();
        if (!updated) throw new VideoError(409, blockedMessage(video, action));
        await countDelivery(updated);
        const updatedVersion = updated.versions.length > 1;
        await logActivity("delivered", `${who} delivered "${video.title}"${updatedVersion ? ` (v${updated.versions.length})` : ""}`, ids);
        sendLater([{ to: video.clientEmail, ...mails.readyForReviewEmail({ name: video.clientName, video: updated, link, note, updated: updatedVersion, url: dashboardUrl() }) }]);
        return updated;
    }

    if (action === "undo") {
        if (!canUndoDelivery(video)) throw new VideoError(409, "This delivery can't be undone anymore.");
        const firstVersion = (video.versions?.length || 0) <= 1;
        const updated = await VideoRequest.findOneAndUpdate(
            // Only while the client hasn't acted and nothing else happened since the delivery
            { _id: video._id, ...scope, status: "review", "events.type": "review", [`versions.${video.versions.length - 1}`]: { $exists: true }, [`versions.${video.versions.length}`]: { $exists: false } },
            {
                $set: { status: firstVersion ? "editing" : "changes", reviewAt: null, ...(firstVersion ? { firstDeliveredAt: null } : {}) },
                $pop: { versions: 1 },
            },
            { new: true }
        ).lean();
        if (!updated) throw new VideoError(409, "This delivery can't be undone anymore.");
        await VideoRequest.updateOne({ _id: video._id }, { $push: { events: { at: now, type: "undo", by, text: admin ? "Delivery undone by the team" : "Delivery undone" } } });
        if (firstVersion) await uncountDelivery(updated);
        await logActivity("undo", `${who} undid the delivery of "${video.title}"`, ids);
        return { ...updated, counted: firstVersion ? false : updated.counted };
    }

    throw new VideoError(400, "Unknown action.");
}

// Editor steps on a video assigned to them
export async function editorAction(editorUser, id, action, input = {}, now = new Date()) {
    const editorId = String(editorUser.id);
    return runWorkflow({ by: editorId, name: editorUser.name, scope: { editorId }, admin: false }, id, action, input, now);
}

// The admin works any video like its editor (assigned or not): start, deliver, undo. Plus two team-only steps:
// "unstart" (editing → queued, only before anything was delivered) and "complete" (mark a video in review as delivered,
// as if the client approved). Counts, emails and the $15 refund window come from the same code as the editor's.
export async function adminVideoAction(adminUser, id, action, input = {}, now = new Date()) {
    const actor = { by: "admin", name: adminUser?.name || "", scope: {}, admin: true };
    if (["start", "deliver"].includes(action)) return runWorkflow(actor, id, action, input, now);
    await dbConnect();
    const video = await getOwned(id, {});
    const who = `${actor.name || "Admin"} (admin)`;
    const ids = { videoId: video._id, clientId: video.clientId, editorId: video.editorId || null };

    if (action === "undo") {
        if (video.status === "review") return runWorkflow(actor, id, action, input, now);
        // Started by mistake: back to the queue. Never after a delivery (that's the review undo above).
        if (video.status !== "editing" || video.versions?.length) throw new VideoError(409, "Only a delivery in review, or a started video that was never delivered, can be undone.");
        const updated = await VideoRequest.findOneAndUpdate(
            { _id: video._id, status: "editing", "versions.0": { $exists: false } },
            { $set: { status: "queued" }, $push: { events: { at: now, type: "unstarted", by: "admin", text: "Moved back to the queue by the team" } } },
            { new: true }
        ).lean();
        if (!updated) throw new VideoError(409, "This video just changed. Refresh and try again.");
        await logActivity("undo", `${who} moved "${video.title}" back to the queue`, ids);
        return updated;
    }

    if (action === "complete") {
        if (video.status !== "review") throw new VideoError(409, video.status === "delivered" ? "This video is already delivered." : "Only a video in review can be marked delivered. Deliver a version first.");
        const updated = await VideoRequest.findOneAndUpdate(
            { _id: video._id, status: "review" },
            { $set: { status: "delivered", deliveredAt: now }, $push: { events: { at: now, type: "approved", by: "admin", text: "Marked delivered by the team" } } },
            { new: true }
        ).lean();
        if (!updated) throw new VideoError(409, "This video just changed. Refresh and try again.");
        await logActivity("approved", `${who} marked "${video.title}" as delivered`, ids);
        return updated;
    }

    throw new VideoError(400, "Unknown action.");
}

// ---------- admin ----------

// Admin edits: due date, editor, cancel or restore
export async function adminUpdateVideo(id, input = {}, now = new Date()) {
    await dbConnect();
    const video = await getOwned(id, {});
    const set = {};
    const events = [];

    if (input.dueAt !== undefined) {
        const due = new Date(input.dueAt);
        if (Number.isNaN(due.getTime())) throw new VideoError(400, "Pick a valid due date.");
        set.dueAt = due;
        events.push({ at: now, type: "due", by: "admin", text: "Due date changed" });
    }

    if (input.editorId !== undefined) {
        if (input.editorId === null || input.editorId === "") {
            set.editorId = null;
            set.editorName = "";
        } else {
            const editor = await findUser(input.editorId);
            if (!editor || editor.role !== "editor" || editor.blocked) throw new VideoError(400, "Pick an active editor.");
            set.editorId = String(editor._id);
            set.editorName = editor.name || editor.email;
        }
        events.push({ at: now, type: "editor", by: "admin", text: set.editorId ? `Assigned to ${set.editorName}` : "Editor removed" });
    }

    if (input.status === "cancelled") {
        if (!OPEN_VIDEO_STATUSES.includes(video.status)) throw new VideoError(409, "Only unfinished videos can be cancelled.");
        set.status = "cancelled";
        set.cancelledAt = now;
        events.push({ at: now, type: "cancelled", by: "admin", text: "Cancelled by the team" });
    } else if (input.status === "queued") {
        if (video.status !== "cancelled") throw new VideoError(409, "Only cancelled videos can be restored.");
        set.status = "queued";
        set.cancelledAt = null;
        events.push({ at: now, type: "restored", by: "admin", text: "Restored by the team" });
    } else if (input.status !== undefined) {
        throw new VideoError(400, "Unknown status.");
    }

    if (!events.length) throw new VideoError(400, "Nothing to change.");
    const updated = await VideoRequest.findOneAndUpdate({ _id: video._id, status: video.status }, { $set: set, $push: { events: { $each: events } } }, { new: true }).lean();
    if (!updated) throw new VideoError(409, "This video just changed. Refresh and try again.");

    // A cancelled video gives its package slot back; a restored one that was delivered before takes it again
    if (set.status === "cancelled" && video.counted) await uncountDelivery(updated);
    if (set.status === "queued" && video.firstDeliveredAt) await countDelivery(updated);

    if (set.editorId && set.editorId !== video.editorId && OPEN_VIDEO_STATUSES.includes(updated.status)) {
        const editor = await findUser(set.editorId);
        sendLater([editor && { to: editor.email, ...mails.newWorkEmail({ name: editor.name, client: { name: video.clientName, email: video.clientEmail }, videos: [updated], url: editorUrl() }) }]);
    }
    if (set.status) await logActivity(set.status === "cancelled" ? "cancelled" : "restored", `The team ${set.status === "cancelled" ? "cancelled" : "restored"} "${video.title}"`, { videoId: video._id, clientId: video.clientId, editorId: updated.editorId });
    return updated;
}
