import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import Onboarding from "@/app/models/Onboarding";
import { ADMIN_COOKIE, isValidSessionToken } from "@/app/lib/adminAuth";

export const dynamic = "force-dynamic";

const MAX_USERS = 500;

// Customer dashboard accounts (Better Auth "user" collection) with their plans, onboarding and contact details
export async function GET(req) {
    if (!isValidSessionToken(req.cookies.get(ADMIN_COOKIE)?.value)) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        await dbConnect();
        const db = mongoose.connection.db;

        // Only public profile fields: passwords live in "account" and are never read here
        const users = await db
            .collection("user")
            .find({}, { projection: { name: 1, email: 1, emailVerified: 1, createdAt: 1 } })
            .sort({ createdAt: -1 })
            .limit(MAX_USERS)
            .toArray();

        const ids = users.map((u) => String(u._id));
        const emails = users.map((u) => u.email);
        const now = new Date();

        const [requests, onboardings, sessions] = await Promise.all([
            PaymentRequest.find({ $or: [{ userId: { $in: ids } }, { email: { $in: emails } }] })
                .select("userId email phone instagram itemName itemType periodLabel billingCycle unitPrice months total status paidAt createdAt")
                .sort({ createdAt: -1 })
                .lean(),
            Onboarding.find({ userId: { $in: ids } }).lean(),
            // Session userIds may be stored as ObjectId or string, so match both and group by the string
            db
                .collection("session")
                .aggregate([
                    { $match: { userId: { $in: [...ids, ...users.map((u) => u._id)] } } },
                    {
                        $group: {
                            _id: { $toString: "$userId" },
                            lastSeen: { $max: "$updatedAt" },
                            activeSessions: { $sum: { $cond: [{ $gt: ["$expiresAt", now] }, 1, 0] } },
                        },
                    },
                ])
                .toArray(),
        ]);

        const onboardingByUser = new Map(onboardings.map((o) => [o.userId, o]));
        const sessionByUser = new Map(sessions.map((s) => [s._id, s]));

        const list = users.map((u) => {
            const id = String(u._id);
            const plans = requests
                .filter((r) => r.userId === id || r.email === u.email)
                .map((r) => ({ ...r, _id: String(r._id) }));
            const latest = plans[0];
            const onboarding = onboardingByUser.get(id);
            const session = sessionByUser.get(id);
            return {
                id,
                name: u.name || "",
                email: u.email,
                createdAt: u.createdAt,
                lastSeen: session?.lastSeen || null,
                activeSessions: session?.activeSessions || 0,
                phone: latest?.phone || "",
                instagram: onboarding?.instagram || latest?.instagram || "",
                activePlan: plans.find((p) => p.status === "paid") || null,
                plans,
                onboarding: onboarding ? { ...onboarding, _id: String(onboarding._id) } : null,
            };
        });

        return NextResponse.json({ success: true, users: list });
    } catch (err) {
        console.error("Error in GET /api/admin/users:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
