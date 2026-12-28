// Billing on the server: invoice numbers, turning a paid request into a subscription (or extending
// one), undoing that, renewals and the admin's subscription actions. Server only.
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import PaymentRequest, { INDEX_NAMES, OPEN_STATUSES, isDuplicateKey } from "@/app/models/PaymentRequest";
import Subscription from "@/app/models/Subscription";
import Counter from "@/app/models/Counter";
import VideoRequest from "@/app/models/VideoRequest";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { resolveCheckoutItem } from "@/app/lib/checkout";
import { addDays, firstPeriod, formatDay, pendingChangeFor, pendingChangeKey, renewalPeriod, samePlan, subscriptionSnapshot } from "@/app/lib/subscriptions";
import { BILLING_PERIODS, PLAN_TIERS } from "@/app/lib/pricingPlans";
import { ADS_SOURCE, adsRenewalCatalog, adsTierOf, planFamily } from "@/app/lib/adsPlans";
import { sendMail, teamInbox } from "@/app/lib/mailer";
import { buildRenewedEmail, buildRenewalRequestEmail } from "@/app/lib/subscriptionEmails";
import { appOrigin, loginUrl } from "@/app/lib/appUrl";
import { buildOrderConfirmationEmail } from "@/app/lib/accountEmails";

export class BillingError extends Error {
    constructor(message, status = 400) {
        super(message);
        this.status = status;
    }
}

/* ---------- Invoice numbers ---------- */

// One atomic $inc on a single counter document: every caller, on any server, gets a different number.
// The very first call creates the counter; if two servers create it at once, the loser retries once.
// (Gaps are fine: a number taken by an order that then fails to save is simply skipped.)
export async function nextInvoiceNumber() {
    await dbConnect();
    const bump = () => Counter.findOneAndUpdate({ _id: "invoice" }, { $inc: { seq: 1 } }, { upsert: true, new: true });
    let doc;
    try {
        doc = await bump();
    } catch (err) {
        if (err?.code !== 11000) throw err;
        doc = await bump();
    }
    return `AR-${String(doc.seq).padStart(5, "0")}`;
}

// Gives older requests (created before invoice numbers existed) a number, oldest first
export async function ensureInvoiceNumbers() {
    await dbConnect();
    const missing = await PaymentRequest.find({ $or: [{ invoiceNumber: null }, { invoiceNumber: { $exists: false } }] })
        .sort({ createdAt: 1 })
        .select("_id")
        .limit(200)
        .lean();
    for (const { _id } of missing) {
        // Only fills it if still empty, so two callers at once can't overwrite each other
        const number = await nextInvoiceNumber();
        await PaymentRequest.updateOne({ _id, $or: [{ invoiceNumber: null }, { invoiceNumber: { $exists: false } }] }, { $set: { invoiceNumber: number } });
    }
}

// Paid subscription requests from before subscriptions existed get theirs (start = the day they were paid)
export async function ensureSubscriptions() {
    await dbConnect();
    const pending = await PaymentRequest.find({ status: "paid", itemType: "subscription", subscriptionEffect: null }).select("_id").sort({ paidAt: 1 }).limit(100).lean();
    for (const { _id } of pending) {
        try {
            await applyPaid(_id);
        } catch (err) {
            console.error("Backfilling subscription failed for", String(_id), err);
        }
    }
}

// Before upcoming plans existed, "Change plan" overwrote the current plan right away, so a customer who paid
// for a month could show as Semi-Annual. For those subscriptions: the plan of the latest paid invoice becomes
// the current plan again and the admin's choice becomes the upcoming plan. Dates and payments are untouched.
// Runs once per subscription (legacyPlanChangeChecked), only for ones with an old "Plan changed to" event.
const LEGACY_CHANGE = /^Plan changed to .+ from the next renewal$/;

