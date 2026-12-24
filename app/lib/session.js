// Customer session helpers for server components. Cached per request, so the layout and the page
// share one lookup.
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentSession, isCustomerUser, isEditorUser, homeFor } from "@/app/lib/auth";

export const getSession = cache(async () => getCurrentSession(await headers()));

// Every dashboard page calls this before reading any data. The admin and editors have no customer dashboard.
export async function requireSession() {
    const session = await getSession();
    if (!session) redirect("/login");
    if (!isCustomerUser(session.user)) redirect(homeFor(session.user));
    return session;
}

// Every /editor page calls this. Other roles go to their own home.
export async function requireEditorSession() {
    const session = await getSession();
    if (!session) redirect("/login");
    if (!isEditorUser(session.user)) redirect(homeFor(session.user));
    return session;
}
