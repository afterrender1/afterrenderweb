// Rate limit for profile photo changes (upload + remove), stored in MongoDB so it holds across
// server restarts and serverless instances. Fixed one-hour window per user and per IP.
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import { clientIp } from "@/app/lib/adminLoginLimit";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_USER = 10;
const MAX_PER_IP = 30; // several people can share one office / mobile network IP
const COLLECTION = "avatarratelimits";

let indexReady = null;
async function collection() {
    await dbConnect();
    const col = mongoose.connection.db.collection(COLLECTION);
    // Old windows clean themselves up
    indexReady ??= col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch((err) => {
        indexReady = null;
        console.error("Avatar limit: index creation failed:", err);
    });
    await indexReady;
    return col;
}

// Counts one attempt for `key` in a single atomic update (a new window starts once the old one is over).
// Returns seconds to wait if this attempt is over `max`, else 0.
async function hit(col, key, max, now) {
    const expired = { $or: [{ $not: ["$windowStart"] }, { $lt: ["$windowStart", new Date(now.getTime() - WINDOW_MS)] }] };
    const doc = await col.findOneAndUpdate(
        { _id: key },
        [
            {
                $set: {
                    windowStart: { $cond: [expired, now, "$windowStart"] },
                    count: { $cond: [expired, 1, { $add: ["$count", 1] }] },
                    expiresAt: { $cond: [expired, new Date(now.getTime() + WINDOW_MS), "$expiresAt"] },
                },
            },
        ],
        { upsert: true, returnDocument: "after" }
    );
    if (!doc || doc.count <= max) return 0;
    const ms = new Date(doc.windowStart).getTime() + WINDOW_MS - now.getTime();
    return Math.max(1, Math.ceil(ms / 1000));
}

// Seconds the caller must wait before changing their photo again, or 0 (this call is counted)
export async function avatarLimitWait(req, userId) {
    const col = await collection();
    const now = new Date();
    const [userWait, ipWait] = await Promise.all([hit(col, `user:${userId}`, MAX_PER_USER, now), hit(col, `ip:${clientIp(req)}`, MAX_PER_IP, now)]);
    return Math.max(userWait, ipWait);
}
