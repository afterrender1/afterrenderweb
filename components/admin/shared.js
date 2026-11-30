"use client";
// Small helpers shared by the admin list/detail pages (Payment requests, Users)
import { useSyncExternalStore } from "react";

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