export async function migrateLegacyPlanChanges() {
    await dbConnect();
    const subs = await Subscription.find({ legacyPlanChangeChecked: { $ne: true }, "events.text": LEGACY_CHANGE }).limit(100).lean();
    for (const sub of subs) {
        try {
            const changedAt = [...sub.events].reverse().find((e) => LEGACY_CHANGE.test(e.text || ""))?.at || null;
            const lastPaid = await PaymentRequest.findOne({ _id: { $in: sub.requestIds || [] }, status: "paid" }).sort({ paidAt: -1, createdAt: -1 }).lean();
            const set = { legacyPlanChangeChecked: true };
            const push = {};
            // Nothing to fix when there's no paid invoice, a renewal was paid after the change (it set the plan
            // from that invoice), or the plans already match
            const paid = lastPaid && planFields(lastPaid);
            const renewedSince = lastPaid?.paidAt && changedAt && new Date(lastPaid.paidAt) > new Date(changedAt);
            if (paid && paid.planId && paid.planName && Number.isFinite(paid.unitPrice) && !renewedSince && !samePlan(sub, paid) && !sub.pendingChange) {
                Object.assign(set, paid, {
                    pendingChange: { planId: sub.planId, planName: sub.planName, periodId: sub.periodId, periodLabel: sub.periodLabel, months: sub.months, unitPrice: sub.unitPrice, requestedAt: changedAt || new Date() },
                });
                push.events = { at: new Date(), text: `Current plan set back to ${planLabel(paid)} (what was paid); ${planLabel(sub)} is now the upcoming plan` };
            }
            await Subscription.updateOne({ _id: sub._id, legacyPlanChangeChecked: { $ne: true } }, { $set: set, ...(push.events ? { $push: push } : {}) });
        } catch (err) {
            console.error("Legacy plan change migration failed for", String(sub._id), err);
        }
    }
}

// Run before reading billing data anywhere (cheap when there's nothing to fix)
export async function syncBilling() {
    await ensureInvoiceNumbers();
    await ensureSubscriptions();
    await migrateLegacyPlanChanges();
}

/* ---------- Live prices ---------- */

async function livePricing() {
    const event = await getActiveEvent();
    return { prices: event?.prices || null, discountPercent: event?.offer?.discountPercent || 0 };
}

// Every plan × period at today's price (used by the renewal pickers). family says which set a plan
// belongs to: "site" (/pricing) or "ads" (the ads page). A subscription only renews or changes within its family.
export async function renewalCatalog() {
    const opts = await livePricing();
    const site = PLAN_TIERS.flatMap((tier) =>
        BILLING_PERIODS.map((period) => {
            const item = resolveCheckoutItem({ plan: tier.id, period: period.id }, opts);
            return { planId: tier.id, planName: item.name, periodId: period.id, periodLabel: item.periodLabel, unitPrice: item.unitPrice, total: item.total, months: item.months, family: "site" };
        })
    );
    return [...site, ...adsRenewalCatalog()];
}

// A renewal or plan change has to stay in the subscription's own plan family
const assertSameFamily = (sub, item) => {
    if (planFamily(item.id) !== planFamily(sub.planId)) throw new BillingError("Choose a plan from this subscription's own plans");
};

/* ---------- Paid → subscription ---------- */

const planLabel = (p) => `${p.planName} (${p.periodLabel})`;

const planFields = (request) => ({
    planId: request.itemId,
    planName: request.itemName,
    periodId: request.periodId || "monthly",
    periodLabel: request.periodLabel || "Monthly",
    months: request.months || 1,
    unitPrice: request.unitPrice,
});

// Called when a request becomes Paid. Subscriptions start (or continue) from here; packages need nothing.
// Returns the subscription it touched, or null. `notify: false` skips the renewal email (used to put back a change).
export async function applyPaid(requestId, { notify = true } = {}) {
    await dbConnect();
    // Claim the request first so two calls at once can't both create a subscription
    const request = await PaymentRequest.findOneAndUpdate(
        { _id: requestId, status: "paid", itemType: "subscription", subscriptionEffect: null },
        { $set: { subscriptionEffect: { pending: true } } },
        { new: true }
    );
    if (!request) return null;

    try {
        return await applyClaimed(request, notify);
    } catch (err) {
        await PaymentRequest.updateOne({ _id: request._id }, { $set: { subscriptionEffect: null } });
        throw err;
    }
}

