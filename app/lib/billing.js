// Billing on the server: invoice numbers, turning a paid request into a subscription (or extending
// one), undoing that, renewals and the admin's subscription actions. Server only.
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import Subscription from "@/app/models/Subscription";
import Counter from "@/app/models/Counter";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { resolveCheckoutItem } from "@/app/lib/checkout";
import { addDays, addMonths, formatDay } from "@/app/lib/subscriptions";
import { BILLING_PERIODS, PLAN_TIERS } from "@/app/lib/pricingPlans";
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

export async function nextInvoiceNumber() {
    await dbConnect();
    const { seq } = await Counter.findOneAndUpdate({ _id: "invoice" }, { $inc: { seq: 1 } }, { upsert: true, new: true });
    return `AR-${String(seq).padStart(5, "0")}`;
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

// Run before reading billing data anywhere (cheap when there's nothing to fix)
export async function syncBilling() {
    await ensureInvoiceNumbers();
    await ensureSubscriptions();
}

/* ---------- Live prices ---------- */

async function livePricing() {
    const event = await getActiveEvent();
    return { prices: event?.prices || null, discountPercent: event?.offer?.discountPercent || 0 };
}

// Every plan × period at today's website price (used by the renewal pickers)
export async function renewalCatalog() {
    const opts = await livePricing();
    return PLAN_TIERS.flatMap((tier) =>
        BILLING_PERIODS.map((period) => {
            const item = resolveCheckoutItem({ plan: tier.id, period: period.id }, opts);
            return { planId: tier.id, planName: item.name, periodId: period.id, periodLabel: item.periodLabel, unitPrice: item.unitPrice, total: item.total, months: item.months };
        })
    );
}

/* ---------- Paid → subscription ---------- */

const SNAPSHOT_FIELDS = ["planId", "planName", "periodId", "periodLabel", "months", "unitPrice", "currentPeriodStart", "currentPeriodEnd", "cancelAtPeriodEnd", "cancelledAt"];
const snapshot = (sub) => Object.fromEntries(SNAPSHOT_FIELDS.map((k) => [k, sub[k] ?? null]));

const planFields = (request) => ({
    planId: request.itemId,
    planName: request.itemName,
    periodId: request.periodId || "monthly",
    periodLabel: request.periodLabel || "Monthly",
    months: request.months || 1,
    unitPrice: request.unitPrice,
});

// Called when a request becomes Paid. Subscriptions start (or continue) from here; packages need nothing.
// Returns the subscription it touched, or null.
export async function applyPaid(requestId) {
    await dbConnect();
    // Claim the request first so two calls at once can't both create a subscription
    const request = await PaymentRequest.findOneAndUpdate(
        { _id: requestId, status: "paid", itemType: "subscription", subscriptionEffect: null },
        { $set: { subscriptionEffect: { pending: true } } },
        { new: true }
    );
    if (!request) return null;

    try {
        return await applyClaimed(request);
    } catch (err) {
        await PaymentRequest.updateOne({ _id: request._id }, { $set: { subscriptionEffect: null } });
        throw err;
    }
}

async function applyClaimed(request) {
    const paidAt = request.paidAt || new Date();
    if (!request.invoiceNumber) request.invoiceNumber = await nextInvoiceNumber();
    let sub = request.kind === "renewal" && request.renewsSubscriptionId ? await Subscription.findById(request.renewsSubscriptionId) : null;
    let effect;

    if (sub) {
        const before = snapshot(sub);
        // Paid early: the new period follows the current one. Paid late (or after a cancel): starts today.
        const start = !sub.cancelledAt && sub.currentPeriodEnd > paidAt ? sub.currentPeriodEnd : paidAt;
        sub.set({ ...planFields(request), currentPeriodStart: start, currentPeriodEnd: addMonths(start, request.months || 1), cancelAtPeriodEnd: false, cancelledAt: null });
        if (!sub.userId && request.userId) sub.userId = request.userId;
        sub.requestIds.push(request._id);
        sub.events.push({ text: `Renewed with ${request.invoiceNumber || "invoice"}: active until ${formatDay(sub.currentPeriodEnd)}` });
        await sub.save();
        effect = { subscriptionId: sub._id, created: false, before, afterEnd: sub.currentPeriodEnd };
    } else {
        sub = await Subscription.create({
            userId: request.userId || null,
            email: request.email,
            customerName: `${request.firstName} ${request.lastName}`.trim(),
            ...planFields(request),
            startedAt: paidAt,
            currentPeriodStart: paidAt,
            currentPeriodEnd: addMonths(paidAt, request.months || 1),
            requestIds: [request._id],
            events: [{ text: `Started with ${request.invoiceNumber || "invoice"}: active until ${formatDay(addMonths(paidAt, request.months || 1))}` }],
        });
        effect = { subscriptionId: sub._id, created: true, afterEnd: sub.currentPeriodEnd };
    }

    request.subscriptionId = sub._id;
    request.subscriptionEffect = effect;
    request.markModified("subscriptionEffect");
    await request.save();

    // Renewal confirmation to the customer (first orders get the login email from the admin instead)
    if (!effect.created) {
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
    const effect = request?.subscriptionEffect;
    if (!effect || effect.pending) return;

    const sub = await Subscription.findById(effect.subscriptionId);
    if (sub) {
        if (new Date(sub.currentPeriodEnd).getTime() !== new Date(effect.afterEnd).getTime()) {
            throw new BillingError("This subscription changed after it was paid (extended, renewed or edited). Adjust it from Users instead.", 409);
        }
        if (effect.created) {
            await sub.deleteOne();
        } else {
            sub.set(effect.before);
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

/* ---------- Renewals ---------- */

const OPEN_STATUSES = ["new", "link_sent"];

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

    const item = resolveCheckoutItem({ plan: planId || sub.planId, period: periodId || sub.periodId }, await livePricing());
    if (!item || item.type !== "subscription") throw new BillingError("Choose a valid plan and billing period");

    // Contact details from the latest order on this subscription
    const base = await PaymentRequest.findOne({ _id: { $in: sub.requestIds } }).sort({ createdAt: -1 }).lean();
    const [firstName, ...rest] = (sub.customerName || "").split(" ");

    const request = await PaymentRequest.create({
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
        invoiceNumber: await nextInvoiceNumber(),
        // Requests the admin creates are already "seen"
        read: source === "admin",
    });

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
            sub.set({ planId: item.id, planName: item.name, periodId: item.periodId, periodLabel: item.periodLabel, months: item.months, unitPrice: item.unitPrice });
            sub.events.push({ text: `Plan changed to ${item.name} (${item.periodLabel}) from the next renewal` });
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
export async function sendOrderConfirmation(requestId) {
    await dbConnect();
    const request = await PaymentRequest.findById(requestId);
    if (!request) throw new BillingError("Payment request not found", 404);
    if (request.status !== "paid") throw new BillingError("Mark the request as Paid first");
    const { subject, html, text } = buildOrderConfirmationEmail(request, loginUrl());
    await sendMail({ to: request.email, subject, html, text });
    request.accessEmails.push({ to: request.email, subject, confirmation: true, accountCreated: false, sentAt: new Date() });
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

    const user = await mongoose.connection.db.collection("user").findOne({ email: request.email.toLowerCase() }, { projection: { _id: 1, role: 1 } });
    // No account, or it's the admin's email: nothing to link
    if (!user || user.role === "admin") return { existing: false };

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
