// Customer session helpers for server components. Cached per request, so the layout and the page
// share one lookup.
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentSession, isAdminUser } from "@/app/lib/auth";

export const getSession = cache(async () => getCurrentSession(await headers()));

// Every dashboard page calls this before reading any data. The admin account has no customer dashboard.
export async function requireSession() {
    const session = await getSession();
    if (!session) redirect("/login");
    if (isAdminUser(session.user)) redirect("/admin");
    return session;
}
