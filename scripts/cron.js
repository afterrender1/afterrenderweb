// Daily renewal job for Hostinger's Node.js cron. Calls the site's /api/cron/subscriptions endpoint,
// which sends the renewal reminders and "plan ended" emails (and the team's summary).
// Needs CRON_SECRET in the environment (the same value the website uses). Optional: SITE_URL.
//
// On a development machine (APP_ENV=development, in the environment or in the project's .env.local) the job only
// ever calls a local address (localhost) and stops otherwise, so a local run can't reach the production website.
// Anywhere else (production) it behaves exactly as before.
const fs = require("node:fs");
const path = require("node:path");

const PRODUCTION_URL = "https://www.afterrender.com";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

// .env.local values, only when that file marks this machine as development
function localDevelopmentEnv(file = path.join(__dirname, "..", ".env.local")) {
    if (!fs.existsSync(file)) return null;
    const env = {};
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
        const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
        if (m) env[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, "$2");
    }
    return env.APP_ENV === "development" ? env : null;
}

// Where to call and with which secret, or { error } when a development run would leave the machine
function resolveTarget(env = process.env, devFile = localDevelopmentEnv()) {
    const development = env.APP_ENV === "development" || Boolean(devFile);
    if (!development) {
        return { base: (env.SITE_URL || env.BETTER_AUTH_URL || PRODUCTION_URL).replace(/\/+$/, ""), secret: env.CRON_SECRET };
    }
    const pick = (key) => env[key] || devFile?.[key];
    const raw = pick("SITE_URL") || pick("BETTER_AUTH_URL");
    if (!raw) return { error: "Development cron needs SITE_URL or BETTER_AUTH_URL set to your local address (e.g. http://localhost:3000)." };
    let host;
    try {
        host = new URL(raw).hostname;
    } catch {
        return { error: "SITE_URL / BETTER_AUTH_URL is not a valid URL." };
    }
    if (!LOCAL_HOSTS.has(host)) return { error: `Refusing to call ${host}: on a development machine the cron job only calls localhost.` };
    return { base: raw.replace(/\/+$/, ""), secret: pick("CRON_SECRET") };
}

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

module.exports = { resolveTarget, localDevelopmentEnv, PRODUCTION_URL };

if (require.main === module) main().then((code) => process.exit(code));
