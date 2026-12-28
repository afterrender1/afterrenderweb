import { NextResponse } from "next/server";
import { getCustomerSession } from "@/app/lib/auth";
import { getCheckoutAccount } from "@/app/lib/checkoutAccount";
import { checkoutKeyOf, clientIp, ipRateLimiter } from "@/app/lib/rateLimit";

export const dynamic = "force-dynamic";

const rateLimited = ipRateLimiter();
const fail = (status, error) => NextResponse.json({ success: false, error }, { status });
const unavailable = () => fail(503, "We couldn't place your order right now. Please try again in a moment.");

// The $15 box on the ads page: { name, email, footageLink?, checkoutKey, elapsed, ar_check }. No login needed.
// Creates the order for the admin to send a payment link (nothing is charged here). Same bot, rate-limit and retry
// protection as checkout. A signed-in customer always orders with their account email, whatever was typed.
export async function POST(req) {
    let body;
    try {
        body = await req.json();
    } catch {
        return fail(400, "Invalid request");
    }

    let account = null;
    try {
        const session = await getCustomerSession(req.headers);
        if (session) account = await getCheckoutAccount(session);
    } catch (err) {
        console.error("Test order: failed to load the signed-in account:", err);
        return unavailable();
    }

    // Bot checks: the hidden field was filled, or the form went out faster than a person can fill it
    const tooFast = !account && typeof body?.elapsed === "number" && body.elapsed < 1000;
    if (body?.ar_check || tooFast) return fail(400, "We couldn't place your order. Please refresh the page and try again.");
    if (rateLimited(clientIp(req))) return fail(429, "Too many requests. Please try again in a few minutes.");

    try {
        const { createGuestTestOrder } = await import("@/app/lib/testEdits");
        const res = await createGuestTestOrder(
            { name: body?.name, email: body?.email, footageLink: body?.footageLink },
            { account: account && { userId: account.userId, email: account.email, name: `${account.firstName || ""} ${account.lastName || ""}`.trim() }, checkoutKey: checkoutKeyOf(body?.checkoutKey) }
        );
        return NextResponse.json({ success: true, ...res, signedIn: Boolean(account) });
    } catch (err) {
        if (err?.status && err.status < 500) return fail(err.status, err.message);
        console.error("Test order: failed to save:", err);
        return unavailable();
    }
}
