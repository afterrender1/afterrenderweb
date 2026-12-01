import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminCookieOptions, checkCredentials, createSessionToken, isAdminConfigured } from "@/app/lib/adminAuth";
import { clearFailedAttempts, clientIp, lockedForSeconds, recordFailedAttempt } from "@/app/lib/adminLoginLimit";

export const dynamic = "force-dynamic";

const lockedResponse = (seconds) =>
    NextResponse.json(
        { success: false, error: `Too many failed attempts. Try again in ${Math.ceil(seconds / 60)} minute${seconds > 60 ? "s" : ""}.` },
        { status: 429, headers: { "Retry-After": String(seconds) } }
    );

// Admin sign-in. Only touches the admin cookie, never the customer (Better Auth) cookies.
export async function POST(req) {
    if (!isAdminConfigured()) {
        console.error("Admin login: ADMIN_EMAIL / ADMIN_PASSWORD are not set");
        return NextResponse.json({ success: false, error: "Access denied" }, { status: 401 });
    }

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
    if (!email || !password || !checkCredentials(email, password)) {
        try {
            const lockedNow = await recordFailedAttempt(ip);
            if (lockedNow) return lockedResponse(lockedNow);
        } catch (err) {
            console.error("Admin login: failed to record attempt:", err);
        }
        return NextResponse.json({ success: false, error: "Access denied" }, { status: 401 });
    }

    await clearFailedAttempts(ip).catch((err) => console.error("Admin login: failed to clear attempts:", err));
    const res = NextResponse.json({ success: true });
    res.cookies.set(ADMIN_COOKIE, createSessionToken(), adminCookieOptions());
    return res;
}

// Admin sign-out: clears only the admin cookie
export async function DELETE() {
    const res = NextResponse.json({ success: true });
    res.cookies.set(ADMIN_COOKIE, "", adminCookieOptions(0));
    return res;
}
