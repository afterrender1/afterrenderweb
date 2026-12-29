"use client";
// Dashboard data cache (SWR). Pages show cached data instantly and refresh it quietly in the background.
// The cache lives in memory only and is created fresh each time the dashboard opens, so it never
// outlives a sign-out or carries one customer's data to another.
import React from "react";
import useSWR, { SWRConfig } from "swr";

export const KEYS = {
    billing: "/api/dashboard/billing",
    edits: "/api/dashboard/edits",
    videos: "/api/dashboard/videos",
    videoHistory: "/api/dashboard/videos/history",
    testEdit: "/api/dashboard/test-edit",
    tickets: "/api/dashboard/tickets",
    ticketUnread: "/api/dashboard/tickets?summary=1",
};

const fetcher = async (url) => {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
        const err = new Error(data?.error || `Request failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
};

const newCache = () => new Map();

export function DashboardSWR({ children }) {
    return (
        <SWRConfig
            value={{
                provider: newCache,
                fetcher,
                revalidateOnFocus: true, // coming back to the tab refreshes quietly
                revalidateIfStale: true, // cached data shows at once, then updates
                dedupingInterval: 15_000,
                focusThrottleInterval: 30_000,
                keepPreviousData: true,
                errorRetryCount: 2,
                shouldRetryOnError: (err) => err?.status !== 401 && err?.status !== 404,
                onError: (err) => {
                    // Session ended: a full page load back to /login (also drops everything in the cache)
                    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                    if (err?.status === 401 && typeof window !== "undefined") window.location.href = "/login";
                },
            }}
        >
            {children}
        </SWRConfig>
    );
}

export const useBilling = () => useSWR(KEYS.billing);
export const useEditsData = () => useSWR(KEYS.edits);
// Video requests + what the plan allows (polled so a delivery shows up without a reload)
export const useVideos = () => useSWR(KEYS.videos, { refreshInterval: 60_000 });
// The $15 test edit: offer, order, its video and the plan credit
export const useTestEdit = () => useSWR(KEYS.testEdit, { refreshInterval: 60_000 });

// Support tickets. Loading the full list marks team replies as read, so it only runs on the Messages page (never
// prefetched); the sidebar dot polls the read-only unread count instead.
export const useTickets = () => useSWR(KEYS.tickets);
export const useTicketUnread = () => useSWR(KEYS.ticketUnread, { refreshInterval: 60_000 });

// Loads everything once the dashboard opens, so every page is already cached when you get to it
export function Prefetch() {
    useBilling();
    useEditsData();
    useVideos();
    useTestEdit();
    return null;
}
