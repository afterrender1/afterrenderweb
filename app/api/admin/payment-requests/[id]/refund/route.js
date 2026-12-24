import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { isAdminRequest } from "@/app/lib/adminAuth";
import { BillingError } from "@/app/lib/billing";
import { markTestRefunded } from "@/app/lib/testEdits";
import PaymentRequest from "@/app/models/PaymentRequest";

const fail = (status, error) => NextResponse.json({ success: false, error }, { status });

// "Mark refunded" on a $15 test edit the client asked to refund (the money itself is sent by hand)
export async function POST(req, { params }) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return fail(404, "Payment request not found");
        await markTestRefunded(id);
        const request = await PaymentRequest.findById(id).lean();
        return NextResponse.json({ success: true, request });
    } catch (err) {
        if (err instanceof BillingError) return fail(err.status, err.message);
        console.error("Error in POST /api/admin/payment-requests/[id]/refund:", err);
        return fail(500, err.message);
    }
}
