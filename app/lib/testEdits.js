// $15 test edit (server only). A new client orders it from the dashboard; it lands in admin → Payment requests like
// any order (payment link, then Paid). Marking it Paid creates the video in Production (no editor: the admin picks
// one), due 24 hours later. The client gets 1 revision, can approve it or ask for a manual refund, and an approved
// test edit takes $15 off their first plan or package. The steps on the video itself live in videos.js.
import crypto from "node:crypto";
import { after } from "next/server";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import VideoRequest from "@/app/models/VideoRequest";
import Subscription from "@/app/models/Subscription";
import { BillingError, nextInvoiceNumber } from "@/app/lib/billing";
import { BRIEF_MAX, TITLE_MAX, VideoError, cleanLink, clientVideo, logActivity, sendLater } from "@/app/lib/videos";
import { validateCustomer } from "@/app/lib/checkout";
import { sendMail, teamInbox } from "@/app/lib/mailer";
import { appOrigin } from "@/app/lib/appUrl";
import { TEST_EDIT, TEST_EDIT_CREDIT, refundMethodLabel } from "@/app/lib/testEdit";
import * as mails from "@/app/lib/videoEmails";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const testEditUrl = () => `${appOrigin()}/dashboard/test-edit`;
const orderUrl = (id) => `${appOrigin()}/admin/payment-requests?request=${id}`;

const ownedBy = (user) => ({ $or: [{ userId: String(user.id) }, { email: String(user.email).toLowerCase() }] });
const text = (value, max) => String(value ?? "").trim().slice(0, max);
const videoOf = (orderId) => ({ "planRef.kind": "test", "planRef.id": String(orderId), status: { $ne: "cancelled" } });

// Ever paid for a subscription or package (renewals included): the test edit is only for new clients
async function hasPurchased(user) {
    const owner = ownedBy(user);
    const [paid, sub] = await Promise.all([
        PaymentRequest.exists({ ...owner, itemType: { $in: ["subscription", "package"] }, status: "paid" }),
        Subscription.exists(owner),
    ]);
    return Boolean(paid || sub);
}

// The client's test edit order: the latest one that wasn't cancelled
const latestOrder = (user) => PaymentRequest.findOne({ ...ownedBy(user), itemType: "test", status: { $ne: "cancelled" } }).sort({ createdAt: -1 }).lean();

// What the client sees of their order (never the payout details they gave for a refund)
const orderShape = (o) =>
    o && {
        id: String(o._id),
        status: o.status,
        invoiceNumber: o.invoiceNumber || "",
        total: o.total,
        // Only a link the team actually sent, and only while it's still waiting for payment
        paymentLink: o.status === "link_sent" ? o.paymentLink || "" : "",
        createdAt: o.createdAt,
        paidAt: o.paidAt,
        title: o.testEdit?.title || "",
        refund: o.refund ? { status: o.refund.status, method: refundMethodLabel(o.refund.method), requestedAt: o.refund.requestedAt, refundedAt: o.refund.refundedAt } : null,
    };

// $15 off: only after an approved (or auto-approved) test edit that wasn't refunded, and only on the first plan or
// package. An order that already carries the credit uses it up until it's cancelled.
export async function testCreditFor(user) {
    if (!user?.id && !user?.email) return 0;
    await dbConnect();
    const owner = ownedBy(user);
    const [purchased, used, test] = await Promise.all([
        hasPurchased(user),
        PaymentRequest.exists({ ...owner, creditApplied: { $gt: 0 }, status: { $ne: "cancelled" } }),
        PaymentRequest.findOne({ ...owner, itemType: "test", status: "paid", refund: { $exists: false } }).sort({ paidAt: -1 }).select("_id").lean(),
    ]);
    if (purchased || used || !test) return 0;
    const approved = await VideoRequest.exists({ "planRef.kind": "test", "planRef.id": String(test._id), status: "delivered", refund: { $in: ["", null] } });
    return approved ? TEST_EDIT_CREDIT : 0;
}

// Everything the test edit page and the dashboard card need
export async function getTestEdit(user) {
    await dbConnect();
    const [order, purchased] = await Promise.all([latestOrder(user), hasPurchased(user)]);
    const video = order?.status === "paid" ? await VideoRequest.findOne(videoOf(order._id)).sort({ createdAt: -1 }).lean() : null;
    const credit = video?.status === "delivered" ? await testCreditFor(user) : 0;
    return {
        // Can order one now: never bought a plan or package, and no test edit yet (a cancelled unpaid one doesn't count)
        eligible: !purchased && !order,
        purchased,
        order: orderShape(order),
        video: video ? clientVideo(video) : null,
        credit,
        price: TEST_EDIT.price,
    };
}

