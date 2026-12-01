// Admin access checks. Server only.
//
// The admin is a Better Auth user with role "admin" (stored in the database, created once, password
// resettable by email). Every admin API calls isAdminRequest(); a customer session never passes it.
import { getCurrentSession, isAdminUser, ADMIN_SESSION_SECONDS } from "@/app/lib/auth";

// The admin's session for this request, or null (no session, a customer's session, or an admin
// session older than 24 hours: admin sessions never stretch past 24h from sign-in, even when refreshed)
export async function getAdminSession(headers) {
    const session = await getCurrentSession(headers);
    if (!isAdminUser(session?.user)) return null;
    const startedAt = new Date(session.session?.createdAt || 0).getTime();
    if (Date.now() - startedAt > ADMIN_SESSION_SECONDS * 1000) return null;
    return session;
}

export async function isAdminRequest(req) {
    return Boolean(await getAdminSession(req.headers));
}
