import { NextResponse } from "next/server";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import { ADMIN_COOKIE, isValidSessionToken } from "@/app/lib/adminAuth";
import { syncBilling } from "@/app/lib/billing";

// Always read from the live database
export const dynamic = "force-dynamic";

const MAX_ITEMS = 500;

export async function GET(req) {
    if (!isValidSessionToken(req.cookies.get(ADMIN_COOKIE)?.value)) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        await dbConnect();
        await syncBilling();
        const [requests, total, unread] = await Promise.all([
            PaymentRequest.find().sort({ createdAt: -1 }).limit(MAX_ITEMS).lean(),
            PaymentRequest.countDocuments(),
            PaymentRequest.countDocuments({ read: false }),
        ]);
        return NextResponse.json({ success: true, requests, total, unread });
    } catch (err) {
        console.error("Error in GET /api/admin/payment-requests:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