// "Pay $15 and send clip": saves the order for the admin to send a payment link. No video exists until it's paid.
export async function createTestEditOrder(user, input = {}, now = new Date()) {
    await dbConnect();
    if (await hasPurchased(user)) throw new VideoError(403, "The $15 test edit is for new clients. Your plan's videos are on My videos.");
    if (await latestOrder(user)) throw new VideoError(409, "You already have a test edit. Refresh the page to see it.");

    const title = text(input.title, TITLE_MAX + 1);
    if (title.length > TITLE_MAX) throw new VideoError(400, `Keep the title under ${TITLE_MAX} characters.`);
    const footageLink = cleanLink(input.footageLink, { required: true, label: "Footage link" });
    const brief = text(input.brief, BRIEF_MAX + 1);
    if (!brief) throw new VideoError(400, "Tell us what the edit should do.");
    if (brief.length > BRIEF_MAX) throw new VideoError(400, `Keep the brief under ${BRIEF_MAX} characters.`);
    const referenceLink = cleanLink(input.referenceLink, { label: "Reference link" });

    // Same name / phone rules as checkout (a one-word name has no last name: "-" is how orders store that)
    const [first, ...rest] = String(user.name || "").trim().split(/\s+/);
    const { data, errors } = validateCustomer({ firstName: first || "Client", lastName: rest.join(" ") || "-", email: user.email, phone: input.phone });
    if (errors.phone) throw new VideoError(400, errors.phone);
    if (errors.email) throw new VideoError(400, "Your account email can't be used for an order. Message us and we'll help.");

    const order = await PaymentRequest.create({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        userId: String(user.id),
        invoiceNumber: await nextInvoiceNumber(),
        itemType: "test",
        itemId: TEST_EDIT.itemId,
        itemName: TEST_EDIT.name,
        periodId: null,
        periodLabel: "One-time",
        billingCycle: "One-time payment",
        months: null,
        basePrice: TEST_EDIT.price,
        discountPercent: 0,
        unitPrice: TEST_EDIT.price,
        total: TEST_EDIT.price,
        testEdit: { title, footageLink, brief, referenceLink },
    });

    // Two orders at once (double click, two tabs): the earlier one wins, this one is removed
    const open = await PaymentRequest.find({ ...ownedBy(user), itemType: "test", status: { $ne: "cancelled" } }).sort({ createdAt: 1, _id: 1 }).select("_id").lean();
    if (open.length > 1 && String(open[0]._id) !== String(order._id)) {
        await PaymentRequest.deleteOne({ _id: order._id });
        throw new VideoError(409, "You already have a test edit. Refresh the page to see it.");
    }

    const client = { name: user.name || "", email: data.email };
    await logActivity("request", `${client.name || client.email} ordered a $15 test edit`, { clientId: String(user.id) });
    // Admin inbox only. The order is saved either way; a failed email leaves emailSent false (flagged in the panel).
    const notify = async () => {
        try {
            await sendMail({ to: teamInbox(), replyTo: data.email, ...mails.teamTestEditOrderEmail({ client, order, url: orderUrl(order._id) }) });
            await PaymentRequest.updateOne({ _id: order._id }, { $set: { emailSent: true } });
        } catch (err) {
            console.error("Test edit: admin email failed:", err);
        }
    };
    try {
        after(notify);
    } catch {
        await notify();
    }
    return orderShape(order.toObject());
}

// The client changed their mind before paying
export async function cancelTestEditOrder(user, now = new Date()) {
    await dbConnect();
    const order = await PaymentRequest.findOneAndUpdate(
        { ...ownedBy(user), itemType: "test", status: { $in: ["new", "link_sent"] } },
        { $set: { status: "cancelled", read: false } },
        { new: true, sort: { createdAt: -1 } }
    ).lean();
    if (!order) throw new VideoError(409, "This order can't be cancelled anymore. If you've paid, it's already with our team.");
    await logActivity("cancelled", `${user.name || user.email} cancelled their unpaid $15 test edit`, { clientId: String(user.id) });
    return orderShape(order);
}

// ---------- admin ----------

// Marked Paid: the video goes to Production with no editor (the admin picks one), due 24 hours from now.
// Safe to call twice: an order already has at most one live video.
export async function activateTestEdit(orderId, now = new Date()) {
    await dbConnect();
    const order = await PaymentRequest.findOne({ _id: orderId, itemType: "test", status: "paid" });
    if (!order) return null;
    const existing = await VideoRequest.findOne(videoOf(order._id)).lean();
    if (existing) return existing;
    if (!order.userId) throw new BillingError("This test edit has no dashboard account linked, so its video couldn't be created.", 409);

    const t = order.testEdit || {};
    const name = `${order.firstName} ${order.lastName === "-" ? "" : order.lastName}`.trim();
    const video = await VideoRequest.create({
        batchId: crypto.randomUUID(),
        clientId: String(order.userId),
        clientEmail: order.email,
        clientName: name,
        editorId: null,
        editorName: "",
        title: t.title || "Test edit",
        format: TEST_EDIT.format,
        brief: t.brief || "",
        footageLink: t.footageLink,
        referenceLink: t.referenceLink || "",
        status: "queued",
        dueAt: new Date((order.paidAt || now).getTime() + TEST_EDIT.dueHours * HOUR_MS),
        planRef: { kind: "test", id: String(order._id), planId: TEST_EDIT.itemId, name: TEST_EDIT.name },
        events: [{ at: now, type: "request", by: "admin", text: `$15 test edit paid (${order.invoiceNumber || "invoice"})` }],
    });
    order.videoId = video._id;
    await order.save();

    await logActivity("request", `${name || order.email} paid for a $15 test edit: pick an editor`, { videoId: video._id, clientId: String(order.userId) });
    sendLater([{ to: order.email, ...mails.testEditPaidEmail({ name, video, url: testEditUrl() }) }]);
    return video.toObject();
}

