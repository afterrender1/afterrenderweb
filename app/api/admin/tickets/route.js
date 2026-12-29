import { isAdminRequest } from "@/app/lib/adminAuth";
import { listAdminTickets } from "@/app/lib/tickets";
import { fail, json, ticketError } from "@/app/lib/ticketApi";

export const dynamic = "force-dynamic";

// Tickets, newest activity first: ?status=all|open|submitted|in_progress|replied|completed (default open),
// plus { unreadCount, counts } for the tabs and the sidebar badge
export async function GET(req) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        return json(await listAdminTickets(new URL(req.url).searchParams.get("status") || "open"));
    } catch (err) {
        return ticketError(err, "GET /api/admin/tickets");
    }
}
