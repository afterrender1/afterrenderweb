import { NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Fast path only: no session cookie → straight to /login with a real HTTP redirect.
// This does NOT verify the session; /dashboard still checks it on the server on every request.
export function proxy(request) {
    if (!getSessionCookie(request)) {
        return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
}

export const config = {
    matcher: ["/dashboard/:path*"],
};
