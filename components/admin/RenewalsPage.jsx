"use client";
import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRightLeft, CalendarClock, CalendarPlus, CircleX, FileText, Hourglass, Send, UserRound, Wallet } from "lucide-react";
import {
    Avatar,
    Chip,
    EmptyState,
    FilterPills,
    NoMatches,
    PageTitle,
    Panel,
    RefreshButton,
    SearchField,
    Skeleton,
    Snackbar,
    StatCard,
    StatGrid,
    StatGridSkeleton,
    friendlyError,
    iconBtn,
    primaryBtn,
    secondaryBtn,
} from "./ui";
import { useRenewals, useUserPhotos } from "./hooks";
import { customerHref, requestHref, useUrlState } from "./shared";
import { RequestChip } from "./detail";
import { ExtendDialog, RenewalInvoiceFlow } from "./subscriptionActions";
import { formatUsd } from "@/app/lib/checkout";
import { STATE_META, daysLeftText, formatDay, subscriptionState } from "@/app/lib/subscriptions";

const TONE_DOT = { green: "bg-emerald-500", red: "bg-red-500", gray: "bg-stone-400" };
const smBtn = "!h-9 !px-3 !text-[13px]";

// The renewal list's own names for the subscription states it shows
const STATE_LABEL = { active: "Ending soon", renewal_due: "Renewal due", expired: "Expired" };
const StatusChip = ({ state }) => <Chip dot={state.key === "active" ? "bg-amber-500" : TONE_DOT[STATE_META[state.key].tone]}>{STATE_LABEL[state.key] || STATE_META[state.key].label}</Chip>;

// The open renewal invoice for a row, by its payment request status
const InvoiceCell = ({ open }) => {
    if (!open) return <Chip dot="bg-stone-300">No invoice yet</Chip>;
    return (
        <div className="min-w-0">
            <RequestChip status={open.status} />
            <p className="mt-1 text-xs text-stone-500 truncate">
                <span className="font-mono">{open.invoiceNumber || "Invoice"}</span>
                {open.total ? ` · ${formatUsd(open.total)}` : ""}
            </p>
        </div>
    );
};

// Upcoming plan (applies when the next renewal is paid)
const NextPlan = ({ sub, as: Tag = "p" }) =>
    sub.pendingChange ? (
        <Tag className="mt-0.5 flex items-center gap-1 text-[12.5px] font-medium text-blue-700 truncate" title="Takes effect when the next renewal is paid">
            <ArrowRightLeft size={12} className="shrink-0" aria-hidden="true" />
            Next: {sub.pendingChange.planName.replace(/ Plan$/, "")} · {sub.pendingChange.periodLabel}
        </Tag>
    ) : null;

const FILTERS = [
    { id: "all", label: "All" },
    { id: "soon", label: "Ending soon" },
    { id: "renewal_due", label: "Renewal due" },
    { id: "expired", label: "Expired" },
    { id: "awaiting", label: "Awaiting payment" },
];
const FILTER_IDS = new Set(FILTERS.map((f) => f.id));

const isAwaiting = (r) => r.sub.openRenewal?.status === "link_sent";
const matchesFilter = (filter, r) =>
    filter === "all" || (filter === "soon" ? r.state.key === "active" : filter === "awaiting" ? isAwaiting(r) : r.state.key === filter);

const matchesQuery = (q, { sub }) =>
    !q || [sub.customerName, sub.email, sub.planName, sub.periodLabel, sub.openRenewal?.invoiceNumber].some((v) => String(v || "").toLowerCase().includes(q));

