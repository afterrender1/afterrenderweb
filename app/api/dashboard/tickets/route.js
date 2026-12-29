import { getCustomerSession } from "@/app/lib/auth";
import { createTicket, customerTicket, getCustomerTickets } from "@/app/lib/tickets";
import { fail, json, readJson, ticketError } from "@/app/lib/ticketApi";

export const dynamic = "force-dynamic";

const unauthorized = () => fail(401, "Please log in again.");

// The signed-in customer's open ticket and past tickets. Viewing clears "unread"; ?summary=1 only counts unread
// (the sidebar dot) and clears nothing.
export async function GET(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return unauthorized();
    try {
        const peek = new URL(req.url).searchParams.get("summary") === "1";
        return json(await getCustomerTickets(session.user, { peek }));
    } catch (err) {
        return ticketError(err, "GET /api/dashboard/tickets");
    }
}

// Open a ticket: { category, subject, body, link? }. One open ticket at a time (409).
export async function POST(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return unauthorized();
    try {
        const ticket = await createTicket(session.user, await readJson(req));
        return json({ ticket: customerTicket(ticket) }, 201);
    } catch (err) {
        return ticketError(err, "POST /api/dashboard/tickets");
    }
}
