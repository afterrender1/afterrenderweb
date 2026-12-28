"use client";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, AlertTriangle, BadgeCheck, ChevronRight, DollarSign, Users as UsersIcon } from "lucide-react";
import { Panel, Chip, Avatar, PageTitle, RefreshButton, StatCard, StatGrid, StatGridSkeleton, SearchField, FilterPills, NoMatches, Skeleton, EmptyState, Snackbar, friendlyError } from "./ui";
import { useUsers } from "./hooks";
import { customerHref, formatFull, formatRelative, useUrlState } from "./shared";
import { Muted } from "./detail";
import { SubState, displayName, num, subsWithState } from "./UserDetailPage";
import { ActivePlanBadge } from "@/components/PlanBadge";
import { formatUsd } from "@/app/lib/checkout";
import { daysLeftText, subscriptionState } from "@/app/lib/subscriptions";

// One customer row: opens their page (admin → Clients → customer)
const ListItem = ({ u, now }) => {
    const current = subsWithState(u, now).filter(({ state }) => state.key !== "cancelled");
    const main = current[0];
    return (
        <li>
            <Link
                href={customerHref(u.id)}
                className="group grid grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-cols-[40px_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_110px_16px] items-center gap-x-4 gap-y-1 px-3 sm:px-4 py-3 rounded-xl transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20"
            >
                <span className="relative">
                    <Avatar text={displayName(u)} src={u.image} />
                    {u.activeSessions > 0 && <span aria-hidden="true" title="Signed in" className="absolute bottom-0 right-0 size-3 rounded-full bg-emerald-500 ring-2 ring-white" />}
                </span>
                <span className="min-w-0">
                    <span className="flex items-center gap-1.5 min-w-0">
                        <span className="min-w-0 truncate text-sm font-semibold text-stone-900">{displayName(u)}</span>
                        <ActivePlanBadge subscriptions={u.subscriptions} now={now} size={15} />
                    </span>
                    {u.name && <span className="block truncate text-xs text-stone-500 mt-0.5">{u.email}</span>}
                    {/* Small screens: plan and chips under the name */}
                    <span className="lg:hidden mt-1 block truncate text-xs text-stone-600">
                        {main ? `${main.s.planName} · ${daysLeftText(main.state)}` : u.packages.length ? u.packages[0].itemName : <Muted>No active plan</Muted>}
                    </span>
                </span>
                <span className="hidden lg:block min-w-0 truncate text-[13px] text-stone-700">
                    {main ? (
                        <>
                            {main.s.planName} <span className="text-stone-500">· {daysLeftText(main.state)}</span>
                            {current.length > 1 && <span className="text-stone-400"> · +{current.length - 1} more</span>}
                        </>
                    ) : u.packages.length ? (
                        u.packages[0].itemName
                    ) : (
                        <Muted>No active plan</Muted>
                    )}
                </span>
                <span className="col-start-2 col-span-2 lg:col-start-auto lg:col-span-1 flex flex-wrap gap-1.5 min-w-0">
                    {u.blocked && <Chip dot="bg-red-500">Login paused</Chip>}
                    {main && <SubState state={main.state} />}
                    {current.length > 1 && <Chip dot="bg-stone-900">{current.length} plans</Chip>}
                    {!u.onboarding && <Chip dot="bg-amber-500">Onboarding pending</Chip>}
                </span>
                <span className="hidden lg:block text-right">
                    <span className="block text-sm font-semibold text-stone-900 tabular-nums">{formatUsd(u.lifetimeTotal)}</span>
                    <time dateTime={u.createdAt} title={`Joined ${formatFull(u.createdAt)}`} className="block text-xs text-stone-400 tabular-nums">
                        {formatRelative(u.createdAt)}
                    </time>
                </span>
                <ChevronRight size={16} aria-hidden="true" className="row-start-1 col-start-3 lg:row-start-auto lg:col-start-auto text-stone-300 transition-colors group-hover:text-stone-500" />
            </Link>
        </li>
    );
};

/* ---------- Page ---------- */

const FILTERS = [
    { id: "all", label: "All" },
    { id: "active", label: "Active plan" },
    { id: "attention", label: "Renewal due / expired" },
    { id: "pending", label: "Onboarding pending" },
    { id: "paused", label: "Login paused" },
];
const FILTER_IDS = new Set(FILTERS.map((f) => f.id));

