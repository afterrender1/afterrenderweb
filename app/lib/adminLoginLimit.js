// Persistent admin login rate limit (MongoDB), so it holds across server restarts and serverless instances.
// 5 failed attempts from one IP within 15 minutes → that IP is locked out for 15 minutes.
// Keyed per IP on purpose: a per-email lock would let anyone lock the real admin out.
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";

export const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const COLLECTION = "adminloginattempts";

let indexReady = null;
async function collection() {
    await dbConnect();
    const col = mongoose.connection.db.collection(COLLECTION);
    // Old records clean themselves up
    indexReady ??= col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch((err) => {
        indexReady = null;
        console.error("Admin login limit: index creation failed:", err);
    });
    await indexReady;
    return col;
}

export const clientIp = (req) =>
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";

const keyFor = (ip) => `ip:${ip}`;

// Seconds until this IP may try again, or 0
export async function lockedForSeconds(ip) {
    const col = await collection();
    const doc = await col.findOne({ _id: keyFor(ip) });
    if (!doc?.lockedUntil) return 0;
    const ms = new Date(doc.lockedUntil).getTime() - Date.now();
    return ms > 0 ? Math.ceil(ms / 1000) : 0;
}

// Records a failed attempt. Returns the lockout in seconds if this attempt triggered one, else 0.
export async function recordFailedAttempt(ip) {
    const col = await collection();
    const now = new Date();
    const _id = keyFor(ip);

    // Start a fresh window if the last one is over
    await col.updateOne({ _id, windowStart: { $lt: new Date(now.getTime() - WINDOW_MS) } }, { $set: { count: 0, windowStart: now, lockedUntil: null } });
    const doc = await col.findOneAndUpdate(
        { _id },
        { $inc: { count: 1 }, $setOnInsert: { windowStart: now }, $set: { expiresAt: new Date(now.getTime() + WINDOW_MS + LOCK_MS) } },
        { upsert: true, returnDocument: "after" }
    );
    const count = doc?.count ?? 1;
    if (count >= MAX_FAILED_ATTEMPTS) {
        const lockedUntil = new Date(now.getTime() + LOCK_MS);
        await col.updateOne({ _id }, { $set: { lockedUntil, count: 0, windowStart: now, expiresAt: new Date(lockedUntil.getTime() + WINDOW_MS) } });
        return Math.ceil(LOCK_MS / 1000);
    }
    return 0;
}

export async function clearFailedAttempts(ip) {
    const col = await collection();
    await col.deleteOne({ _id: keyFor(ip) });
}
