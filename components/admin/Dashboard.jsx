"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    LabelList,
} from "recharts";
import {
    FileText,
    Globe,
    Video,
    PartyPopper,
    Palette,
    RefreshCw,
    AlertCircle,
    ArrowUpRight,
    ArrowRight,
    Search,
    DollarSign,
    ReceiptText,
    Users,
    MonitorSmartphone,
} from "lucide-react";
import { Skeleton, EmptyState, secondaryBtn, friendlyError } from "./ui";
import { useDashboard, usePaymentRequests, useUsers, useRenewals } from "./hooks";
import { RequestStatus, STATUS_LABEL } from "./detail";
import { formatRelative } from "./shared";
import { formatUsd, REQUEST_STATUSES } from "@/app/lib/checkout";
import { STATE_META, daysLeftText, formatDay, subscriptionState } from "@/app/lib/subscriptions";

/* ---------- Chart tokens: monochrome, like the reference ----------
   Three stone steps far enough apart in lightness to tell apart without color. */
const SERIES = [
    { key: "blogs", label: "Blogs", color: "#1c1917" },
    { key: "portfolio", label: "Portfolio", color: "#78716c" },
    { key: "reviews", label: "Video reviews", color: "#b5b0aa" },
];
const INK = "#1c1917";
const INK_MUTED = "#8a847e";
const GRID = "#eeedeb";
const SURFACE = "#ffffff";
const TICK = { fill: INK_MUTED, fontSize: 12 };
const DAY_MS = 24 * 60 * 60 * 1000;

const RANGES = [
    { id: 12, label: "12 months" },
    { id: 6, label: "6 months" },
    { id: 3, label: "3 months" },
];

const STATUS_BAR = { new: "bg-blue-500", link_sent: "bg-amber-500", paid: "bg-emerald-500", cancelled: "bg-stone-400" };
const TONE_DOT = { green: "bg-emerald-500", red: "bg-red-500", gray: "bg-stone-400" };

