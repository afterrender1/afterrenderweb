// Shared response helpers for the ticket routes (server only)
import { NextResponse } from "next/server";
import { TicketError } from "@/app/lib/tickets";

const noStore = { "Cache-Control": "private, no-store" };

export const json = (data, status = 200) => NextResponse.json({ success: true, ...data }, { status, headers: noStore });
export const fail = (status, error, extra) => NextResponse.json({ success: false, error, ...extra }, { status, headers: noStore });

// Bodies must be a JSON object; anything else is treated as empty (and fails validation)
export const readJson = async (req) => {
    const body = await req.json().catch(() => null);
    return body && typeof body === "object" && !Array.isArray(body) ? body : {};
};

// TicketError keeps its status, message and field errors; anything else is logged and hidden
export function ticketError(err, where) {
    if (err instanceof TicketError) return fail(err.status, err.message, err.extra);
    console.error(`Error in ${where}:`, err);
    return fail(500, "Something went wrong. Please try again.");
}
