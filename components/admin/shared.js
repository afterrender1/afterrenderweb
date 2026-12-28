"use client";
// Small helpers shared by the admin list/detail pages (Payment requests, Users)
import { useCallback, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export const formatFull = (value) =>
    new Date(value).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export const formatShort = (value) => new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export const formatDate = (value) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// "Just now", "12m ago", "3h ago", "Yesterday", "Nov 28", "Nov 28, 2025"
export const formatRelative = (value) => {
    const date = new Date(value);
    const min = Math.floor((Date.now() - date.getTime()) / 60000);
    if (min < 1) return "Just now";
    if (min < 60) return `${min}m ago`;
    const hours = Math.floor(min / 60);
    if (hours < 24) return `${hours}h ago`;
    if (hours < 48) return "Yesterday";
    const sameYear = date.getFullYear() === new Date().getFullYear();
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
};

// lg+ shows the detail next to the list; smaller screens open it in a bottom sheet
const LG_QUERY = "(min-width: 1024px)";
const subscribeLg = (cb) => {
    const mq = window.matchMedia(LG_QUERY);
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
};
export const useIsDesktop = () =>
    useSyncExternalStore(
        subscribeLg,
        () => window.matchMedia(LG_QUERY).matches,
        () => false
    );

/* ---------- Cross-page links (by record id, never by name) ---------- */

export const customerHref = (userId, { tab, sub } = {}) => {
    const p = new URLSearchParams();
    if (tab) p.set("tab", tab);
    if (sub) p.set("sub", String(sub));
    const qs = p.toString();
    return `/admin/users/${encodeURIComponent(String(userId))}${qs ? `?${qs}` : ""}`;
};
export const requestHref = (requestId) => `/admin/payment-requests?${new URLSearchParams({ request: String(requestId) })}`;

// Page state kept in the URL (selected record, filter, tab), so links can open a record and Back restores it.
// replaceState keeps it out of the history stack; Next.js keeps useSearchParams in step with it.
export function useUrlState() {
    const params = useSearchParams();
    const pathname = usePathname();
    const set = useCallback(
        (changes) => {
            const next = new URLSearchParams(window.location.search);
            for (const [k, v] of Object.entries(changes)) {
                if (v === null || v === undefined || v === "") next.delete(k);
                else next.set(k, String(v));
            }
            const qs = next.toString();
            window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
        },
        [pathname]
    );
    return [params, set];
}
