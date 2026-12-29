"use client";
import { useCallback, useMemo } from "react";
import useSWR from "swr";
import { activePlanOf } from "@/app/lib/subscriptions";

export const KEYS = {
    reviews: "/api/video-reviews",
    portfolio: "/api/portfolio",
    events: "/api/events",
    palettes: "/api/palettes",
    blogs: "/api/blog",
    dashboard: "/api/admin/dashboard",
    paymentRequests: "/api/admin/payment-requests",
    users: "/api/admin/users",
    renewals: "/api/admin/renewals",
    catalog: "/api/admin/catalog",
};

// Updates one list inside the cached response ({ success, <field> }) without refetching
export const setList = (mutate, field, fn) =>
    mutate((d) => d && { ...d, [field]: fn(d[field] || []) }, { revalidate: false });

// The cache keeps the raw API shape; `list` is just the array, and `isLoading` is
// true only while there is nothing cached yet (so revisits never flash a skeleton).
const useList = (key, field, options) => {
    const { data, error, isLoading, mutate } = useSWR(key, options);
    return { list: data?.[field] ?? [], isLoading, error, mutate };
};

export const useVideoReviews = (options) => useList(KEYS.reviews, "reviews", options);
export const usePortfolio = (options) => useList(KEYS.portfolio, "items", options);
export const useEvents = () => useList(KEYS.events, "events");
export const usePalettes = () => useList(KEYS.palettes, "palettes");
// Whole dashboard payload; refetched on focus like the other admin lists
export const useDashboard = () => useSWR(KEYS.dashboard);
// Checkout requests ({ requests, total, unread }). Polled every minute so new ones show up
// (and the sidebar unread badge stays current) without a reload.
export const usePaymentRequests = () => useSWR(KEYS.paymentRequests, { refreshInterval: 60_000 });
// Customer dashboard accounts with their plan and onboarding answers
export const useUsers = () => useSWR(KEYS.users);
// One customer in full (admin → Clients → customer page)
export const customerKey = (id) => `${KEYS.users}/${id}`;
export const isCustomerKey = (key) => typeof key === "string" && key.startsWith(`${KEYS.users}/`);
export const useCustomer = (id) => useSWR(id ? customerKey(id) : null);

// The live plan of a customer (by user id, then email), or null: drives the Active plan badge on admin lists
export const useActivePlans = () => {
    const { data } = useUsers();
    const plans = useMemo(() => {
        const now = new Date();
        const map = new Map();
        for (const u of data?.users || []) {
            const plan = activePlanOf(u.subscriptions, now);
            if (!plan) continue;
            map.set(String(u.id), plan);
            map.set(String(u.email || "").toLowerCase(), plan);
        }
        return map;
    }, [data]);
    return useCallback((userId, email) => plans.get(String(userId || "")) || plans.get(String(email || "").toLowerCase()) || null, [plans]);
};
// Subscriptions ending soon / ended (polled so the sidebar badge stays current)
export const useRenewals = () => useSWR(KEYS.renewals, { refreshInterval: 5 * 60_000 });
// Plans × periods at today's price, for the renewal / change-plan pickers
export const useCatalog = (enabled = true) => useSWR(enabled ? KEYS.catalog : null);
// Only fetched while the manage modal is open
export const useBlogs = (enabled) => useList(enabled ? KEYS.blogs : null, "blogs");

// Profile photo for a payment request (matched to its customer by user id, then email), or null
export const useUserPhotos = () => {
    const { data } = useUsers();
    const photos = new Map();
    for (const u of data?.users || []) {
        if (!u.image) continue;
        photos.set(String(u.id), u.image);
        photos.set(String(u.email || "").toLowerCase(), u.image);
    }
    return (r) => photos.get(String(r?.userId || "")) || photos.get(String(r?.email || "").toLowerCase()) || null;
};

// Editors with their load (Editors page, editor pickers)
export const useEditors = () => useSWR("/api/admin/editors");
// Every video on the production board, plus the editors to filter by
export const useProduction = () => useSWR("/api/admin/production", { refreshInterval: 60_000 });
// Dashboard numbers for the production side (MRR, due today, activity)
// Support tickets: every ticket (the page filters locally) plus counts; polled so the sidebar badge stays current
export const TICKETS_KEY = "/api/admin/tickets?status=all";
export const useTickets = () => useSWR(TICKETS_KEY, { refreshInterval: 60_000 });
export const ticketKey = (id) => `/api/admin/tickets/${encodeURIComponent(String(id))}`;
export const useTicket = (id) => useSWR(id ? ticketKey(id) : null);

export const useProductionOverview = () => useSWR("/api/admin/production/overview", { refreshInterval: 60_000 });
