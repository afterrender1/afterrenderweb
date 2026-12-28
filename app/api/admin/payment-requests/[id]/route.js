import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import { isAdminRequest } from "@/app/lib/adminAuth";
import { REQUEST_STATUS_IDS } from "@/app/lib/checkout";
import { packageVideos } from "@/app/lib/videoPlans";
import { BillingError } from "@/app/lib/billing";
import { setOrderStatus } from "@/app/lib/orders";

const fail = (status, error) => NextResponse.json({ success: false, error }, { status });
const unauthorized = () => fail(401, "Unauthorized");
const notFound = () => fail(404, "Payment request not found");

// Inbox fields (read, status) and, for pre-paid packages, how many videos were delivered.
// Status changes go through setOrderStatus (app/lib/orders.js): Paid sets up what was bought (and, sent again on a
// Paid order, finishes any step that failed); moving off Paid undoes it.
export async function PATCH(req, { params }) {
    if (!(await isAdminRequest(req))) return unauthorized();

    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return notFound();

        const body = await req.json().catch(() => ({}));
        const update = {};
        if (typeof body.read === "boolean") update.read = body.read;
        if (body.status !== undefined && !REQUEST_STATUS_IDS.includes(body.status)) return fail(400, "Invalid status");
        if (body.videosDelivered !== undefined) update.videosDelivered = Number(body.videosDelivered);
        if (!Object.keys(update).length && body.status === undefined) return fail(400, "Nothing to update");

        await dbConnect();
        const current = await PaymentRequest.findById(id).select("itemType itemId").lean();
        if (!current) return notFound();

        if (update.videosDelivered !== undefined) {
            const videos = packageVideos(current.itemId);
            if (current.itemType !== "package" || !videos) return fail(400, "Only pre-paid packages track delivered videos");
            if (!Number.isInteger(update.videosDelivered) || update.videosDelivered < 0 || update.videosDelivered > videos) {
                return fail(400, `Delivered videos must be between 0 and ${videos}`);
            }
        }

        if (Object.keys(update).length) await PaymentRequest.updateOne({ _id: id }, { $set: update }, { runValidators: true });

        let confirmation = null;
        let waiting = null;
        if (body.status !== undefined) ({ confirmation, waiting } = await setOrderStatus(id, body.status));

        const request = await PaymentRequest.findById(id).lean();
        return NextResponse.json({ success: true, request, confirmation, waiting });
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
