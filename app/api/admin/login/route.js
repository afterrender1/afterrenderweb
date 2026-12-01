import { NextResponse } from "next/server";
import { auth, isAdminUser } from "@/app/lib/auth";
import { clearFailedAttempts, clientIp, lockedForSeconds, recordFailedAttempt } from "@/app/lib/adminLoginLimit";

export const dynamic = "force-dynamic";

const denied = () => NextResponse.json({ success: false, error: "Access denied" }, { status: 401 });

const lockedResponse = (seconds) =>
    NextResponse.json(
        { success: false, error: `Too many failed attempts. Try again in ${Math.ceil(seconds / 60)} minute${seconds > 60 ? "s" : ""}.` },
        { status: 429, headers: { "Retry-After": String(seconds) } }
    );

// Copies Better Auth's Set-Cookie headers onto our response
const withCookies = (from, to) => {
    for (const cookie of from.headers.getSetCookie()) to.headers.append("Set-Cookie", cookie);
    return to;
};

// Admin sign-in (Better Auth account with role "admin"). Same form as before; the account and password
// now live in the database, and the password can be reset by email.
// 5 failed attempts from one IP → 15-minute lockout (stored in MongoDB).
export async function POST(req) {
    const ip = clientIp(req);
    try {
        const wait = await lockedForSeconds(ip);
        if (wait) return lockedResponse(wait);
    } catch (err) {
        // Fail closed: without the limiter we don't accept password guesses
        console.error("Admin login: rate limit check failed:", err);
        return NextResponse.json({ success: false, error: "Please try again in a moment." }, { status: 503 });
    }

    const { email, password } = await req.json().catch(() => ({}));
    const fail = async () => {
        try {
            const lockedNow = await recordFailedAttempt(ip);
            if (lockedNow) return lockedResponse(lockedNow);
        } catch (err) {
            console.error("Admin login: failed to record attempt:", err);
        }
        return denied();
    };
    if (!email || !password) return fail();

    let result;
    try {
        result = await auth.api.signInEmail({ body: { email: String(email), password: String(password) }, headers: req.headers, asResponse: true });
    } catch (err) {
        console.error("Admin login: sign-in failed:", err);
        return fail();
    }
    if (!result.ok) return fail();

    const data = await result.json().catch(() => null);
    if (!isAdminUser(data?.user)) {
        // A customer account used the admin form: end the session that was just created, keep no cookie
        if (data?.token) {
            const ctx = await auth.$context;
            await ctx.internalAdapter.deleteSession(data.token).catch(() => {});
        }
        return fail();
    }

    await clearFailedAttempts(ip).catch((err) => console.error("Admin login: failed to clear attempts:", err));
    return withCookies(result, NextResponse.json({ success: true }));
}

// Admin sign-out: ends the Better Auth session and clears its cookie
export async function DELETE(req) {
    try {
        const result = await auth.api.signOut({ headers: req.headers, asResponse: true });
        return withCookies(result, NextResponse.json({ success: true }));
    } catch {
        return NextResponse.json({ success: true });
    }
}
