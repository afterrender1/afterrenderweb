import { getCustomerSession } from "@/app/lib/auth";
import { customerClose, customerTicket } from "@/app/lib/tickets";
import { fail, json, ticketError } from "@/app/lib/ticketApi";

export const dynamic = "force-dynamic";

// The customer marks their own open ticket as solved
export async function POST(req, { params }) {
    const session = await getCustomerSession(req.headers);
    if (!session) return fail(401, "Please log in again.");
    try {
        const { id } = await params;
        const ticket = await customerClose(session.user, id);
        return json({ ticket: customerTicket(ticket) });
    } catch (err) {
        return ticketError(err, "POST /api/dashboard/tickets/[id]/close");
    }
}
