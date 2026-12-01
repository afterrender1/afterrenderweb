// Daily renewal job for Hostinger's Node.js cron. Calls the site's /api/cron/subscriptions endpoint,
// which sends the renewal reminders and "plan ended" emails (and the team's summary).
// Needs CRON_SECRET in the environment (the same value the website uses). Optional: SITE_URL.

const base = (process.env.SITE_URL || process.env.BETTER_AUTH_URL || "https://www.afterrender.com").replace(/\/+$/, "");
const secret = process.env.CRON_SECRET;

async function main() {
    if (!secret) {
        console.error("CRON_SECRET is not set for this cron job.");
        return 1;
    }
    try {
        const res = await fetch(`${base}/api/cron/subscriptions`, {
            headers: { Authorization: `Bearer ${secret}` },
            signal: AbortSignal.timeout(55000),
        });
        const body = await res.text();
        console.log(new Date().toISOString(), res.status, body.slice(0, 300));
        return res.ok ? 0 : 1;
    } catch (err) {
        console.error(new Date().toISOString(), "Cron request failed:", err.message);
        return 1;
    }
}

main().then((code) => process.exit(code));
