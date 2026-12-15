// Runtime media settings, changed from the admin panel without a rebuild. Server only.
//
//   protection  media protection mode: no video loads, even on click (for critical Cloudinary usage)
//   renditions  click-to-play videos use the optimized 720p H.264 rendition instead of the original
//               file (turn on only after the renditions have been generated:
//               scripts/generate-video-renditions.mjs)
//
// Stored as ONE document { _id: "media" } in the "sitesettings" collection through the native driver:
// no Mongoose model, so no index is ever created automatically; the collection only appears the first
// time the admin saves a setting. Missing document = defaults (everything off).
// NEXT_PUBLIC_MEDIA_PROTECTION=on (build time) still forces protection on, whatever is saved.
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import { MEDIA_PROTECTION as FORCED_PROTECTION } from "@/app/lib/mediaPolicy";

export const MEDIA_SETTINGS_DEFAULTS = Object.freeze({ protection: false, renditions: false });
const COLLECTION = "sitesettings";
const DOC_ID = "media";
const CACHE_MS = 30 * 1000;

const cache = (globalThis.__mediaSettingsCache ??= { value: null, at: 0 });

const normalize = (doc) => ({
    protection: FORCED_PROTECTION || Boolean(doc?.protection),
    renditions: Boolean(doc?.renditions),
    forcedProtection: FORCED_PROTECTION,
    updatedAt: doc?.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
});

const collection = async () => {
    await dbConnect();
    return mongoose.connection.db.collection(COLLECTION);
};

// Cached for 30 seconds per server process, so public pages cost at most one tiny read per 30s
export async function getMediaSettings({ fresh = false } = {}) {
    if (!fresh && cache.value && Date.now() - cache.at < CACHE_MS) return cache.value;
    try {
        const doc = await (await collection()).findOne({ _id: DOC_ID });
        cache.value = normalize(doc);
        cache.at = Date.now();
    } catch (err) {
        console.error("Failed to read media settings:", err.message);
        // Keep the last known value; if there is none, the safe defaults (plus the forced env value)
        cache.value ??= normalize(null);
    }
    return cache.value;
}

// Admin only (the route checks the session). Only the known boolean fields are accepted.
export async function updateMediaSettings(changes, { by } = {}) {
    const $set = { updatedAt: new Date() };
    for (const key of Object.keys(MEDIA_SETTINGS_DEFAULTS)) {
        if (key in changes) {
            if (typeof changes[key] !== "boolean") throw new TypeError(`${key} must be true or false`);
            $set[key] = changes[key];
        }
    }
    if (Object.keys($set).length === 1) throw new TypeError("Nothing to update");
    if (by) $set.updatedBy = String(by);
    await (await collection()).updateOne({ _id: DOC_ID }, { $set }, { upsert: true });
    cache.value = null;
    return getMediaSettings({ fresh: true });
}