async function applyClaimed(request, notify = true) {
    const paidAt = request.paidAt || new Date();
    if (!request.invoiceNumber) request.invoiceNumber = await nextInvoiceNumber();
    let sub = request.kind === "renewal" && request.renewsSubscriptionId ? await Subscription.findById(request.renewsSubscriptionId) : null;
    let effect;

    if (sub) {
        const before = subscriptionSnapshot(sub);
        const paid = planFields(request);
        // Paid early: the new period follows the current one. Paid late (or after a cancel): starts when paid.
        const period = renewalPeriod(sub, paidAt, paid.months);
        // The plan that was paid for becomes the current plan. An upcoming change is used up when this renewal
        // paid for it; otherwise it stays for the next renewal (the period length always follows what was paid).
        const pending = sub.pendingChange;
        const consumed = samePlan(pending, paid);
        sub.set({
            ...paid,
            currentPeriodStart: period.start,
            currentPeriodEnd: period.end,
            billingAnchorDay: period.anchorDay,
            cancelAtPeriodEnd: false,
            cancelledAt: null,
            ...(consumed ? { pendingChange: null } : {}),
        });
        if (!sub.userId && request.userId) sub.userId = request.userId;
        sub.requestIds.push(request._id);
        sub.events.push({ text: `Renewed with ${request.invoiceNumber || "invoice"}: active until ${formatDay(sub.currentPeriodEnd)}` });
        if (consumed) sub.events.push({ text: `Plan change to ${planLabel(paid)} took effect` });
        else if (pending) sub.events.push({ text: `Upcoming change to ${planLabel(pending)} kept: this renewal paid for ${planLabel(paid)}` });
        await sub.save();
        effect = { subscriptionId: sub._id, created: false, before, afterEnd: sub.currentPeriodEnd, afterPendingKey: pendingChangeKey(sub.pendingChange) };
    } else {
        const period = firstPeriod(paidAt, request.months || 1);
        sub = await Subscription.create({
            userId: request.userId || null,
            email: request.email,
            customerName: `${request.firstName} ${request.lastName}`.trim(),
            ...planFields(request),
            startedAt: paidAt,
            currentPeriodStart: period.start,
            currentPeriodEnd: period.end,
            billingAnchorDay: period.anchorDay,
            requestIds: [request._id],
            events: [{ text: `Started with ${request.invoiceNumber || "invoice"}: active until ${formatDay(period.end)}` }],
        });
        effect = { subscriptionId: sub._id, created: true, afterEnd: sub.currentPeriodEnd };
    }

    request.subscriptionId = sub._id;
    request.subscriptionEffect = effect;
    request.markModified("subscriptionEffect");
    await request.save();

    // Renewal confirmation to the customer (first orders get the login email from the admin instead)
    if (!effect.created && notify) {
        try {
            const { subject, html, text } = buildRenewedEmail(sub, request, appOrigin());
            await sendMail({ to: sub.email, subject, html, text });
        } catch (err) {
            console.error("Renewal confirmation email failed:", err);
        }
    }
    return sub;
}

// Called before a Paid request is moved back to another status. Throws if it can't be undone safely.
export async function revertPaid(requestId) {
    await dbConnect();
    const request = await PaymentRequest.findById(requestId);
    // A package whose videos were already requested: taking it back would leave those videos billed to nothing
    if (request?.itemType === "package") {
        const used = await VideoRequest.exists({ "planRef.kind": "package", "planRef.id": String(request._id), status: { $ne: "cancelled" } });
        if (used) throw new BillingError("Videos were already requested from this package. Cancel them first, or adjust it from Users.", 409);
    }
    const effect = request?.subscriptionEffect;
    if (!effect) return;
    // Still being applied by another call: undoing now would leave the subscription half-changed
    if (effect.pending) throw new BillingError("This payment is still being applied. Try again in a moment.", 409);

    const sub = await Subscription.findById(effect.subscriptionId);
    if (sub) {
        if (new Date(sub.currentPeriodEnd).getTime() !== new Date(effect.afterEnd).getTime()) {
            throw new BillingError("This subscription changed after it was paid (extended, renewed or edited). Adjust it from Users instead.", 409);
        }
        if (effect.created) {
            await sub.deleteOne();
        } else {
            const restore = { ...effect.before };
            // An upcoming change the admin set after this renewal is kept (it isn't part of what's being undone)
            if ("pendingChange" in restore && pendingChangeKey(sub.pendingChange) !== (effect.afterPendingKey ?? "")) delete restore.pendingChange;
            sub.set(restore);
            sub.requestIds.pull(request._id);
            sub.events.push({ text: `Renewal ${request.invoiceNumber || ""} undone` });
            await sub.save();
        }
    }
    request.subscriptionId = null;
    request.subscriptionEffect = null;
    request.markModified("subscriptionEffect");
    await request.save();
}

/* ---------- Open requests ---------- */

// Moving a request back to an open status must not create a second open order for the same plan,
// or a second open renewal for the same subscription (the database refuses it too). Returns a message or null.
export async function openRequestConflict(request, nextStatus) {
    if (!OPEN_STATUSES.includes(nextStatus) || OPEN_STATUSES.includes(request.status)) return null;
    const others = { _id: { $ne: request._id }, status: { $in: OPEN_STATUSES } };
    if (request.kind === "renewal" && request.renewsSubscriptionId) {
        const open = await PaymentRequest.exists({ ...others, kind: "renewal", renewsSubscriptionId: request.renewsSubscriptionId });
        return open ? "Another renewal invoice for this subscription is already open. Cancel it first." : null;
    }
    if (request.kind !== "renewal" && request.itemType === "subscription") {
        const open = await PaymentRequest.exists({ ...others, kind: "new", itemType: "subscription", email: request.email, itemId: request.itemId });
        return open ? "This customer already has another open order for this plan. Cancel it first." : null;
    }
    return null;
}

