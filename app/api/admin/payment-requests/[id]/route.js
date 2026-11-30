import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import { ADMIN_COOKIE, isValidSessionToken } from "@/app/lib/adminAuth";
import { REQUEST_STATUS_IDS } from "@/app/lib/checkout";

const unauthorized = () => NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
const notFound = () => NextResponse.json({ success: false, error: "Payment request not found" }, { status: 404 });

// Only the inbox fields can change: read / unread and the status
export async function PATCH(req, { params }) {
    if (!isValidSessionToken(req.cookies.get(ADMIN_COOKIE)?.value)) return unauthorized();

    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return notFound();

        const body = await req.json().catch(() => ({}));
        const update = {};
        if (typeof body.read === "boolean") update.read = body.read;
        if (body.status !== undefined) {
            if (!REQUEST_STATUS_IDS.includes(body.status)) {
                return NextResponse.json({ success: false, error: "Invalid status" }, { status: 400 });
            }
            update.status = body.status;
        }
        if (!Object.keys(update).length) {
            return NextResponse.json({ success: false, error: "Nothing to update" }, { status: 400 });
        }

        await dbConnect();
        if (update.status !== undefined) {
            const current = await PaymentRequest.findById(id).select("status").lean();
            if (!current) return notFound();
            // Remember when it was marked paid (cleared if it's moved off "paid")
            if (update.status !== current.status) update.paidAt = update.status === "paid" ? new Date() : null;
        }
        const request = await PaymentRequest.findByIdAndUpdate(id, update, { new: true, runValidators: true }).lean();
        if (!request) return notFound();
        return NextResponse.json({ success: true, request });
    } catch (err) {
        console.error("Error in PATCH /api/admin/payment-requests/[id]:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}

export async function DELETE(req, { params }) {
    if (!isValidSessionToken(req.cookies.get(ADMIN_COOKIE)?.value)) return unauthorized();

    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return notFound();

        await dbConnect();
        const request = await PaymentRequest.findByIdAndDelete(id);
        if (!request) return notFound();
        return NextResponse.json({ success: true });
    } catch (err) {
        console.error("Error in DELETE /api/admin/payment-requests/[id]:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
