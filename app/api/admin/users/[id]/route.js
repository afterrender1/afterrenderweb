import mongoose from "mongoose";
import { ObjectId } from "mongodb";
import dbConnect from "@/app/lib/db";
import { fail, ok, isAdmin, handleError } from "@/app/lib/adminApi";
import { STAFF_ROLES } from "@/app/lib/auth";
import { getCustomerDetail } from "@/app/lib/adminCustomers";

export const dynamic = "force-dynamic";

// admin → Clients → one customer: profile, KPIs, plans, orders, videos, onboarding, shared files, activity and the $15 credit.
// 404 for a malformed id and for one that isn't a customer account (the admin's and editors' aren't shown here).
export async function GET(req, { params }) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        const user = await getCustomerDetail(id);
        if (!user) return fail(404, "User not found");
        return ok({ user });
    } catch (err) {
        return handleError(err, "GET /api/admin/users/[id]");
    }
}

// Pause or restore a customer's login. Pausing also signs them out everywhere.
export async function POST(req, { params }) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        if (!ObjectId.isValid(id)) return fail(404, "User not found");
        const { action } = await req.json().catch(() => ({}));
        if (action !== "block" && action !== "unblock") return fail(400, "Unknown action");

        await dbConnect();
        const db = mongoose.connection.db;
        const _id = new ObjectId(id);
        // Only customer accounts can be paused here (not the admin; editors are managed on the Editors page)
        const res = await db.collection("user").updateOne({ _id, role: { $nin: STAFF_ROLES } }, { $set: { blocked: action === "block", updatedAt: new Date() } });
        if (!res.matchedCount) return fail(404, "User not found");
        if (action === "block") await db.collection("session").deleteMany({ userId: { $in: [_id, id] } });
        return ok({ blocked: action === "block" });
    } catch (err) {
        return handleError(err, "POST /api/admin/users/[id]");
    }
}
