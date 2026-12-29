import { getCustomerSession } from "@/app/lib/auth";
import { customerReply, customerTicket } from "@/app/lib/tickets";
import { fail, json, readJson, ticketError } from "@/app/lib/ticketApi";

export const dynamic = "force-dynamic";

// The customer's follow-up on their own open ticket: { body, link? }
export async function POST(req, { params }) {
    const session = await getCustomerSession(req.headers);
    if (!session) return fail(401, "Please log in again.");
    try {
        const { id } = await params;
        const ticket = await customerReply(session.user, id, await readJson(req));
        return json({ ticket: customerTicket(ticket) });
    } catch (err) {
        return ticketError(err, "POST /api/dashboard/tickets/[id]/reply");
    }
}
