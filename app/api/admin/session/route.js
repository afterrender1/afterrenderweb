import { NextResponse } from "next/server";
import { isAdminRequest } from "@/app/lib/adminAuth";

export const dynamic = "force-dynamic";

// Is the current visitor signed in as the admin? (A customer session answers false.)
export async function GET(req) {
    return NextResponse.json({ authenticated: await isAdminRequest(req) });
}