/* ---------- Renewals ---------- */

export const findOpenRenewal = (subscriptionId) =>
    PaymentRequest.findOne({ renewsSubscriptionId: subscriptionId, status: { $in: OPEN_STATUSES } }).sort({ createdAt: -1 });

// A payment request for the next period of a subscription, at today's website price.
// Reuses an open one instead of creating duplicates. `source`: "admin" | "customer".
export async function createRenewalRequest(subscriptionId, { planId, periodId }, source) {
    await dbConnect();
    const sub = await Subscription.findById(subscriptionId);
    if (!sub) throw new BillingError("Subscription not found", 404);

    const open = await findOpenRenewal(sub._id);
    if (open) return { request: open, existing: true };

    // Without a choice, the next period uses the upcoming plan when one is set, else the current plan
    const target = sub.pendingChange || sub;
    const item = resolveCheckoutItem({ plan: planId || target.planId, period: periodId || target.periodId }, await livePricing());
    if (!item || item.type !== "subscription") throw new BillingError("Choose a valid plan and billing period");
    assertSameFamily(sub, item);
    // Call-only plans (Dedicated) are sold by the team: a customer can renew one, not switch to it
    if (source !== "admin" && adsTierOf(item.id)?.call && item.id !== sub.planId) throw new BillingError("Book a call to move to this plan");

    // Contact details from the latest order on this subscription
    const base = await PaymentRequest.findOne({ _id: { $in: sub.requestIds } }).sort({ createdAt: -1 }).lean();
    const [firstName, ...rest] = (sub.customerName || "").split(" ");

    let request;
    try {
        request = await PaymentRequest.create({
            firstName: base?.firstName || firstName || "Customer",
            lastName: base?.lastName || rest.join(" ") || "-",
            email: sub.email,
            phone: base?.phone || "-",
            instagram: base?.instagram || "",
            userId: sub.userId || base?.userId || null,
            itemType: "subscription",
            itemId: item.id,
            itemName: item.name,
            periodId: item.periodId,
            periodLabel: item.periodLabel,
            billingCycle: item.billingCycle,
            months: item.months,
            basePrice: item.basePrice,
            discountPercent: item.discountPercent,
            unitPrice: item.unitPrice,
            total: item.total,
            kind: "renewal",
            renewsSubscriptionId: sub._id,
            ...(item.source === ADS_SOURCE ? { source: ADS_SOURCE } : {}),
            invoiceNumber: await nextInvoiceNumber(),
            // Requests the admin creates are already "seen"
            read: source === "admin",
        });
    } catch (err) {
        // Another call (double-click, the customer and the team at once, another server) created it first:
        // the database allows one open renewal per subscription, so hand back that one
        if (!isDuplicateKey(err, INDEX_NAMES.openRenewal)) throw err;
        const winner = await findOpenRenewal(sub._id);
        if (!winner) throw new BillingError("A renewal invoice was just created for this subscription. Refresh and try again.", 409);
        return { request: winner, existing: true };
    }

    sub.events.push({ text: `Renewal ${request.invoiceNumber} requested by ${source === "admin" ? "the team" : "the customer"} (${item.name}, ${item.periodLabel})` });
    await sub.save();

    if (source === "customer") {
        try {
            const { subject, html, text } = buildRenewalRequestEmail(request, appOrigin());
            await sendMail({ to: teamInbox(), subject, html, text, replyTo: request.email });
            await PaymentRequest.updateOne({ _id: request._id }, { $set: { emailSent: true } });
        } catch (err) {
            console.error("Renewal request email failed:", err);
        }
    }
    return { request, existing: false };
}

/* ---------- Admin actions on a subscription ---------- */

