import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import { fail, isAdmin, validId, handleError } from "@/app/lib/adminApi";
import { syncBilling } from "@/app/lib/billing";
import { buildInvoicePdf, invoiceFileName } from "@/app/lib/invoicePdf";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        if (!validId(id)) return fail(404, "Invoice not found");
        await dbConnect();
        await syncBilling();
        const request = await PaymentRequest.findById(id).lean();
        if (!request) return fail(404, "Invoice not found");
        const bytes = await buildInvoicePdf(request);
        return new Response(bytes, {
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${invoiceFileName(request)}"`,
                "Cache-Control": "private, no-store",
            },
        });
    } catch (err) {
        return handleError(err, "GET /api/admin/payment-requests/[id]/invoice");
    }
}
