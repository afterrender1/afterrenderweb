import { NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Admin APIs that must work before signing in
const ADMIN_PUBLIC_APIS = new Set(["/api/admin/login", "/api/admin/session"]);

const unauthorized = () => NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });

// First line of defence; every route handler still checks for itself.
//  - /api/admin/*: a session cookie is required (each handler then checks the session and the admin role)
//  - /dashboard/* and /api/dashboard/*: a customer session cookie is required (the pages and handlers
//    verify the session itself and only ever read that customer's own data)
//  - /editor/* and /api/editor/*: same, for editors (handlers check the editor role and only read
//    the work assigned to that editor)
// Admin and customer are separate roles on the same login system: a customer session never passes an admin check.
export function proxy(request) {
    const { pathname } = request.nextUrl;

    if (pathname.startsWith("/api/admin/")) {
        if (ADMIN_PUBLIC_APIS.has(pathname)) return NextResponse.next();
        return getSessionCookie(request) ? NextResponse.next() : unauthorized();
    }

    if (pathname.startsWith("/api/dashboard/") || pathname.startsWith("/api/editor/")) {
        return getSessionCookie(request) ? NextResponse.next() : unauthorized();
    }

    // /dashboard and /editor pages: no session cookie → straight to /login with a real HTTP redirect
    if (!getSessionCookie(request)) {
        return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
}

export const config = {
    matcher: ["/dashboard/:path*", "/editor/:path*", "/api/admin/:path*", "/api/dashboard/:path*", "/api/editor/:path*"],
};
