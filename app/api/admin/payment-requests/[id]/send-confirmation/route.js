import { fail, ok, isAdmin, validId, handleError } from "@/app/lib/adminApi";
import { sendOrderConfirmation } from "@/app/lib/billing";

// (Re)sends the order confirmation to a customer who already has a dashboard login (no password in it)
export async function POST(req, { params }) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        if (!validId(id)) return fail(404, "Payment request not found");
        const request = await sendOrderConfirmation(id);
        return ok({ request: request.toObject() });
    } catch (err) {
        if (err?.message?.includes("EMAIL_USER") || err?.code === "EAUTH") return fail(502, "The email couldn't be sent. Please try again.");
        return handleError(err, "POST /api/admin/payment-requests/[id]/send-confirmation");
    }
}
