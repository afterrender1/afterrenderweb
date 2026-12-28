// An order's payment status (server only). The one place that decides what "paid" and "not paid after all" do:
// admin → Payment requests calls it today, and a payment webhook (Stripe) will call settleOrder() later.
import dbConnect from "@/app/lib/db";
import PaymentRequest, { isDuplicateKey } from "@/app/models/PaymentRequest";
import { BillingError, applyPaid, confirmIfExistingCustomer, openRequestConflict, revertPaid } from "@/app/lib/billing";
import { activateTestEdit, linkTestOrderAccount, notifyTestWaiting, revertTestEdit } from "@/app/lib/testEdits";
import { REQUEST_STATUS_IDS } from "@/app/lib/checkout";

// Marks the order Paid (once) and sets up what was bought:
//   subscription → it starts, or the renewal extends it
//   $15 test edit → linked to the login with its email, if there is one; its video goes to Production once there's a
//                   login and the clip and brief are in
//   first order of a customer who already has a login → linked to it, confirmation emailed (once)
// Safe to call again at any time: a double click, two admins, a webhook retry, or after a step failed part way.
// Each step only does what is still missing. Returns { request, confirmation, waiting }, where waiting for a paid $15
// test edit is "account" (no dashboard login yet: they're emailed a sign-up link) or "clip" (no clip / brief yet: they're
// emailed to add them). Those emails go out once, from the call that marked it paid.
export async function settleOrder(orderId, { now = new Date() } = {}) {
    await dbConnect();
    // Claim it: only the first call sets status and paidAt
    const claimed = await PaymentRequest.findOneAndUpdate({ _id: orderId, status: { $ne: "paid" } }, { $set: { status: "paid", paidAt: now } }, { new: true, runValidators: true }).lean();
    const order = claimed || (await PaymentRequest.findById(orderId).lean());
    if (!order) throw new BillingError("Payment request not found", 404);
    if (order.status !== "paid") throw new BillingError("This order changed while it was being marked paid. Refresh and try again.", 409);

    let confirmation = null;
    let waiting = null;
    if (order.itemType === "test") {
        const userId = await linkTestOrderAccount(order._id);
        const video = await activateTestEdit(order._id, now);
        if (!video) {
            waiting = userId ? "clip" : "account";
            if (claimed) notifyTestWaiting(order, waiting);
        }
    } else {
        await applyPaid(order._id);
        // Customer already has a login: link the order and email the confirmation (no new password)
        confirmation = await confirmIfExistingCustomer(order._id);
    }
    return { request: await PaymentRequest.findById(orderId).lean(), confirmation, waiting };
}

// Takes a Paid order back (the payment didn't go through or was refunded by hand). Undoes what settleOrder set up,
// and refuses when that isn't safe (a renewed subscription, a video already being worked on).
async function unsettleOrder(current, nextStatus) {
    const id = current._id;
    // Reopening must not create a second open order / renewal (checked before anything is undone)
    const conflict = await openRequestConflict(current, nextStatus);
    if (conflict) throw new BillingError(conflict, 409);
    // Undo first: if it can't be undone safely, nothing changes
    await (current.itemType === "test" ? revertTestEdit(id) : revertPaid(id));
    try {
        const res = await PaymentRequest.updateOne({ _id: id, status: "paid" }, { $set: { status: nextStatus, paidAt: null } }, { runValidators: true });
        if (!res.matchedCount) throw new BillingError("This order changed in the meantime. Refresh and try again.", 409);
    } catch (err) {
        if (!isDuplicateKey(err)) throw err;
        // Lost a race after undoing: the request is still Paid, so put its subscription back
        await applyPaid(id, { notify: false });
        throw new BillingError("Another open request already exists for this plan or subscription. Cancel it first.", 409);
    }
}

// Any status change from the admin panel (or later a webhook): "paid" settles, leaving "paid" unsettles,
// open ↔ cancelled just moves. Returns what settleOrder returns (confirmation / waiting null otherwise).
export async function setOrderStatus(orderId, status, { now = new Date() } = {}) {
    if (!REQUEST_STATUS_IDS.includes(status)) throw new BillingError("Invalid status", 400);
    // Paid again on an already paid order is a retry: finishes any step that failed before
    if (status === "paid") return settleOrder(orderId, { now });

    await dbConnect();
    const current = await PaymentRequest.findById(orderId).select("status itemType itemId kind email renewsSubscriptionId").lean();
    if (!current) throw new BillingError("Payment request not found", 404);
    if (current.status === status) return { request: await PaymentRequest.findById(orderId).lean(), confirmation: null, waiting: null };

    if (current.status === "paid") {
        await unsettleOrder(current, status);
    } else {
        const conflict = await openRequestConflict(current, status);
        if (conflict) throw new BillingError(conflict, 409);
        try {
            const res = await PaymentRequest.updateOne({ _id: orderId, status: current.status }, { $set: { status, paidAt: null } }, { runValidators: true });
            if (!res.matchedCount) throw new BillingError("This order changed in the meantime. Refresh and try again.", 409);
        } catch (err) {
            if (!isDuplicateKey(err)) throw err;
            throw new BillingError("Another open request already exists for this plan or subscription. Cancel it first.", 409);
        }
    }
    return { request: await PaymentRequest.findById(orderId).lean(), confirmation: null, waiting: null };
}
