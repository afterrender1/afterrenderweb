import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import { getCustomerSession } from "@/app/lib/auth";
import { buildInvoicePdf, invoiceFileName } from "@/app/lib/invoicePdf";
import { ownerQuery } from "@/app/lib/owner";

export const dynamic = "force-dynamic";

const notFound = () => new Response("Invoice not found", { status: 404 });

// PDF of one of the signed-in customer's own invoices
export async function GET(req, { params }) {
    const session = await getCustomerSession(req.headers);
    if (!session) return new Response("Please log in again.", { status: 401 });

    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return notFound();
        await dbConnect();
        const { user } = session;
        const request = await PaymentRequest.findOne({ _id: id, ...ownerQuery(user) }).lean();
        if (!request) return notFound();

        const bytes = await buildInvoicePdf(request);
        return new Response(bytes, {
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${invoiceFileName(request)}"`,
                "Cache-Control": "private, no-store",
            },
        });
    } catch (err) {
        console.error("Error in GET /api/dashboard/invoices/[id]:", err);
        return new Response("Couldn't create the invoice. Please try again.", { status: 500 });
    }
}
