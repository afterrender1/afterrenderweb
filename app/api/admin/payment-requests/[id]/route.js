import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import PaymentRequest, { isDuplicateKey } from "@/app/models/PaymentRequest";
import { isAdminRequest } from "@/app/lib/adminAuth";
import { REQUEST_STATUS_IDS } from "@/app/lib/checkout";
import { ON_DEMAND_PACKAGES } from "@/app/lib/pricingPlans";
import { applyPaid, revertPaid, confirmIfExistingCustomer, openRequestConflict, BillingError } from "@/app/lib/billing";
import { activateTestEdit, revertTestEdit } from "@/app/lib/testEdits";

const fail = (status, error) => NextResponse.json({ success: false, error }, { status });
const unauthorized = () => fail(401, "Unauthorized");
const notFound = () => fail(404, "Payment request not found");

// Inbox fields (read, status) and, for On Demand packages, how many videos were delivered.
// Marking a subscription Paid starts or renews its subscription; moving it off Paid undoes that.
export async function PATCH(req, { params }) {
    if (!(await isAdminRequest(req))) return unauthorized();

    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return notFound();

        const body = await req.json().catch(() => ({}));
        const update = {};
        if (typeof body.read === "boolean") update.read = body.read;
        if (body.status !== undefined) {
            if (!REQUEST_STATUS_IDS.includes(body.status)) return fail(400, "Invalid status");
            update.status = body.status;
        }
        if (body.videosDelivered !== undefined) update.videosDelivered = Number(body.videosDelivered);
        if (!Object.keys(update).length) return fail(400, "Nothing to update");

        await dbConnect();
        const current = await PaymentRequest.findById(id).select("status itemType itemId kind email renewsSubscriptionId").lean();
        if (!current) return notFound();

        if (update.videosDelivered !== undefined) {
            const pkg = ON_DEMAND_PACKAGES.find((p) => p.id === current.itemId);
            if (current.itemType !== "package" || !pkg) return fail(400, "Only On Demand packages track delivered videos");
            if (!Number.isInteger(update.videosDelivered) || update.videosDelivered < 0 || update.videosDelivered > pkg.videos) {
                return fail(400, `Delivered videos must be between 0 and ${pkg.videos}`);
            }
        }

        const statusChanged = update.status !== undefined && update.status !== current.status;
        if (statusChanged) {
            // Reopening must not create a second open order / renewal (checked before anything is undone)
            const conflict = await openRequestConflict(current, update.status);
            if (conflict) return fail(409, conflict);
            // Undo first: if it can't be undone safely, nothing changes
            if (current.status === "paid") await (current.itemType === "test" ? revertTestEdit(id) : revertPaid(id));
            update.paidAt = update.status === "paid" ? new Date() : null;
        }

        try {
            await PaymentRequest.updateOne({ _id: id }, { $set: update }, { runValidators: true });
        } catch (err) {
            if (!isDuplicateKey(err)) throw err;
            // Lost a race after undoing the payment: the request is still Paid, so put its subscription change back
            if (current.status === "paid") await applyPaid(id, { notify: false });
            return fail(409, "Another open request already exists for this plan or subscription. Cancel it first.");
        }
        let confirmation = null;
        // $15 test edit: the video goes to Production and the client is emailed (they already have a login)
        if (statusChanged && update.status === "paid" && current.itemType === "test") {
            await activateTestEdit(id);
        } else if (statusChanged && update.status === "paid") {
            await applyPaid(id);
            // Customer already has a login: link the order and email the confirmation (no new password)
            confirmation = await confirmIfExistingCustomer(id);
        }

        const request = await PaymentRequest.findById(id).lean();
        return NextResponse.json({ success: true, request, confirmation });
    } catch (err) {
        if (err instanceof BillingError) return fail(err.status, err.message);
        console.error("Error in PATCH /api/admin/payment-requests/[id]:", err);
        return fail(500, err.message);
    }
}

export async function DELETE(req, { params }) {
    if (!(await isAdminRequest(req))) return unauthorized();

    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return notFound();

        await dbConnect();
        // Paid requests are financial records (invoice, payment, subscription link): never deleted.
        // One atomic call, so a request marked Paid a moment ago can't slip through between a check and the delete.
        const request = await PaymentRequest.findOneAndDelete({ _id: id, status: { $ne: "paid" }, subscriptionEffect: null });
        if (!request) {
            const current = await PaymentRequest.findById(id).select("status").lean();
            if (!current) return notFound();
            return fail(409, current.status === "paid" ? "Paid requests can't be deleted. Reverse the payment first if it didn't go through." : "This request is linked to a subscription and can't be deleted.");
        }
        return NextResponse.json({ success: true });
    } catch (err) {
        console.error("Error in DELETE /api/admin/payment-requests/[id]:", err);
        return fail(500, err.message);
    }
}
