// Light abuse guard for public forms: a few submissions per IP per window (in memory, per server instance).
// Used by checkout and the ads page $15 box; each caller gets its own counter.
export function ipRateLimiter({ windowMs = 10 * 60 * 1000, max = 5 } = {}) {
    const hits = new Map();
    return (ip) => {
        const now = Date.now();
        for (const [key, entry] of hits) if (now - entry.start > windowMs) hits.delete(key);
        const entry = hits.get(ip) || { start: now, count: 0 };
        entry.count += 1;
        hits.set(ip, entry);
        return entry.count > max;
    };
}

export const clientIp = (req) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";

// The browser sends one random id per attempt (crypto.randomUUID): a retry with the same id is the same order
export const CHECKOUT_KEY_RE = /^[A-Za-z0-9-]{16,64}$/;
export const checkoutKeyOf = (value) => (CHECKOUT_KEY_RE.test(String(value ?? "")) ? String(value) : null);
