// Cloudinary account usage (Admin API /usage), for the admin panel and the daily usage check.
// Server only: the API key and secret never leave the server. Results are cached in memory so the
// admin panel and the cron job don't call the Admin API on every request.
//
// Env (all optional):
//   CLOUDINARY_USAGE_THRESHOLDS   warning levels in % of the plan's credits, default "70,85,95"
//   CLOUDINARY_USAGE_CACHE_MINUTES how long a result is reused, default 60
//
// Cloudinary updates these numbers about once a day and suspends an account on its own rules, so this
// is an early warning only: it can't guarantee that the account will never be suspended.

const DEFAULT_THRESHOLDS = [70, 85, 95];
const MIN_REFRESH_MS = 5 * 60 * 1000; // a forced refresh still waits at least 5 minutes

export const usageThresholds = () => {
    const parsed = String(process.env.CLOUDINARY_USAGE_THRESHOLDS || "")
        .split(",")
        .map((v) => Number(v.trim()))
        .filter((v) => Number.isFinite(v) && v > 0 && v <= 100)
        .sort((a, b) => a - b);
    return parsed.length === 3 ? parsed : DEFAULT_THRESHOLDS;
};

const cacheMs = () => {
    const minutes = Number(process.env.CLOUDINARY_USAGE_CACHE_MINUTES);
    return (Number.isFinite(minutes) && minutes >= 5 ? minutes : 60) * 60 * 1000;
};

// "ok" below the first threshold, then "warning", "high", "critical"
export const usageLevel = (percent, thresholds = usageThresholds()) => {
    if (percent == null) return "unknown";
    if (percent >= thresholds[2]) return "critical";
    if (percent >= thresholds[1]) return "high";
    if (percent >= thresholds[0]) return "warning";
    return "ok";
};

// Only the numbers the admin panel needs (no account identifiers beyond the plan name)
export const summarizeUsage = (raw, thresholds = usageThresholds()) => {
    const credits = raw.credits || {};
    const used = Number(credits.usage ?? 0);
    const limit = Number(credits.limit ?? 0) || null;
    const percent = credits.used_percent != null ? Number(credits.used_percent) : limit ? (used / limit) * 100 : null;
    return {
        plan: raw.plan || null,
        credits: { used, limit, remaining: limit != null ? Math.max(0, limit - used) : null, percent },
        bandwidthBytes: raw.bandwidth?.usage ?? null,
        storageBytes: raw.storage?.usage ?? null,
        transformations: raw.transformations?.usage ?? null,
        lastUpdated: raw.last_updated || null,
        thresholds,
        level: usageLevel(percent, thresholds),
    };
};

const cache = (globalThis.__cloudinaryUsageCache ??= { value: null, at: 0, pending: null });

async function fetchUsage() {
    const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
    if (!cloud || !key || !secret) throw new Error("Cloudinary isn't configured on the server.");
    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/usage`, {
        headers: { Authorization: "Basic " + Buffer.from(`${key}:${secret}`).toString("base64") },
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
    });
    if (!res.ok) {
        // Cloudinary's own reason (e.g. "disabled customer"); never includes the credentials
        const reason = res.headers.get("x-cld-error") || `HTTP ${res.status}`;
        throw new Error(`Cloudinary usage request failed: ${reason}`);
    }
    return summarizeUsage(await res.json());
}

// Cached usage summary. `force` refreshes it unless the last fetch is under 5 minutes old.
export async function getCloudinaryUsage({ force = false } = {}) {
    const age = Date.now() - cache.at;
    if (cache.value && (age < (force ? MIN_REFRESH_MS : cacheMs()))) return { ...cache.value, cached: true };
    cache.pending ??= fetchUsage()
        .then((value) => {
            cache.value = { ...value, fetchedAt: new Date().toISOString() };
            cache.at = Date.now();
            return cache.value;
        })
        .finally(() => {
            cache.pending = null;
        });
    return { ...(await cache.pending), cached: false };
}
