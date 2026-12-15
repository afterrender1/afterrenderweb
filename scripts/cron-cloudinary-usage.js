// Daily Cloudinary usage check for Hostinger's Node.js cron. Calls the site's /api/cron/cloudinary-usage
// endpoint, which emails the team when usage is at or above the first warning threshold.
// Same setup and the same development safeguard as scripts/cron.js (CRON_SECRET; localhost only on a
// development machine).
const { resolveTarget } = require("./cron.js");

async function main() {
    const { base, secret, error } = resolveTarget();
    if (error) {
        console.error(error);
        return 1;
    }
    if (!secret) {
        console.error("CRON_SECRET is not set for this cron job.");
        return 1;
    }
    try {
        const res = await fetch(`${base}/api/cron/cloudinary-usage`, {
            headers: { Authorization: `Bearer ${secret}` },
            signal: AbortSignal.timeout(55000),
        });
        console.log(new Date().toISOString(), res.status, (await res.text()).slice(0, 300));
        return res.ok ? 0 : 1;
    } catch (err) {
        console.error(new Date().toISOString(), "Usage check request failed:", err.message);
        return 1;
    }
}

if (require.main === module) main().then((code) => process.exit(code));
