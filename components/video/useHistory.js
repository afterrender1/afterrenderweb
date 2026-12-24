"use client";
import useSWRInfinite from "swr/infinite";

// Delivered-video history, one page at a time ("Load more"). `base` is the list URL with its filters;
// null means don't load. Pages are chained by the cursor each page returns, so new deliveries never shift them.
// `fetcher` is optional: without it the nearest SWRConfig's fetcher is used.
export function useHistory(base, fetcher) {
    const res = useSWRInfinite(
        (index, previous) => {
            if (!base) return null;
            if (index === 0) return base;
            if (!previous?.next) return null;
            return `${base}${base.includes("?") ? "&" : "?"}before=${encodeURIComponent(previous.next)}`;
        },
        {
            ...(fetcher ? { fetcher } : {}),
            revalidateFirstPage: true,
            revalidateOnFocus: false,
            keepPreviousData: false, // a new filter shows a loading state, never the old filter's rows
        }
    );
    const pages = res.data || [];
    const seen = new Set();
    // A delivery between two page loads can repeat a row: keep the first copy
    const videos = pages.flatMap((p) => p?.videos || []).filter((v) => !seen.has(v.id) && seen.add(v.id));
    const loadingMore = res.size > 0 && pages.length > 0 && typeof pages[res.size - 1] === "undefined";
    return {
        videos,
        loading: res.isLoading,
        loadingMore,
        hasMore: Boolean(pages[pages.length - 1]?.next),
        error: res.error,
        loadMore: () => res.setSize(res.size + 1),
        refresh: () => res.mutate(),
    };
}

// The last `count` months as { value: "YYYY-MM", label: "December 2026" }, newest first (for month filters)
export function recentMonths(count = 12, now = new Date()) {
    return Array.from({ length: count }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        return {
            value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
            label: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
        };
    });
}
