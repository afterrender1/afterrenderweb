import { NextResponse } from "next/server";
import { isAdminRequest } from "@/app/lib/adminAuth";
import { listCustomers } from "@/app/lib/adminCustomers";

export const dynamic = "force-dynamic";

// Customer dashboard accounts (Better Auth "user" collection) with everything the team needs:
// subscriptions, packages, invoices, onboarding answers, shared edits and contact details
export async function GET(req) {
    if (!(await isAdminRequest(req))) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        return NextResponse.json({ success: true, users: await listCustomers() });
    } catch (err) {
        console.error("Error in GET /api/admin/users:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