const monthDate = (key) => new Date(`${key}-01T00:00:00.000Z`);
const monthShort = (key) => monthDate(key).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
const monthLong = (key) => monthDate(key).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const monthKeyOf = (value) => {
    const d = new Date(value);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
const formatDate = (value) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const formatDateTime = (value) =>
    new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const num = (n) => Number(n || 0).toLocaleString("en-US");
const plural = (n, word) => `${num(n)} ${word}${n === 1 ? "" : "s"}`;
const initials = (text = "") =>
    text
        .replace(/@.*/, "")
        .split(/[\s._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join("") || "?";

/* ---------- Pieces ---------- */

const Panel = ({ className = "", children }) => (
    <div className={`bg-white border border-stone-200 rounded-2xl shadow-[0_1px_2px_rgba(28,25,23,0.04)] ${className}`}>{children}</div>
);

const SectionHead = ({ title, description, action, className = "" }) => (
    <div className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${className}`}>
        <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">{title}</h2>
            {description && <p className="text-sm text-stone-500 mt-0.5">{description}</p>}
        </div>
        {action}
    </div>
);

const ViewAll = ({ href, children = "View all" }) => (
    <Link
        href={href}
        className="inline-flex items-center gap-1 text-sm font-semibold text-stone-600 hover:text-stone-900 transition-colors shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20"
    >
        {children}
        <ArrowRight size={14} />
    </Link>
);

// Green "up" pill when something was added; quiet grey otherwise
const TrendPill = ({ value, label }) =>
    value ? (
        <span className="inline-flex items-center gap-0.5 h-6 px-1.5 rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15 text-xs font-semibold tabular-nums whitespace-nowrap" title={label}>
            <ArrowUpRight size={13} strokeWidth={2.25} aria-hidden="true" />
            {value}
            <span className="sr-only"> {label}</span>
        </span>
    ) : null;

const KpiCard = ({ icon: Icon, label, value, trend, trendLabel, note, href }) => (
    <Link
        href={href}
        className="group flex flex-col bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)] hover:border-stone-300 hover:shadow-[0_4px_16px_-6px_rgba(28,25,23,0.12)] transition-[border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 min-w-0"
    >
        <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-stone-500 truncate">{label}</span>
            <Icon size={16} strokeWidth={1.75} className="shrink-0 text-stone-400 group-hover:text-stone-900 transition-colors" />
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
            <p className="text-[28px] leading-none font-semibold tracking-tight text-stone-900 tabular-nums truncate">{value}</p>
            <TrendPill value={trend} label={trendLabel} />
        </div>
        {note && <p className="mt-3 text-xs text-stone-500 truncate">{note}</p>}
    </Link>
);

const KpiSkeleton = () => <Skeleton className="h-[126px] rounded-2xl" />;

// Smaller content tiles
const ContentTile = ({ icon: Icon, label, value, trend, note, href }) => (
    <Link
        href={href}
        className="group flex items-center gap-3 bg-white border border-stone-200 rounded-xl px-4 py-3.5 hover:border-stone-300 hover:bg-stone-50/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 min-w-0"
    >
        <span className="size-9 shrink-0 grid place-items-center rounded-lg bg-stone-100 text-stone-600 group-hover:bg-stone-900 group-hover:text-white transition-colors">
            <Icon size={17} strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
                <span className="text-lg font-semibold tracking-tight text-stone-900 tabular-nums">{num(value)}</span>
                {trend > 0 && <span className="text-xs font-semibold text-emerald-700 tabular-nums">+{trend}</span>}
            </span>
            <span className="block text-xs text-stone-500 truncate" title={note}>
                {label}
                {note ? ` · ${note}` : ""}
            </span>
        </span>
    </Link>
);

// Segmented control like the reference ("12 months | 30 days | 7 days")
const Segmented = ({ options, value, onChange, label }) => (
    <div role="tablist" aria-label={label} className="inline-flex p-0.5 rounded-lg border border-stone-200 bg-stone-50 self-start sm:self-auto">
        {options.map((o) => {
            const active = o.id === value;
            return (
                <button
                    key={o.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onChange(o.id)}
                    className={`h-8 px-3 rounded-md text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 ${
                        active ? "bg-white text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.08)] ring-1 ring-stone-200" : "text-stone-500 hover:text-stone-800"
                    }`}
                >
                    {o.label}
                </button>
            );
        })}
    </div>
);

const Legend = () => (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-stone-600">
        {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
                {s.label}
            </li>
        ))}
    </ul>
);

// Bordered chip with a colored dot, as in the reference's "Status" column
const Chip = ({ dot, children, title }) => (
    <span title={title} className="inline-flex items-center gap-1.5 h-6 px-2 rounded-md border border-stone-200 bg-white text-xs font-medium text-stone-700 whitespace-nowrap">
        <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />
        {children}
    </span>
);

const Avatar = ({ text }) => (
    <span aria-hidden="true" className="size-10 shrink-0 grid place-items-center rounded-full bg-stone-100 ring-1 ring-inset ring-stone-900/5 text-sm font-semibold text-stone-600">
        {initials(text)}
    </span>
);

const SectionError = ({ error, what }) => (
    <p className="px-5 py-8 text-sm text-stone-500 text-center">
        Couldn&apos;t load {what}. {friendlyError(error)}
    </p>
);

const TooltipBox = ({ title, rows }) => (
    <div className="rounded-lg border border-stone-200 bg-white px-3 py-2 shadow-lg text-xs min-w-40">
        <p className="font-semibold text-stone-900 mb-1.5">{title}</p>
        <ul className="space-y-1">
            {rows.map(({ label, value, color }) => (
                <li key={label} className="flex items-center justify-between gap-4">
                    <span className="flex items-center gap-1.5 text-stone-600">
                        {color && <span className="size-2 rounded-sm" style={{ backgroundColor: color }} aria-hidden="true" />}
                        {label}
                    </span>
                    <span className="font-semibold text-stone-900 tabular-nums">{value}</span>
                </li>
            ))}
        </ul>
    </div>
);

const MonthlyTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    const added = SERIES.reduce((sum, s) => sum + row[s.key], 0);
    return (
        <TooltipBox
            title={monthLong(label)}
            rows={[...SERIES.map((s) => ({ label: s.label, value: row[s.key], color: s.color })), { label: "Total added", value: added }]}
        />
    );
};

const GrowthTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return <TooltipBox title={monthLong(label)} rows={[{ label: "Total items", value: payload[0].value, color: INK }]} />;
};

const RevenueTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    return (
        <TooltipBox
            title={monthLong(label)}
            rows={[
                { label: "Paid", value: formatUsd(row.revenue), color: INK },
                { label: "Paid requests", value: row.count },
            ]}
        />
    );
};

const CategoryTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    return <TooltipBox title={row.name} rows={[{ label: "Posts", value: row.count, color: INK }]} />;
};

const addedNote = (n) => (n > 0 ? `+${n} in the last 30 days` : "Nothing new in 30 days");

const DashboardSkeleton = () => (
    <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
                <KpiSkeleton key={i} />
            ))}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-[68px] rounded-xl" />
            ))}
        </div>
        <Skeleton className="h-[380px] rounded-2xl" />
    </div>
);

// Customer's current plan (first one that isn't cancelled), as in the Users page
const mainSubscription = (u, now) =>
    (u.subscriptions || []).map((s) => ({ s, state: subscriptionState(s, now) })).find(({ state }) => state.key !== "cancelled");

/* ---------- Sections ---------- */

const RecentlyActive = ({ usersRes, now }) => {
    const [query, setQuery] = useState("");
    const users = usersRes.data?.users;

    const rows = useMemo(() => {
        if (!users) return [];
        const q = query.trim().toLowerCase();
        return users
            .filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
            .sort((a, b) => new Date(b.lastSeen || 0) - new Date(a.lastSeen || 0))
            .slice(0, 6);
    }, [users, query]);

    return (
        <section className="mt-10">
            <SectionHead
                title="Recently active"
                description="Customers by their latest dashboard login"
                action={
                    <div className="flex items-center gap-3">
                        <label className="relative flex-1 sm:flex-none">
                            <span className="sr-only">Search customers</span>
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" aria-hidden="true" />
                            <input
                                type="search"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search"
                                className="h-10 w-full sm:w-64 rounded-lg border border-stone-200 bg-white pl-9 pr-3 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors hover:border-stone-300 focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10"
                            />
                        </label>
                        <ViewAll href="/admin/users" />
                    </div>
                }
            />

            <Panel className="mt-4 overflow-hidden">
                {usersRes.isLoading ? (
                    <div className="p-5 space-y-4">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <Skeleton key={i} className="h-10" />
                        ))}
                    </div>
                ) : !users ? (
                    <SectionError error={usersRes.error} what="customers" />
                ) : !rows.length ? (
                    <p className="px-5 py-10 text-sm text-stone-500 text-center">{query ? "No customers match your search." : "No customer accounts yet."}</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[720px] text-left">
                            <thead>
                                <tr className="border-b border-stone-200 bg-stone-50/70 text-xs font-medium text-stone-500">
                                    <th scope="col" className="py-3 pl-5 pr-3 font-medium">Customer</th>
                                    <th scope="col" className="py-3 px-3 font-medium">Status</th>
                                    <th scope="col" className="py-3 px-3 font-medium text-right">Lifetime paid</th>
                                    <th scope="col" className="py-3 pl-3 pr-5 font-medium text-right">Last active</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                                {rows.map((u) => {
                                    const main = mainSubscription(u, now);
                                    const meta = main && STATE_META[main.state.key];
                                    return (
                                        <tr key={u.id} className="hover:bg-stone-50/70 transition-colors">
                                            <td className="py-3.5 pl-5 pr-3">
                                                <Link href="/admin/users" className="flex items-center gap-3 min-w-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20">
                                                    <Avatar text={u.name || u.email} />
                                                    <span className="min-w-0">
                                                        <span className="block text-sm font-semibold text-stone-900 truncate">{u.name || u.email}</span>
                                                        <span className="block text-sm text-stone-500 truncate">{u.email}</span>
                                                    </span>
                                                </Link>
                                            </td>
                                            <td className="py-3.5 px-3">
                                                <div className="flex flex-wrap gap-1.5">
                                                    {u.blocked && <Chip dot="bg-red-500">Blocked</Chip>}
                                                    {main ? (
                                                        <Chip dot={TONE_DOT[meta.tone]} title={main.s.planName}>
                                                            {main.s.planName} · {meta.label}
                                                        </Chip>
                                                    ) : (
                                                        <Chip dot="bg-stone-300">No plan</Chip>
                                                    )}
                                                    {u.onboarding ? <Chip dot="bg-emerald-500">Onboarded</Chip> : <Chip dot="bg-amber-500">Onboarding pending</Chip>}
                                                    {u.activeSessions > 0 && <Chip dot="bg-blue-500">Signed in</Chip>}
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-3 text-right text-sm font-medium text-stone-900 tabular-nums">{formatUsd(u.lifetimeTotal)}</td>
                                            <td className="py-3.5 pl-3 pr-5 text-right text-sm text-stone-600 tabular-nums whitespace-nowrap">
                                                {u.lastSeen ? formatRelative(u.lastSeen) : <span className="text-stone-400">Never</span>}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
        </section>
    );
};

const RecentRequests = ({ requestsRes }) => {
    const requests = requestsRes.data?.requests;
    return (
        <Panel className="lg:col-span-2 min-w-0 flex flex-col">
            <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
                <div className="min-w-0">
                    <h2 className="text-base font-semibold text-stone-900">Latest payment requests</h2>
                    <p className="text-sm text-stone-500 mt-0.5">New checkouts and renewals</p>
                </div>
                <ViewAll href="/admin/payment-requests" />
            </div>
            {requestsRes.isLoading ? (
                <div className="px-5 pb-5 space-y-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <Skeleton key={i} className="h-12" />
                    ))}
                </div>
            ) : !requests ? (
                <SectionError error={requestsRes.error} what="payment requests" />
            ) : !requests.length ? (
                <p className="px-5 pb-8 pt-4 text-sm text-stone-500 text-center">No payment requests yet.</p>
            ) : (
                <ul className="divide-y divide-stone-100 border-t border-stone-100">
                    {requests.slice(0, 6).map((r) => {
                        const name = `${r.firstName} ${r.lastName}`.trim();
                        return (
                            <li key={r._id}>
                                <Link href="/admin/payment-requests" className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50/70 transition-colors">
                                    <span className="relative">
                                        <Avatar text={name || r.email} />
                                        {!r.read && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-blue-600 ring-2 ring-white" title="Unread" />}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-2 min-w-0">
                                            <span className={`text-sm truncate ${r.read ? "font-medium text-stone-800" : "font-semibold text-stone-900"}`}>{name || r.email}</span>
                                            {r.invoiceNumber && <span className="hidden sm:inline text-xs text-stone-400 font-mono">{r.invoiceNumber}</span>}
                                        </span>
                                        <span className="block text-xs text-stone-500 truncate">
                                            {r.kind === "renewal" ? "Renewal · " : ""}
                                            {r.itemName}
                                            {r.periodLabel ? ` · ${r.periodLabel}` : ""}
                                        </span>
                                    </span>
                                    <span className="shrink-0 text-right">
                                        <span className="block text-sm font-semibold text-stone-900 tabular-nums">{formatUsd(r.total)}</span>
                                        <span className="flex items-center justify-end gap-2 mt-0.5">
                                            <span className="hidden sm:inline">
                                                <RequestStatus status={r.status} />
                                            </span>
                                            <span className="text-xs text-stone-400 whitespace-nowrap">{formatRelative(r.createdAt)}</span>
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Panel>
    );
};

const RenewalsCard = ({ renewalsRes, now }) => {
    const list = renewalsRes.data?.renewals;
    return (
        <Panel className="min-w-0 flex flex-col">
            <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
                <div className="min-w-0">
                    <h2 className="text-base font-semibold text-stone-900">Renewals</h2>
                    <p className="text-sm text-stone-500 mt-0.5">{list ? `${plural(list.length, "plan")} need attention` : "Plans ending soon or ended"}</p>
                </div>
                <ViewAll href="/admin/renewals" />
            </div>
            {renewalsRes.isLoading ? (
                <div className="px-5 pb-5 space-y-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-12" />
                    ))}
                </div>
            ) : !list ? (
                <SectionError error={renewalsRes.error} what="renewals" />
            ) : !list.length ? (
                <p className="px-5 pb-8 pt-4 text-sm text-stone-500 text-center">All plans are up to date.</p>
            ) : (
                <ul className="divide-y divide-stone-100 border-t border-stone-100">
                    {list.slice(0, 5).map((sub) => {
                        const state = subscriptionState(sub, now);
                        const meta = STATE_META[state.key];
                        return (
                            <li key={sub._id}>
                                <Link href="/admin/renewals" className="block px-5 py-3 hover:bg-stone-50/70 transition-colors">
                                    <span className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-semibold text-stone-900 truncate">{sub.customerName || sub.email}</span>
                                        <Chip dot={TONE_DOT[meta.tone]}>{meta.label}</Chip>
                                    </span>
                                    <span className="mt-0.5 block text-xs text-stone-500 truncate">
                                        {sub.planName} · {daysLeftText(state) || formatDay(sub.currentPeriodEnd)}
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Panel>
    );
};

/* ---------- Page ---------- */

const Dashboard = () => {
    const { data, error, isLoading, isValidating, mutate } = useDashboard();
    const requestsRes = usePaymentRequests();
    const usersRes = useUsers();
    const renewalsRes = useRenewals();
    const [range, setRange] = useState(12);

    // "Now" is the moment the dashboard numbers were generated, so every derived figure lines up with them
    const generatedAt = data?.generatedAt;
    const now = useMemo(() => (generatedAt ? new Date(generatedAt) : new Date(0)), [generatedAt]);

    const requests = requestsRes.data?.requests;
    const users = usersRes.data?.users;

    // Revenue and request figures from the payment requests the API returns
    const billing = useMemo(() => {
        if (!requests) return null;
        const since = now.getTime() - 30 * DAY_MS;
        const paid = requests.filter((r) => r.status === "paid");
        const byStatus = Object.fromEntries(REQUEST_STATUSES.map((s) => [s.id, 0]));
        for (const r of requests) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
        const byMonth = {};
        for (const r of paid) {
            const key = monthKeyOf(r.paidAt || r.createdAt);
            byMonth[key] = byMonth[key] || { revenue: 0, count: 0 };
            byMonth[key].revenue += r.total || 0;
            byMonth[key].count += 1;
        }
        return {
            revenue: paid.reduce((sum, r) => sum + (r.total || 0), 0),
            revenue30: paid.filter((r) => new Date(r.paidAt || r.createdAt).getTime() >= since).reduce((sum, r) => sum + (r.total || 0), 0),
            paidCount: paid.length,
            requests30: requests.filter((r) => new Date(r.createdAt).getTime() >= since).length,
            byStatus,
            byMonth,
        };
    }, [requests, now]);

    const customers = useMemo(() => {
        if (!users) return null;
        const since = now.getTime() - 30 * DAY_MS;
        return {
            total: users.length,
            new30: users.filter((u) => u.createdAt && new Date(u.createdAt).getTime() >= since).length,
            signedIn: users.filter((u) => u.activeSessions > 0).length,
            onboarded: users.filter((u) => u.onboarding).length,
        };
    }, [users, now]);

    const refreshAll = () => {
        mutate();
        requestsRes.mutate();
        usersRes.mutate();
        renewalsRes.mutate();
    };
    const refreshing = isValidating || requestsRes.isValidating || usersRes.isValidating || renewalsRes.isValidating;

    const refreshButton = (
        <button type="button" onClick={refreshAll} disabled={refreshing} className={`${secondaryBtn} !h-10 !rounded-lg`}>
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            Refresh
        </button>
    );

    const header = (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-7">
            <div className="min-w-0">
                <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-stone-900">Welcome back</h1>
                <p className="text-[15px] text-stone-500 mt-1">
                    Here&apos;s an overview of your studio, orders and customers
                    {data ? <span className="text-stone-400"> · updated {formatDateTime(data.generatedAt)}</span> : null}
                </p>
            </div>
            {refreshButton}
        </div>
    );

    if (isLoading) {
        return (
            <>
                {header}
                <DashboardSkeleton />
            </>
        );
    }

    if (!data) {
        return (
            <>
                {header}
                <EmptyState
                    icon={AlertCircle}
                    title="Couldn't load the dashboard"
                    description={friendlyError(error, "The dashboard data could not be loaded.")}
                    action={refreshButton}
                />
            </>
        );
    }

    const { totals, last30, monthly, categories, reviewSources, activeEvent, recent } = data;
    const shown = monthly.slice(-range);
    const addedInRange = shown.reduce((sum, m) => sum + m.blogs + m.portfolio + m.reviews, 0);
    const revenueMonthly = monthly.map((m) => ({ month: m.month, revenue: billing?.byMonth[m.month]?.revenue || 0, count: billing?.byMonth[m.month]?.count || 0 }));
    const revenueInWindow = revenueMonthly.reduce((sum, m) => sum + m.revenue, 0);
    const requestTotal = requests?.length || 0;
    // The API returns the latest 500 requests; say so if there are more
    const capped = requestsRes.data && requestsRes.data.total > requestTotal;

    return (
        <>
            {header}

            {error && (
                <p className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    Showing the last loaded numbers. {friendlyError(error)}
                </p>
            )}

            {/* Business KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {billing ? (
                    <KpiCard
                        icon={DollarSign}
                        label="Paid revenue"
                        value={formatUsd(billing.revenue)}
                        trend={billing.revenue30 ? formatUsd(billing.revenue30) : null}
                        trendLabel="paid in the last 30 days"
                        note={`${plural(billing.paidCount, "paid request")}${capped ? " · latest 500 requests" : ""}`}
                        href="/admin/payment-requests"
                    />
                ) : requestsRes.isLoading ? (
                    <KpiSkeleton />
                ) : (
                    <KpiCard icon={DollarSign} label="Paid revenue" value="—" note="Couldn't load payment requests" href="/admin/payment-requests" />
                )}
                {billing ? (
                    <KpiCard
                        icon={ReceiptText}
                        label="Payment requests"
                        value={num(requestsRes.data.total)}
                        trend={billing.requests30 || null}
                        trendLabel="new in the last 30 days"
                        note={requestsRes.data.unread ? `${num(requestsRes.data.unread)} unread · ${num(billing.byStatus.new)} new` : "All caught up"}
                        href="/admin/payment-requests"
                    />
                ) : requestsRes.isLoading ? (
                    <KpiSkeleton />
                ) : (
                    <KpiCard icon={ReceiptText} label="Payment requests" value="—" note="Couldn't load payment requests" href="/admin/payment-requests" />
                )}
                {customers ? (
                    <KpiCard
                        icon={Users}
                        label="Customers"
                        value={num(customers.total)}
                        trend={customers.new30 || null}
                        trendLabel="joined in the last 30 days"
                        note={`${num(customers.onboarded)} onboarded`}
                        href="/admin/users"
                    />
                ) : usersRes.isLoading ? (
                    <KpiSkeleton />
                ) : (
                    <KpiCard icon={Users} label="Customers" value="—" note="Couldn't load customers" href="/admin/users" />
                )}
                {customers ? (
                    <KpiCard
                        icon={MonitorSmartphone}
                        label="Signed in"
                        value={num(customers.signedIn)}
                        note="Customers with an active session"
                        href="/admin/users"
                    />
                ) : usersRes.isLoading ? (
                    <KpiSkeleton />
                ) : (
                    <KpiCard icon={MonitorSmartphone} label="Signed in" value="—" note="Couldn't load customers" href="/admin/users" />
                )}
            </div>

            {/* Content totals */}
            <div className="mt-4 grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-5 gap-3">
                <ContentTile icon={FileText} label="Blog posts" value={totals.blogs} trend={last30.blogs} note={addedNote(last30.blogs)} href="/admin" />
                <ContentTile icon={Globe} label="Portfolio sites" value={totals.portfolio} trend={last30.portfolio} note={addedNote(last30.portfolio)} href="/admin/portfolio" />
                <ContentTile icon={Video} label="Video reviews" value={totals.reviews} trend={last30.reviews} note={addedNote(last30.reviews)} href="/admin/video-reviews" />
                <ContentTile icon={PartyPopper} label="Events" value={totals.events} note={activeEvent ? `Live: ${activeEvent.name}` : "No event live"} href="/admin/events" />
                <ContentTile icon={Palette} label="Color palettes" value={totals.palettes} note="Saved presets" href="/admin/events" />
            </div>

            {/* Content added per month */}
            <section className="mt-10">
                <SectionHead
                    title={
                        <>
                            Content added <span className="text-emerald-600 tabular-nums">+{num(addedInRange)}</span>
                        </>
                    }
                    description={`Blogs, portfolio sites and video reviews · last ${range} months`}
                    action={<Segmented options={RANGES} value={range} onChange={setRange} label="Chart range" />}
                />
                <div className="mt-5">
                    <Legend />
                </div>
                <div className="mt-3 -mx-1">
                    <ResponsiveContainer width="100%" height={280} initialDimension={{ width: 800, height: 280 }}>
                        <LineChart data={shown} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                            <CartesianGrid vertical={false} stroke={GRID} />
                            <XAxis dataKey="month" tickFormatter={monthShort} tick={TICK} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} dy={8} />
                            <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} width={44} />
                            <Tooltip content={<MonthlyTooltip />} cursor={{ stroke: "#d6d3d1", strokeDasharray: "3 3" }} />
                            {[...SERIES].reverse().map((s) => (
                                <Line
                                    key={s.key}
                                    type="monotone"
                                    dataKey={s.key}
                                    name={s.label}
                                    stroke={s.color}
                                    strokeWidth={2.25}
                                    dot={false}
                                    activeDot={{ r: 4, stroke: SURFACE, strokeWidth: 2 }}
                                    isAnimationActive={false}
                                />
                            ))}
                        </LineChart>
                    </ResponsiveContainer>
                </div>

                <details className="mt-3 text-xs">
                    <summary className="cursor-pointer text-stone-500 hover:text-stone-900 w-fit">Show as table</summary>
                    <div className="mt-2 overflow-x-auto">
                        <table className="w-full text-left tabular-nums">
                            <thead className="text-stone-500">
                                <tr className="border-b border-stone-200">
                                    <th className="py-1.5 pr-3 font-medium">Month</th>
                                    {SERIES.map((s) => (
                                        <th key={s.key} className="py-1.5 pr-3 font-medium text-right">{s.label}</th>
                                    ))}
                                    <th className="py-1.5 font-medium text-right">Running total</th>
                                </tr>
                            </thead>
                            <tbody className="text-stone-700">
                                {shown.map((m) => (
                                    <tr key={m.month} className="border-b border-stone-100 last:border-0">
                                        <td className="py-1.5 pr-3">{monthLong(m.month)}</td>
                                        {SERIES.map((s) => (
                                            <td key={s.key} className="py-1.5 pr-3 text-right">{m[s.key]}</td>
                                        ))}
                                        <td className="py-1.5 text-right">{m.total}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </details>
            </section>

            {/* Revenue + request pipeline */}
            <div className="mt-8 grid lg:grid-cols-3 gap-4">
                <Panel className="lg:col-span-2 p-5 min-w-0">
                    <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="min-w-0">
                            <h2 className="text-base font-semibold text-stone-900">Revenue per month</h2>
                            <p className="text-sm text-stone-500 mt-0.5">
                                {billing ? `Paid requests · last 12 months · ${formatUsd(revenueInWindow)}` : "Paid requests · last 12 months"}
                            </p>
                        </div>
                    </div>
                    {billing ? (
                        <ResponsiveContainer width="100%" height={220} initialDimension={{ width: 600, height: 220 }}>
                            <BarChart data={revenueMonthly} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
                                <CartesianGrid vertical={false} stroke={GRID} />
                                <XAxis dataKey="month" tickFormatter={monthShort} tick={TICK} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} dy={6} />
                                <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} width={56} tickFormatter={(v) => formatUsd(v)} />
                                <Tooltip content={<RevenueTooltip />} cursor={{ fill: "#f5f5f4" }} />
                                <Bar dataKey="revenue" fill={INK} radius={[6, 6, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : requestsRes.isLoading ? (
                        <Skeleton className="h-[220px]" />
                    ) : (
                        <SectionError error={requestsRes.error} what="revenue" />
                    )}
                </Panel>

                <Panel className="p-5 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h2 className="text-base font-semibold text-stone-900">Request pipeline</h2>
                            <p className="text-sm text-stone-500 mt-0.5">{billing ? `${plural(requestTotal, "request")} by status` : "Requests by status"}</p>
                        </div>
                        <ViewAll href="/admin/payment-requests">Open</ViewAll>
                    </div>
                    {billing ? (
                        <>
                            {/* Stacked share bar */}
                            <div className="mt-5 flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100" aria-hidden="true">
                                {REQUEST_STATUSES.map((s) =>
                                    billing.byStatus[s.id] ? (
                                        <span key={s.id} className={`${STATUS_BAR[s.id]} h-full border-r-2 border-white last:border-r-0`} style={{ width: `${(billing.byStatus[s.id] / requestTotal) * 100}%` }} />
                                    ) : null
                                )}
                            </div>
                            <dl className="mt-5 space-y-3">
                                {REQUEST_STATUSES.map((s) => {
                                    const count = billing.byStatus[s.id] || 0;
                                    const pct = requestTotal ? Math.round((count / requestTotal) * 100) : 0;
                                    return (
                                        <div key={s.id} className="flex items-center justify-between gap-3 text-sm">
                                            <dt className="flex items-center gap-2 text-stone-600 min-w-0">
                                                <span aria-hidden="true" className={`size-2 rounded-full ${STATUS_BAR[s.id]}`} />
                                                <span className="truncate">{STATUS_LABEL[s.id]}</span>
                                            </dt>
                                            <dd className="flex items-baseline gap-2 tabular-nums">
                                                <span className="font-semibold text-stone-900">{num(count)}</span>
                                                <span className="w-9 text-right text-xs text-stone-400">{pct}%</span>
                                            </dd>
                                        </div>
                                    );
                                })}
                            </dl>
                        </>
                    ) : requestsRes.isLoading ? (
                        <Skeleton className="mt-5 h-36" />
                    ) : (
                        <SectionError error={requestsRes.error} what="payment requests" />
                    )}
                </Panel>
            </div>

            {/* Latest requests + renewals */}
            <div className="mt-4 grid lg:grid-cols-3 gap-4">
                <RecentRequests requestsRes={requestsRes} />
                <RenewalsCard renewalsRes={renewalsRes} now={now} />
            </div>

            <RecentlyActive usersRes={usersRes} now={now} />

            {/* Content breakdown */}
            <div className="mt-10 grid lg:grid-cols-2 gap-4">
                <Panel className="p-5 min-w-0">
                    <h2 className="text-base font-semibold text-stone-900">Total content over time</h2>
                    <p className="text-sm text-stone-500 mt-0.5 mb-4">Blogs, portfolio sites and video reviews combined</p>
                    <ResponsiveContainer width="100%" height={220} initialDimension={{ width: 500, height: 220 }}>
                        <LineChart data={monthly} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                            <CartesianGrid vertical={false} stroke={GRID} />
                            <XAxis dataKey="month" tickFormatter={monthShort} tick={TICK} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} dy={6} />
                            <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} width={44} />
                            <Tooltip content={<GrowthTooltip />} cursor={{ stroke: "#d6d3d1", strokeDasharray: "3 3" }} />
                            <Line type="monotone" dataKey="total" stroke={INK} strokeWidth={2.25} dot={false} activeDot={{ r: 4, stroke: SURFACE, strokeWidth: 2 }} isAnimationActive={false} />
                        </LineChart>
                    </ResponsiveContainer>
                </Panel>

                <Panel className="p-5 min-w-0">
                    <h2 className="text-base font-semibold text-stone-900">Blog posts by category</h2>
                    <p className="text-sm text-stone-500 mt-0.5 mb-4">{plural(totals.blogs, "post")} in total</p>
                    {categories.length ? (
                        <ResponsiveContainer
                            width="100%"
                            height={Math.max(120, categories.length * 34)}
                            initialDimension={{ width: 500, height: Math.max(120, categories.length * 34) }}
                        >
                            <BarChart data={categories} layout="vertical" margin={{ top: 0, right: 32, left: 0, bottom: 0 }}>
                                <XAxis type="number" hide allowDecimals={false} />
                                <YAxis
                                    type="category"
                                    dataKey="name"
                                    width={110}
                                    tick={{ ...TICK, fill: "#57534e" }}
                                    tickLine={false}
                                    axisLine={false}
                                    tickFormatter={(v) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)}
                                />
                                <Tooltip content={<CategoryTooltip />} cursor={{ fill: "#f5f5f4" }} />
                                <Bar dataKey="count" fill={INK} radius={[0, 6, 6, 0]} maxBarSize={18} isAnimationActive={false}>
                                    <LabelList dataKey="count" position="right" style={{ fill: "#57534e", fontSize: 12 }} />
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <p className="text-sm text-stone-500 py-10 text-center">No blog posts yet.</p>
                    )}
                </Panel>
            </div>

            <div className="mt-4 grid lg:grid-cols-3 gap-4">
                {/* Recent activity */}
                <Panel className="lg:col-span-2 min-w-0">
                    <div className="px-5 pt-5 pb-3">
                        <h2 className="text-base font-semibold text-stone-900">Recently added</h2>
                        <p className="text-sm text-stone-500 mt-0.5">Latest items across all content types</p>
                    </div>
                    {recent.length ? (
                        <ul className="divide-y divide-stone-100 border-t border-stone-100">
                            {recent.map((item, i) => {
                                const external = item.href.startsWith("http");
                                return (
                                    <li key={`${item.type}-${item.href}-${i}`}>
                                        <Link
                                            href={item.href}
                                            target={external || item.type === "Blog" ? "_blank" : undefined}
                                            rel={external ? "noopener noreferrer" : undefined}
                                            className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50/70 transition-colors"
                                        >
                                            <span className="w-[104px] shrink-0">
                                                <Chip dot="bg-stone-400">{item.type}</Chip>
                                            </span>
                                            <span className="flex-1 min-w-0 truncate text-sm font-medium text-stone-900">{item.title}</span>
                                            <span className="shrink-0 text-sm text-stone-500 tabular-nums">{formatDate(item.createdAt)}</span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="px-5 pb-6 text-sm text-stone-500">Nothing added yet.</p>
                    )}
                </Panel>

                <div className="space-y-4 min-w-0">
                    {/* Live event */}
                    <Panel className="p-5">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-base font-semibold text-stone-900">Live event</h2>
                            {activeEvent ? <Chip dot="bg-emerald-500">Live</Chip> : <Chip dot="bg-stone-300">Off</Chip>}
                        </div>
                        {activeEvent ? (
                            <dl className="mt-4 space-y-2.5 text-sm">
                                <div className="flex justify-between gap-3">
                                    <dt className="text-stone-500">Name</dt>
                                    <dd className="text-stone-900 font-medium text-right truncate">{activeEvent.name}</dd>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <dt className="text-stone-500">Offer</dt>
                                    <dd className="text-stone-900 text-right">{activeEvent.offer || "None"}</dd>
                                </div>
                                {activeEvent.discountPercent > 0 && (
                                    <div className="flex justify-between gap-3">
                                        <dt className="text-stone-500">Price discount</dt>
                                        <dd className="text-stone-900 text-right">{activeEvent.discountPercent}%</dd>
                                    </div>
                                )}
                                <div className="flex justify-between gap-3">
                                    <dt className="text-stone-500">Announcement</dt>
                                    <dd className="text-stone-900 text-right">{activeEvent.announcement ? "On" : "Off"}</dd>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <dt className="text-stone-500">Last edited</dt>
                                    <dd className="text-stone-900 text-right">{formatDate(activeEvent.updatedAt)}</dd>
                                </div>
                            </dl>
                        ) : (
                            <p className="mt-2 text-sm text-stone-500">The default hero is showing on the site.</p>
                        )}
                        <div className="mt-4 pt-4 border-t border-stone-100">
                            <ViewAll href="/admin/events">Manage events</ViewAll>
                        </div>
                    </Panel>

                    {/* Review videos */}
                    <Panel className="p-5">
                        <h2 className="text-base font-semibold text-stone-900">Video reviews</h2>
                        <dl className="mt-4 space-y-2.5 text-sm">
                            <div className="flex justify-between gap-3">
                                <dt className="text-stone-500">YouTube links</dt>
                                <dd className="text-stone-900 font-semibold tabular-nums">{reviewSources.youtube}</dd>
                            </div>
                            <div className="flex justify-between gap-3">
                                <dt className="text-stone-500">Uploaded videos</dt>
                                <dd className="text-stone-900 font-semibold tabular-nums">{reviewSources.uploaded}</dd>
                            </div>
                            <div className="flex justify-between gap-3">
                                <dt className="text-stone-500">With a poster image</dt>
                                <dd className="text-stone-900 font-semibold tabular-nums">
                                    {reviewSources.withPoster} of {totals.reviews}
                                </dd>
                            </div>
                        </dl>
                    </Panel>
                </div>
            </div>
        </>
    );
};

export default Dashboard;
