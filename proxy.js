import { NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { ADMIN_COOKIE, isValidSessionToken } from "@/app/lib/adminAuth";

// Admin APIs that must work before signing in
const ADMIN_PUBLIC_APIS = new Set(["/api/admin/login", "/api/admin/session"]);

const unauthorized = () => NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });

// First line of defence; every route handler still checks for itself.
//  - /api/admin/*: a valid (signed, unexpired) admin session is required
//  - /dashboard/* and /api/dashboard/*: a customer session cookie is required (the pages and handlers
//    verify the session itself and only ever read that customer's own data)
// Admin and customer sessions are separate cookies; neither one grants the other's access.
export function proxy(request) {
    const { pathname } = request.nextUrl;

    if (pathname.startsWith("/api/admin/")) {
        if (ADMIN_PUBLIC_APIS.has(pathname)) return NextResponse.next();
        return isValidSessionToken(request.cookies.get(ADMIN_COOKIE)?.value) ? NextResponse.next() : unauthorized();
    }

    if (pathname.startsWith("/api/dashboard/")) {
        return getSessionCookie(request) ? NextResponse.next() : unauthorized();
    }

    // /dashboard pages: no session cookie → straight to /login with a real HTTP redirect
    if (!getSessionCookie(request)) {
        return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
}

export const config = {
    matcher: ["/dashboard/:path*", "/api/admin/:path*", "/api/dashboard/:path*"],
};
