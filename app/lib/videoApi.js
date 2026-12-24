// Shared response helpers for the video routes (server only)
import { NextResponse } from "next/server";
import { VideoError } from "@/app/lib/videos";

const noStore = { "Cache-Control": "private, no-store" };

export const json = (data, status = 200) => NextResponse.json({ success: true, ...data }, { status, headers: noStore });
export const fail = (status, error) => NextResponse.json({ success: false, error }, { status, headers: noStore });

export const readJson = (req) => req.json().catch(() => ({}));

// VideoError keeps its status and message; anything else is logged and hidden
export function videoError(err, where) {
    if (err instanceof VideoError) return fail(err.status, err.message);
    console.error(`Error in ${where}:`, err);
    return fail(500, "Something went wrong. Please try again.");
}
