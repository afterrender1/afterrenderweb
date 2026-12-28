import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { auth, getCurrentSession, isAdminUser, ADMIN_SESSION_SECONDS } from "@/app/lib/auth";
import { clearFailedAttempts, clientIp, lockedForSeconds, recordFailedAttempt } from "@/app/lib/adminLoginLimit";

// Better Auth endpoints: /api/auth/sign-in/email, /api/auth/sign-out, /api/auth/request-password-reset, …
const handler = toNextJsHandler(auth);

// Endpoints that work without a session (or end one): the admin 24-hour cap below doesn't apply to them
const OPEN_PATHS = ["/sign-in/", "/sign-out", "/request-password-reset", "/reset-password", "/callback/", "/get-session", "/error", "/ok"];
const pathOf = (req) => new URL(req.url).pathname.replace(/^\/api\/auth/, "");

// The admin login page (/api/admin/login) locks an IP out after 5 failed attempts. The public sign-in endpoint
// enforces the same lock (same MongoDB records) whenever the email belongs to the admin, so it can't be used to
// guess the admin password without the limit. Other accounts keep Better Auth's own rate limit.
async function signInEmail(req) {
    const body = await req
        .clone()
        .json()
        .catch(() => null);
    const email = String(body?.email || "")
        .trim()
        .toLowerCase();
    let isAdmin = false;
    try {
        const ctx = await auth.$context;
        isAdmin = Boolean(email) && isAdminUser((await ctx.internalAdapter.findUserByEmail(email))?.user);
    } catch (err) {
        // Fail closed: without knowing whether this is the admin, the lockout can't be enforced
        console.error("Sign-in: account lookup failed:", err);
        return NextResponse.json({ message: "Please try again in a moment." }, { status: 503 });
    }
    if (!isAdmin) return handler.POST(req);

    const ip = clientIp(req);
    try {
        const wait = await lockedForSeconds(ip);
        if (wait) return NextResponse.json({ message: "Too many failed attempts. Try again later.", code: "TOO_MANY_ATTEMPTS" }, { status: 429, headers: { "Retry-After": String(wait) } });
    } catch (err) {
        console.error("Sign-in: admin rate limit check failed:", err);
        return NextResponse.json({ message: "Please try again in a moment." }, { status: 503 });
    }
    const res = await handler.POST(req);
    try {
        if (res.ok) await clearFailedAttempts(ip);
        else await recordFailedAttempt(ip);
    } catch (err) {
        console.error("Sign-in: admin attempt not recorded:", err);
    }
    return res;
}

// Admin sessions never last past 24 hours from sign-in (getAdminSession enforces it for the admin APIs). Better Auth
// itself keeps sessions for 7 days, so the same cap is applied here to its own session-using endpoints (change
// password, update user, list / revoke sessions, …): an older admin session is ended and the request refused.
async function staleAdminSession(req) {
    const path = pathOf(req);
    if (OPEN_PATHS.some((p) => path.startsWith(p))) return null;
    const session = await getCurrentSession(req.headers);
    if (!isAdminUser(session?.user)) return null;
    const startedAt = new Date(session.session?.createdAt || 0).getTime();
    if (Date.now() - startedAt <= ADMIN_SESSION_SECONDS * 1000) return null;
    try {
        const ctx = await auth.$context;
        await ctx.internalAdapter.deleteSession(session.session.token);
    } catch (err) {
        console.error("Auth: ending an expired admin session failed:", err);
    }
    return NextResponse.json({ message: "Your admin session has expired. Please log in again.", code: "SESSION_EXPIRED" }, { status: 401 });
}

export async function GET(req) {
    return (await staleAdminSession(req)) || handler.GET(req);
}

export async function POST(req) {
    if (pathOf(req) === "/sign-in/email") return signInEmail(req);
    return (await staleAdminSession(req)) || handler.POST(req);
}
