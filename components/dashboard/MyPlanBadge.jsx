"use client";
import { useBilling } from "./swr";
import { ActivePlanBadge } from "@/components/PlanBadge";

// The signed-in customer's Active plan badge, next to their name (nothing while loading or without a live plan)
export default function MyPlanBadge({ size = 20, className = "" }) {
    const { data } = useBilling();
    return data ? <ActivePlanBadge subscriptions={data.subscriptions} size={size} className={className} /> : null;
}