export async function adminSubscriptionAction(subscriptionId, body) {
    await dbConnect();
    const sub = await Subscription.findById(subscriptionId);
    if (!sub) throw new BillingError("Subscription not found", 404);

    switch (body.action) {
        case "extend": {
            const days = Number(body.days);
            if (!Number.isInteger(days) || days < 1 || days > 365) throw new BillingError("Extend by 1 to 365 days");
            if (sub.cancelledAt) throw new BillingError("Resume the subscription before extending it");
            // An expired plan is extended from today, an active one from its current end
            const from = sub.currentPeriodEnd > new Date() ? sub.currentPeriodEnd : new Date();
            sub.currentPeriodEnd = addDays(from, days);
            sub.events.push({ text: `Extended by ${days} day${days === 1 ? "" : "s"}: active until ${formatDay(sub.currentPeriodEnd)}` });
            break;
        }
        case "cancel": {
            if (body.mode === "now") {
                sub.cancelledAt = new Date();
                sub.events.push({ text: "Cancelled immediately" });
            } else {
                sub.cancelAtPeriodEnd = true;
                sub.events.push({ text: `Set to end on ${formatDay(sub.currentPeriodEnd)}` });
            }
            break;
        }
        case "resume": {
            if (!sub.cancelledAt && !sub.cancelAtPeriodEnd) throw new BillingError("This subscription isn't cancelled");
            sub.cancelledAt = null;
            sub.cancelAtPeriodEnd = false;
            sub.events.push({ text: "Cancellation removed" });
            break;
        }
        case "change": {
            const item = resolveCheckoutItem({ plan: body.planId, period: body.periodId }, await livePricing());
            if (!item || item.type !== "subscription") throw new BillingError("Choose a valid plan and billing period");
            assertSameFamily(sub, item);
            // Only the upcoming plan changes: the current plan, price and end date stay what was paid for.
            // It takes effect when the next renewal is paid. Choosing the current plan removes a planned change.
            const pending = pendingChangeFor(sub, { planId: item.id, planName: item.name, periodId: item.periodId, periodLabel: item.periodLabel, months: item.months, unitPrice: item.unitPrice });
            if (!pending) {
                if (!sub.pendingChange) throw new BillingError("That's already the current plan");
                sub.pendingChange = null;
                sub.events.push({ text: `Upcoming plan change removed: stays on ${planLabel(sub)}` });
            } else {
                sub.pendingChange = pending;
                sub.events.push({ text: `Upcoming plan: ${planLabel(pending)} from the next renewal` });
            }
            break;
        }
        default:
            throw new BillingError("Unknown action");
    }
    await sub.save();
    return sub;
}

// The customer's dashboard login was just created: link their subscriptions to it
export async function linkSubscriptionsToUser({ userId, email, requestId }) {
    await dbConnect();
    await Subscription.updateMany({ userId: null, $or: [{ email }, { requestIds: requestId }] }, { $set: { userId } });
}

/* ---------- Orders from customers who already have a login ---------- */

// Emails the order confirmation (no password) and records it on the request. Throws if the email fails.
// `to` defaults to the order email (the admin can send login instructions to the account email instead).
export async function sendOrderConfirmation(requestId, to = null) {
    await dbConnect();
    const request = await PaymentRequest.findById(requestId);
    if (!request) throw new BillingError("Payment request not found", 404);
    if (request.status !== "paid") throw new BillingError("Mark the request as Paid first");
    to = to || request.email;
    const { subject, html, text } = buildOrderConfirmationEmail(request, loginUrl(), `${appOrigin()}/forgot-password`);
    await sendMail({ to, subject, html, text });
    request.accessEmails.push({ to, subject, confirmation: true, accountCreated: false, sentAt: new Date() });
    await request.save();
    return request;
}

// Called when a first order is marked Paid. If that email already has a dashboard login, the order is linked
// to it and the confirmation goes out automatically (their password stays as it is).
// Returns { existing, emailed } so the admin can be told what happened.
export async function confirmIfExistingCustomer(requestId) {
    await dbConnect();
    const request = await PaymentRequest.findById(requestId);
    if (!request || request.status !== "paid" || request.kind === "renewal") return { existing: false };

    const user = await mongoose.connection.db.collection("user").findOne({ email: request.email.toLowerCase() }, { projection: { _id: 1, role: 1, emailVerified: 1 } });
    // No account, an unverified one, or it's the admin's or an editor's email: nothing to link
    if (!user || user.emailVerified !== true || user.role === "admin" || user.role === "editor") return { existing: false };

    const userId = String(user._id);
    request.userId = userId;
    request.existingAccount = true;
    await request.save();
    await linkSubscriptionsToUser({ userId, email: request.email, requestId: request._id });

    // Already confirmed once (e.g. marked Paid again after an undo): don't email twice
    if (request.accessEmails.some((e) => e.confirmation)) return { existing: true, emailed: false };
    try {
        await sendOrderConfirmation(request._id);
        return { existing: true, emailed: true };
    } catch (err) {
        console.error("Order confirmation email failed:", err);
        return { existing: true, emailed: false, failed: true };
    }
}