// Before a Paid test edit is moved back: its video is cancelled if nobody has worked on it yet; otherwise nothing changes
export async function revertTestEdit(orderId, now = new Date()) {
    await dbConnect();
    const order = await PaymentRequest.findById(orderId).select("itemType refund").lean();
    if (!order || order.itemType !== "test") return;
    if (order.refund) throw new BillingError("This test edit has a refund on it, so its payment can't be reversed.", 409);
    const video = await VideoRequest.findOne(videoOf(orderId)).lean();
    if (!video) return;
    const cancelled = await VideoRequest.updateOne(
        { _id: video._id, status: "queued", "versions.0": { $exists: false } },
        { $set: { status: "cancelled", cancelledAt: now }, $push: { events: { at: now, type: "cancelled", by: "admin", text: "Payment reversed" } } }
    );
    if (!cancelled.modifiedCount) {
        throw new BillingError("The test edit is already being worked on. Cancel the video in Production first if you need to reverse this payment.", 409);
    }
    await PaymentRequest.updateOne({ _id: orderId }, { $set: { videoId: null } });
}

// The team sent the $15 back: the client is told, and the payout details they gave are deleted
export async function markTestRefunded(orderId, now = new Date()) {
    await dbConnect();
    const order = await PaymentRequest.findOneAndUpdate(
        { _id: orderId, itemType: "test", "refund.status": "requested" },
        { $set: { "refund.status": "refunded", "refund.refundedAt": now }, $unset: { "refund.details": "" } },
        { new: true }
    ).lean();
    if (!order) throw new BillingError("There's no refund request waiting on this order.", 409);

    await VideoRequest.updateMany(
        { "planRef.kind": "test", "planRef.id": String(order._id), refund: "requested" },
        { $set: { refund: "refunded" }, $push: { events: { at: now, type: "refund", by: "admin", text: "Refunded" } } }
    );
    const name = `${order.firstName} ${order.lastName === "-" ? "" : order.lastName}`.trim();
    await logActivity("refund", `The team refunded ${name || order.email}'s $15 test edit`, { clientId: order.userId || null });
    sendLater([{ to: order.email, ...mails.testRefundSentEmail({ name, method: refundMethodLabel(order.refund?.method), url: testEditUrl() }) }]);
    return order;
}

// Admin dashboard: the last 30 days of test edits and how many became paying clients
export async function testEditStats(now = new Date()) {
    await dbConnect();
    const since = new Date(now.getTime() - 30 * DAY_MS);
    const orders = await PaymentRequest.find({ itemType: "test", createdAt: { $gte: since }, status: { $ne: "cancelled" } })
        .select("status userId email paidAt refund")
        .lean();
    const paid = orders.filter((o) => o.status === "paid");
    const ids = paid.map((o) => String(o._id));
    const videos = ids.length ? await VideoRequest.find({ "planRef.kind": "test", "planRef.id": { $in: ids }, status: { $ne: "cancelled" } }).select("status refund").lean() : [];

    // Became a client: paid for a plan or package after their test edit was paid
    let converted = 0;
    let revenue = 0;
    if (paid.length) {
        const emails = [...new Set(paid.map((o) => o.email))];
        const userIds = [...new Set(paid.map((o) => o.userId).filter(Boolean))];
        const later = await PaymentRequest.find({ itemType: { $in: ["subscription", "package"] }, status: "paid", $or: [{ email: { $in: emails } }, { userId: { $in: userIds } }] })
            .select("email userId paidAt total")
            .lean();
        for (const o of paid) {
            const theirs = later.filter((p) => (p.email === o.email || (o.userId && p.userId === o.userId)) && new Date(p.paidAt || 0) >= new Date(o.paidAt || 0));
            if (theirs.length) {
                converted += 1;
                revenue += theirs.reduce((sum, p) => sum + (p.total || 0), 0);
            }
        }
    }

    return {
        ordered: orders.length,
        paid: paid.length,
        delivered: videos.filter((v) => v.status === "delivered" && !v.refund).length,
        refunded: paid.filter((o) => o.refund).length,
        converted,
        conversionPct: paid.length ? Math.round((converted / paid.length) * 100) : 0,
        revenue,
    };
}
