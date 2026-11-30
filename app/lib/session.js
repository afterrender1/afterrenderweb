// Customer session helpers for server components. Cached per request, so the layout and the page
// share one lookup.
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/app/lib/auth";

export const getSession = cache(async () => getCurrentSession(await headers()));

// Every dashboard page calls this before reading any data
export async function requireSession() {
    const session = await getSession();
    if (!session) redirect("/login");
    return session;
}