export default function UsersPage() {
    const { data, error, isLoading, isValidating, mutate } = useUsers();
    const users = useMemo(() => data?.users ?? [], [data]);
    const router = useRouter();
    // One clock for the whole render, refreshed whenever the data refreshes
    const now = useMemo(() => (data ? new Date() : new Date(0)), [data]);

    // Filter lives in the URL (?filter=…). Each customer has their own page now: old ?user=… links go there.
    const [params, setParams] = useUrlState();
    const legacyUser = params.get("user");
    const filter = FILTER_IDS.has(params.get("filter")) ? params.get("filter") : "all";
    const setFilter = (id) => setParams({ filter: id === "all" ? null : id });

    useEffect(() => {
        if (legacyUser) router.replace(customerHref(legacyUser, { tab: params.get("tab"), sub: params.get("sub") }));
    }, [legacyUser, params, router]);

    const [query, setQuery] = useState("");
    const [toast, setToast] = useState(null);
    const closeToast = () => setToast(null);

    const flags = useMemo(
        () =>
            new Map(
                users.map((u) => {
                    const states = u.subscriptions.map((s) => subscriptionState(s, now).key);
                    return [u.id, { active: states.some((k) => k === "active" || k === "cancel_scheduled"), attention: states.some((k) => k === "renewal_due" || k === "expired") }];
                })
            ),
        [users, now]
    );

    const counts = useMemo(
        () => ({
            all: users.length,
            active: users.filter((u) => flags.get(u.id)?.active).length,
            attention: users.filter((u) => flags.get(u.id)?.attention).length,
            pending: users.filter((u) => !u.onboarding).length,
            paused: users.filter((u) => u.blocked).length,
        }),
        [users, flags]
    );

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return users.filter((u) => {
            const f = flags.get(u.id) || {};
            if (filter === "active" && !f.active) return false;
            if (filter === "attention" && !f.attention) return false;
            if (filter === "pending" && u.onboarding) return false;
            if (filter === "paused" && !u.blocked) return false;
            if (!q) return true;
            return [u.name, u.email, u.phone, u.instagram, ...u.subscriptions.map((s) => s.planName), ...u.invoices.map((r) => r.invoiceNumber)].some((v) =>
                String(v || "").toLowerCase().includes(q)
            );
        });
    }, [users, filter, query, flags]);

    const lifetimeAll = users.reduce((sum, u) => sum + u.lifetimeTotal, 0);

    const refresh = async () => {
        try {
            const res = await mutate();
            if (res) setToast({ type: "success", title: "Up to date", message: `${num(res.users?.length)} user${res.users?.length === 1 ? "" : "s"} loaded.` });
            else setToast({ type: "error", title: "Refresh failed", message: "Couldn't reach the server. Showing the last loaded list." });
        } catch (err) {
            setToast({ type: "error", title: "Refresh failed", message: friendlyError(err) });
        }
    };

    // Stat cards double as quick filters (click again to clear)
    const toggleFilter = (id) => setFilter(filter === id ? "all" : id);

    return (
        <div>
            <PageTitle
                title="Clients"
                description="Customers with a dashboard login: plans, editor, renewals, onboarding, shared edits and invoices. Dates in US Eastern time."
                actions={<RefreshButton onClick={refresh} spinning={isValidating} />}
            />

            {isLoading ? (
                <StatGridSkeleton />
            ) : (
                data && (
                    <StatGrid>
                        <StatCard icon={UsersIcon} label="Total users" value={num(counts.all)} note={`${num(counts.pending)} onboarding pending`} active={filter === "all"} onClick={() => setFilter("all")} />
                        <StatCard
                            icon={BadgeCheck}
                            label="With an active plan"
                            value={num(counts.active)}
                            note="Click to see only active plans"
                            active={filter === "active"}
                            onClick={() => toggleFilter("active")}
                        />
                        <StatCard
                            icon={AlertTriangle}
                            label="Renewal due / expired"
                            value={num(counts.attention)}
                            note={counts.attention ? "Needs a renewal" : "Nothing overdue"}
                            active={filter === "attention"}
                            onClick={() => toggleFilter("attention")}
                        />
                        <StatCard icon={DollarSign} label="Lifetime paid (all users)" value={formatUsd(lifetimeAll)} note="Paid invoices, all time" />
                    </StatGrid>
                )
            )}

            {error && !data ? (
                <EmptyState icon={AlertCircle} title="Couldn't load users" description={friendlyError(error)} action={<RefreshButton onClick={refresh} spinning={isValidating} label="Try again" />} />
            ) : !isLoading && users.length === 0 ? (
                <EmptyState title="No users yet" description="Customers appear here after you send them their dashboard login from Payment requests." />
            ) : (
                <Panel className="overflow-hidden min-w-0">
                    <div className="p-4 pb-3 border-b border-stone-100">
                        <div className="sm:max-w-md">
                            <SearchField value={query} onChange={setQuery} placeholder="Search name, email, phone, plan, invoice" label="Search users" />
                        </div>
                        <FilterPills filters={FILTERS} active={filter} counts={counts} onChange={setFilter} label="Filter users" />
                    </div>
                    {isLoading ? (
                        <div className="p-3 space-y-2" aria-hidden="true">
                            {Array.from({ length: 6 }, (_, i) => (
                                <Skeleton key={i} className="h-[68px] rounded-xl" />
                            ))}
                        </div>
                    ) : visible.length === 0 ? (
                        <NoMatches
                            hint={query ? "Try a different search." : "No users in this group."}
                            onClear={
                                query || filter !== "all"
                                    ? () => {
                                          setQuery("");
                                          setFilter("all");
                                      }
                                    : null
                            }
                        />
                    ) : (
                        <ul className="p-2 space-y-0.5">
                            <li aria-hidden="true" className="hidden lg:grid grid-cols-[40px_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_110px_16px] gap-x-4 px-4 pt-1 pb-2 text-xs font-medium text-stone-500">
                                <span />
                                <span>Customer</span>
                                <span>Plan</span>
                                <span>Status</span>
                                <span className="text-right">Paid · joined</span>
                                <span />
                            </li>
                            {visible.map((u) => (
                                <ListItem key={u.id} u={u} now={now} />
                            ))}
                        </ul>
                    )}
                </Panel>
            )}

            <Snackbar toast={toast} onClose={closeToast} />
        </div>
    );
}