export default function RenewalsPage() {
    const { data, error, isLoading, isValidating, mutate } = useRenewals();
    const photoOf = useUserPhotos();
    const now = useMemo(() => (data ? new Date() : new Date(0)), [data]);
    const rows = useMemo(() => (data?.renewals ?? []).map((sub) => ({ sub, state: subscriptionState(sub, now) })), [data, now]);

    const [query, setQuery] = useState("");
    const [dialog, setDialog] = useState(null);
    const [toast, setToast] = useState(null);
    const closeToast = useCallback(() => setToast(null), []);
    const closeDialog = useCallback(() => setDialog(null), []);

    // Filter lives in the URL (?filter=…), so Back from a customer or request restores it
    const [params, setParams] = useUrlState();
    const filter = FILTER_IDS.has(params.get("filter")) ? params.get("filter") : "all";
    const setFilter = (id) => setParams({ filter: id === "all" ? null : id });


    const counts = useMemo(
        () => ({
            all: rows.length,
            soon: rows.filter((r) => r.state.key === "active").length,
            renewal_due: rows.filter((r) => r.state.key === "renewal_due").length,
            expired: rows.filter((r) => r.state.key === "expired").length,
            awaiting: rows.filter(isAwaiting).length,
        }),
        [rows]
    );
    const q = query.trim().toLowerCase();
    const visible = rows.filter((r) => matchesFilter(filter, r) && matchesQuery(q, r));
    const awaitingTotal = rows.filter(isAwaiting).reduce((sum, r) => sum + (r.sub.openRenewal.total || 0), 0);

    // Stat cards double as quick filters (click again to clear)
    const toggleFilter = (id) => setFilter(filter === id ? "all" : id);
    const clearFilters = () => {
        setQuery("");
        setFilter("all");
    };

    const refresh = async () => {
        try {
            const res = await mutate();
            if (res) {
                const n = res.renewals?.length || 0;
                setToast({ type: "success", title: "Up to date", message: n ? `${n} plan${n === 1 ? "" : "s"} need attention.` : "Nothing to renew right now." });
            } else {
                setToast({ type: "error", title: "Refresh failed", message: "Couldn't reach the server. Showing the last loaded list." });
            }
        } catch (err) {
            setToast({ type: "error", title: "Refresh failed", message: friendlyError(err) });
        }
    };

    // Open invoice: go to its payment request (resend or mark paid there). Otherwise create and send one.
    const actions = (sub, className = "") => (
        <div className={`flex flex-wrap gap-2 ${className}`}>
            {sub.openRenewal ? (
                <Link href={requestHref(sub.openRenewal._id)} className={`${primaryBtn} ${smBtn}`}>
                    <FileText size={14} aria-hidden="true" />
                    View payment request
                </Link>
            ) : (
                <button type="button" onClick={() => setDialog({ type: "renewal", sub })} className={`${primaryBtn} ${smBtn}`}>
                    <Send size={14} aria-hidden="true" />
                    Send renewal invoice
                </button>
            )}
            <button type="button" onClick={() => setDialog({ type: "extend", sub })} className={`${secondaryBtn} ${smBtn}`}>
                <CalendarPlus size={14} aria-hidden="true" />
                Extend
            </button>
        </div>
    );

    const customer = (sub, size) => {
        const name = sub.customerName || sub.email;
        return (
            <div className="flex items-center gap-3 min-w-0">
                <Avatar text={name} src={photoOf(sub)} className={size} />
                <div className="min-w-0">
                    {sub.userId ? (
                        <Link
                            href={customerHref(sub.userId, { tab: "subscriptions", sub: sub._id })}
                            className="block text-sm font-semibold text-stone-900 truncate hover:underline underline-offset-4 decoration-stone-300 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20"
                        >
                            {name}
                        </Link>
                    ) : (
                        <p className="text-sm font-semibold text-stone-900 truncate">{name}</p>
                    )}
                    <p className="text-[13px] text-stone-500 truncate">{sub.email}</p>
                </div>
            </div>
        );
    };

    const customerLink = (sub) =>
        sub.userId && (
            <Link href={customerHref(sub.userId, { tab: "subscriptions", sub: sub._id })} className={`${iconBtn} border border-stone-200 bg-white`} title="View customer" aria-label={`View customer ${sub.customerName || sub.email}`}>
                <UserRound size={16} aria-hidden="true" />
            </Link>
        );

    const timeLeft = (state) => <span className={state.key === "active" ? "text-stone-500" : "text-red-600"}>{daysLeftText(state)}</span>;

    return (
        <div>
            <PageTitle
                title="Renewals"
                description="Plans ending in the next 7 days, in their 3-day grace period, or expired. Marking a renewal invoice Paid extends the plan."
                actions={<RefreshButton onClick={refresh} spinning={isValidating} />}
            />

            {isLoading ? (
                <StatGridSkeleton />
            ) : (
                !(error && !data) && (
                    <StatGrid>
                        <StatCard icon={CalendarClock} label="Ending soon" value={counts.soon} note="Active, ends within 7 days" active={filter === "soon"} onClick={() => toggleFilter("soon")} />
                        <StatCard
                            icon={Hourglass}
                            label="Renewal due"
                            value={counts.renewal_due}
                            note="Ended, in the 3-day grace period"
                            active={filter === "renewal_due"}
                            onClick={() => toggleFilter("renewal_due")}
                        />
                        <StatCard icon={CircleX} label="Expired" value={counts.expired} note="Grace period is over" active={filter === "expired"} onClick={() => toggleFilter("expired")} />
                        <StatCard
                            icon={Wallet}
                            label="Awaiting payment"
                            value={counts.awaiting}
                            note={counts.awaiting ? `${formatUsd(awaitingTotal)} in renewal invoices sent` : "No renewal invoices sent"}
                            active={filter === "awaiting"}
                            onClick={() => toggleFilter("awaiting")}
                        />
                    </StatGrid>
                )
            )}

            {error && !data ? (
                <EmptyState icon={AlertCircle} title="Couldn't load renewals" description={friendlyError(error)} action={<RefreshButton onClick={refresh} spinning={isValidating} label="Try again" />} />
            ) : !isLoading && rows.length === 0 ? (
                <EmptyState
                    icon={CalendarClock}
                    title="Nothing to renew right now"
                    description="Plans show up here 7 days before they end, and stay until they're renewed, extended or cancelled."
                />
            ) : (
                <Panel className="overflow-hidden">
                    <div className="p-4 sm:px-5 pb-3 border-b border-stone-100">
                        <div className="sm:max-w-sm">
                            <SearchField value={query} onChange={setQuery} placeholder="Search name, email, plan, invoice" label="Search renewals" />
                        </div>
                        <FilterPills filters={FILTERS} active={filter} counts={counts} onChange={setFilter} label="Filter renewals" />
                    </div>

                    {isLoading ? (
                        <div className="divide-y divide-stone-100" aria-hidden="true">
                            {[0, 1, 2, 3, 4].map((i) => (
                                <div key={i} className="flex items-center gap-4 px-5 py-4">
                                    <Skeleton className="size-9 rounded-full" />
                                    <div className="flex-1 space-y-2">
                                        <Skeleton className="h-3.5 w-1/3" />
                                        <Skeleton className="h-3 w-1/2" />
                                    </div>
                                    <Skeleton className="hidden sm:block h-9 w-40 rounded-lg" />
                                </div>
                            ))}
                        </div>
                    ) : visible.length === 0 ? (
                        <NoMatches hint={q ? "Try a different search." : "Nothing in this group."} onClear={q || filter !== "all" ? clearFilters : null} />
                    ) : (
                        <>
                            {/* Desktop */}
                            <div className="hidden lg:block overflow-x-auto">
                                <table className="w-full text-sm">
                                    <caption className="sr-only">Subscriptions that need a renewal, one row per subscription</caption>
                                    <thead className="text-left text-xs font-medium text-stone-500 bg-stone-50/70 border-b border-stone-100">
                                        <tr>
                                            <th scope="col" className="py-3 pl-5 pr-3 font-medium">Customer</th>
                                            <th scope="col" className="px-3 py-3 font-medium">Plan</th>
                                            <th scope="col" className="px-3 py-3 font-medium">Ends / ended</th>
                                            <th scope="col" className="px-3 py-3 font-medium">Status</th>
                                            <th scope="col" className="px-3 py-3 font-medium">Renewal invoice</th>
                                            <th scope="col" className="py-3 pl-3 pr-5 font-medium text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-stone-100">
                                        {visible.map(({ sub, state }) => (
                                            <tr key={sub._id} className="align-middle hover:bg-stone-50/60 transition-colors">
                                                <td className="py-3.5 pl-5 pr-3 max-w-[240px]">{customer(sub, "size-9 text-xs")}</td>
                                                <td className="px-3 py-3.5 max-w-[220px]">
                                                    <p className="font-medium text-stone-900 truncate">{sub.planName}</p>
                                                    <p className="text-[13px] text-stone-500 truncate">
                                                        {sub.periodLabel} · {formatUsd(sub.unitPrice)}/mo
                                                    </p>
                                                    <NextPlan sub={sub} />
                                                </td>
                                                <td className="px-3 py-3.5 whitespace-nowrap">
                                                    <p className="font-medium text-stone-900 tabular-nums">{formatDay(sub.currentPeriodEnd)}</p>
                                                    <p className="text-[13px]">{timeLeft(state)}</p>
                                                </td>
                                                <td className="px-3 py-3.5">
                                                    <StatusChip state={state} />
                                                </td>
                                                <td className="px-3 py-3.5 max-w-[200px]">
                                                    <InvoiceCell open={sub.openRenewal} />
                                                </td>
                                                <td className="py-3.5 pl-3 pr-5">
                                                    <div className="flex items-center justify-end gap-2">
                                                        {actions(sub, "justify-end flex-nowrap")}
                                                        {customerLink(sub)}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Phones and tablets */}
                            <ul className="lg:hidden divide-y divide-stone-100">
                                {visible.map(({ sub, state }) => (
                                    <li key={sub._id} className="p-4 sm:px-5">
                                        <div className="flex items-start justify-between gap-3">
                                            {customer(sub, "size-10 text-sm")}
                                            <StatusChip state={state} />
                                        </div>
                                        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
                                            <div className="min-w-0">
                                                <dt className="text-stone-500">Plan</dt>
                                                <dd className="mt-0.5 font-medium text-stone-900 truncate">{sub.planName}</dd>
                                                <dd className="text-stone-500 truncate">
                                                    {sub.periodLabel} · {formatUsd(sub.unitPrice)}/mo
                                                </dd>
                                                <NextPlan sub={sub} as="dd" />
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="text-stone-500">Ends / ended</dt>
                                                <dd className="mt-0.5 font-medium text-stone-900 tabular-nums">{formatDay(sub.currentPeriodEnd)}</dd>
                                                <dd>{timeLeft(state)}</dd>
                                            </div>
                                            <div className="min-w-0 col-span-2">
                                                <dt className="sr-only">Renewal invoice</dt>
                                                <dd>
                                                    <InvoiceCell open={sub.openRenewal} />
                                                </dd>
                                            </div>
                                        </dl>
                                        <div className="mt-3 flex items-start gap-2">
                                            {actions(sub, "flex-1 [&>*]:flex-1 sm:[&>*]:flex-none")}
                                            {customerLink(sub)}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </Panel>
            )}

            {dialog?.type === "renewal" && <RenewalInvoiceFlow sub={dialog.sub} onClose={closeDialog} onToast={setToast} />}
            {dialog?.type === "extend" && <ExtendDialog sub={dialog.sub} onClose={closeDialog} onToast={setToast} />}

            <Snackbar toast={toast} onClose={closeToast} />
        </div>
    );
}
