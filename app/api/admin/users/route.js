import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import Onboarding from "@/app/models/Onboarding";
import Subscription from "@/app/models/Subscription";
import EditItem from "@/app/models/EditItem";
import { isAdminRequest } from "@/app/lib/adminAuth";
import { STAFF_ROLES } from "@/app/lib/auth";
import { syncBilling } from "@/app/lib/billing";
import { packageVideos } from "@/app/lib/videoPlans";

export const dynamic = "force-dynamic";

const MAX_USERS = 500;
const str = (doc) => ({ ...doc, _id: String(doc._id) });

// Customer dashboard accounts (Better Auth "user" collection) with everything the team needs:
// subscriptions, packages, invoices, onboarding answers, shared edits and contact details
export async function GET(req) {
    if (!(await isAdminRequest(req))) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        await dbConnect();
        await syncBilling();
        const db = mongoose.connection.db;

        // Only profile fields: passwords live in "account" and are never read here
        const users = await db
            .collection("user")
            // Customers only: the admin and editor accounts aren't listed
            .find({ role: { $nin: STAFF_ROLES } }, { projection: { name: 1, email: 1, image: 1, createdAt: 1, blocked: 1, editorId: 1 } })
            .sort({ createdAt: -1 })
            .limit(MAX_USERS)
            .toArray();

        const ids = users.map((u) => String(u._id));
        const emails = users.map((u) => u.email);
        const now = new Date();

        const [requests, onboardings, subscriptions, editItems, sessions] = await Promise.all([
            PaymentRequest.find({ $or: [{ userId: { $in: ids } }, { email: { $in: emails } }] })
                .select(
                    "userId email phone instagram invoiceNumber kind renewsSubscriptionId itemName itemId itemType source periodLabel billingCycle unitPrice months total status paidAt createdAt videosDelivered paymentLink refund.status"
                )
                .sort({ createdAt: -1 })
                .lean(),
            Onboarding.find({ userId: { $in: ids } }).lean(),
            Subscription.find({ $or: [{ userId: { $in: ids } }, { email: { $in: emails } }] })
                .sort({ startedAt: -1 })
                .lean(),
            EditItem.find({ userId: { $in: ids } }).sort({ createdAt: -1 }).lean(),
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
        const mine = (list, u, id) => list.filter((d) => d.userId === id || d.email === u.email);

        const list = users.map((u) => {
            const id = String(u._id);
            const invoices = mine(requests, u, id).map(str);
            const latest = invoices[0];
            const onboarding = onboardingByUser.get(id);
            const session = sessionByUser.get(id);
            const subs = mine(subscriptions, u, id).map((s) => {
                const open = invoices.find((r) => r.renewsSubscriptionId && String(r.renewsSubscriptionId) === String(s._id) && ["new", "link_sent"].includes(r.status));
                return { ...str(s), requestIds: (s.requestIds || []).map(String), openRenewal: open ? { _id: open._id, status: open.status, invoiceNumber: open.invoiceNumber } : null };
            });
            return {
                id,
                name: u.name || "",
                email: u.email,
                image: u.image || null,
                createdAt: u.createdAt,
                blocked: Boolean(u.blocked),
                editorId: u.editorId || null,
                lastSeen: session?.lastSeen || null,
                activeSessions: session?.activeSessions || 0,
                phone: latest?.phone && latest.phone !== "-" ? latest.phone : "",
                instagram: onboarding?.instagram || latest?.instagram || "",
                // Refunded $15 test orders were paid back, so they don't count
                lifetimeTotal: invoices.filter((r) => r.status === "paid" && r.refund?.status !== "refunded").reduce((sum, r) => sum + (r.total || 0), 0),
                subscriptions: subs,
                packages: invoices
                    .filter((r) => r.itemType === "package" && r.status === "paid")
                    .map((r) => ({ _id: r._id, itemName: r.itemName, invoiceNumber: r.invoiceNumber, paidAt: r.paidAt, videosDelivered: r.videosDelivered || 0, videos: packageVideos(r.itemId), source: r.source })),
                invoices,
                onboarding: onboarding ? str(onboarding) : null,
                editItems: editItems.filter((e) => e.userId === id).map(str),
            };
        });

        return NextResponse.json({ success: true, users: list });
    } catch (err) {
        console.error("Error in GET /api/admin/users:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
