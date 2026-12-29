import { getAdminSession, isAdminRequest } from "@/app/lib/adminAuth";
import { adminTicket, adminUpdateTicket, getAdminTicket } from "@/app/lib/tickets";
import { fail, json, readJson, ticketError } from "@/app/lib/ticketApi";

export const dynamic = "force-dynamic";

// One ticket in full; opening it clears "unread" for the team
export async function GET(req, { params }) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        return json({ ticket: adminTicket(await getAdminTicket(id)) });
    } catch (err) {
        return ticketError(err, "GET /api/admin/tickets/[id]");
    }
}

// { status?: "in_progress" | "replied" | "completed", body?, link? }: a reply, a status change, or both
export async function PATCH(req, { params }) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        const admin = await getAdminSession(req.headers);
        const ticket = await adminUpdateTicket(id, await readJson(req), admin?.user?.name || "");
        return json({ ticket: adminTicket(ticket) });
    } catch (err) {
        return ticketError(err, "PATCH /api/admin/tickets/[id]");
    }
}
