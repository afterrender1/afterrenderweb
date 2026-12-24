import { NextResponse } from "next/server";
import { auth, getCurrentSession } from "@/app/lib/auth";
import { SignupError, createSignupAccount, sendSignupCode, verifySignupCode } from "@/app/lib/signup";

export const dynamic = "force-dynamic";

// POST { step: "send", email } | { step: "verify", email, code } | { step: "create", email, code, name, password }
// Rules (code length, expiry, tries) live in app/lib/signup.js; this route adds a per-IP limit on top.

const WINDOW_MS = 10 * 60 * 1000;
const LIMITS = { send: 10, check: 30 }; // per IP per window (per server instance)
const hits = new Map();
const rateLimited = (key, max) => {
    const now = Date.now();
    for (const [k, entry] of hits) if (now - entry.start > WINDOW_MS) hits.delete(k);
    const entry = hits.get(key) || { start: now, count: 0 };
    entry.count += 1;
    hits.set(key, entry);
    return entry.count > max;
};

const fail = (status, error, extra) => NextResponse.json({ success: false, error, ...extra }, { status });

export async function POST(req) {
    const body = await req.json().catch(() => null);
    const step = body?.step;
    if (!["send", "verify", "create"].includes(step)) return fail(400, "Invalid request.");

    // Someone already signed in has an account
    if (await getCurrentSession(req.headers)) return fail(409, "You're already signed in.", { signedIn: true });

    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
    const bucket = step === "send" ? "send" : "check";
    if (rateLimited(`${bucket}:${ip}`, LIMITS[bucket])) return fail(429, "Too many attempts. Please wait a few minutes and try again.");

    try {
        const ctx = await auth.$context;
        if (step === "send") return NextResponse.json({ success: true, ...(await sendSignupCode(ctx, body.email)) });
        if (step === "verify") return NextResponse.json({ success: true, ...(await verifySignupCode(ctx, body.email, body.code)) });
        return NextResponse.json({ success: true, ...(await createSignupAccount(ctx, body)) }, { status: 201 });
    } catch (err) {
        if (err instanceof SignupError) return fail(err.status, err.message, err.extra);
        console.error(`Sign-up (${step}) failed:`, err);
        return fail(500, "Something went wrong on our side. Please try again in a moment.");
    }
}
