"use client";
import React, { useCallback, useMemo, useState } from "react";
import { AlertCircle, ArrowRightLeft, CalendarClock, CircleX, Hourglass, Wallet, Send, CalendarPlus, FileText } from "lucide-react";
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
    primaryBtn,
    secondaryBtn,
} from "./ui";
import { useRenewals, useUserPhotos } from "./hooks";
import { ExtendDialog, RenewalInvoiceFlow } from "./subscriptionActions";
import { formatUsd } from "@/app/lib/checkout";
import { STATE_META, daysLeftText, formatDay, subscriptionState } from "@/app/lib/subscriptions";

const TONE_DOT = { green: "bg-emerald-500", red: "bg-red-500", gray: "bg-stone-400" };
const smBtn = "!h-8 !px-3 text-[13px] whitespace-nowrap";

// What's happening with the renewal invoice for a row
const InvoiceNote = ({ open }) => {
    if (!open) return <Chip dot="bg-stone-300">No invoice yet</Chip>;
    if (open.status === "link_sent")
        return (
            <Chip dot="bg-amber-500" title={`${open.invoiceNumber}: sent, waiting for payment`}>
                {open.invoiceNumber} · awaiting payment
            </Chip>
        );
    return (
        <Chip dot="bg-blue-500" title={`${open.invoiceNumber}: not sent yet`}>
            {open.invoiceNumber} · not sent
        </Chip>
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

const StatusChip = ({ state }) => <Chip dot={TONE_DOT[STATE_META[state.key].tone]}>{STATE_META[state.key].label}</Chip>;

const FILTERS = [
    { id: "all", label: "All" },
    { id: "expired", label: "Expired" },
    { id: "renewal_due", label: "Renewal due" },
    { id: "soon", label: "Ending in 7 days" },
];

const matchesFilter = (filter, r) => filter === "all" || (filter === "soon" ? r.state.key === "active" : r.state.key === filter);

const matchesQuery = (q, { sub }) =>
    !q || [sub.customerName, sub.email, sub.planName, sub.periodLabel, sub.openRenewal?.invoiceNumber].some((v) => String(v || "").toLowerCase().includes(q));

export default function RenewalsPage() {
    const { data, error, isLoading, isValidating, mutate } = useRenewals();
    const photoOf = useUserPhotos();
    const now = useMemo(() => (data ? new Date() : new Date(0)), [data]);
    const rows = useMemo(() => (data?.renewals ?? []).map((sub) => ({ sub, state: subscriptionState(sub, now) })), [data, now]);

    const [filter, setFilter] = useState("all");
    const [query, setQuery] = useState("");
    const [dialog, setDialog] = useState(null);
    const [toast, setToast] = useState(null);
    const closeToast = useCallback(() => setToast(null), []);
    const closeDialog = useCallback(() => setDialog(null), []);

    const counts = useMemo(
        () => ({
            all: rows.length,
            expired: rows.filter((r) => r.state.key === "expired").length,
            renewal_due: rows.filter((r) => r.state.key === "renewal_due").length,
            soon: rows.filter((r) => r.state.key === "active").length,
        }),
        [rows]
    );
    const q = query.trim().toLowerCase();
    const visible = rows.filter((r) => matchesFilter(filter, r) && matchesQuery(q, r));
    const sentRows = rows.filter((r) => r.sub.openRenewal?.status === "link_sent");
    const awaiting = sentRows.reduce((sum, r) => sum + (r.sub.openRenewal.total || 0), 0);

    // Stat cards double as quick filters (click again to clear)
    const toggleFilter = (id) => setFilter((f) => (f === id ? "all" : id));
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

    const actions = (sub, className = "") => (
        <div className={`flex flex-wrap gap-2 ${className}`}>
            <button type="button" onClick={() => setDialog({ type: "renewal", sub })} className={`${sub.openRenewal ? secondaryBtn : primaryBtn} ${smBtn}`}>
                {sub.openRenewal ? <FileText size={14} aria-hidden="true" /> : <Send size={14} aria-hidden="true" />}
                {sub.openRenewal ? "Open invoice" : "Send renewal invoice"}
            </button>
            <button type="button" onClick={() => setDialog({ type: "extend", sub })} className={`${secondaryBtn} ${smBtn}`}>
                <CalendarPlus size={14} aria-hidden="true" />
                Extend
            </button>
        </div>
    );

    const customer = (sub, size) => (
        <div className="flex items-center gap-3 min-w-0">
            <Avatar text={sub.customerName || sub.email} src={photoOf(sub)} className={size} />
            <div className="min-w-0">
                <p className="text-sm font-semibold text-stone-900 truncate">{sub.customerName || sub.email}</p>
                <p className="text-[13px] text-stone-500 truncate">{sub.email}</p>
            </div>
        </div>
    );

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
                        <StatCard icon={CircleX} label="Expired" value={counts.expired} note="Grace period is over" active={filter === "expired"} onClick={() => toggleFilter("expired")} />
                        <StatCard
                            icon={Hourglass}
                            label="Renewal due"
                            value={counts.renewal_due}
                            note="In the 3-day grace period"
                            active={filter === "renewal_due"}
                            onClick={() => toggleFilter("renewal_due")}
                        />
                        <StatCard icon={CalendarClock} label="Ending in 7 days" value={counts.soon} note="Still active" active={filter === "soon"} onClick={() => toggleFilter("soon")} />
                        <StatCard
                            icon={Wallet}
                            label="Awaiting payment"
                            value={formatUsd(awaiting)}
                            note={`${sentRows.length} renewal invoice${sentRows.length === 1 ? "" : "s"} sent`}
                        />
                    </StatGrid>
                )
            )}

            {error && !data ? (
                <EmptyState icon={AlertCircle} title="Couldn't load renewals" description={friendlyError(error)} action={<RefreshButton onClick={refresh} spinning={isValidating} label="Try again" />} />
            ) : !isLoading && rows.length === 0 ? (
                <EmptyState title="Nothing to renew right now" description="Plans show up here 7 days before they end, and stay until they're renewed, extended or cancelled." />
            ) : (
                <Panel className="overflow-hidden">
                    <div className="p-4 sm:px-5 pb-3 border-b border-stone-100">
                        <div className="sm:max-w-sm">
                            <SearchField value={query} onChange={setQuery} placeholder="Search name, email, plan, invoice" label="Search renewals" />
                        </div>
                        <FilterPills filters={FILTERS} active={filter} counts={counts} onChange={setFilter} label="Filter renewals" />
                    </div>

                    {isLoading ? (
                        <div className="p-4 sm:p-5 space-y-3" aria-hidden="true">
                            {[0, 1, 2, 3].map((i) => (
                                <Skeleton key={i} className="h-14 rounded-xl" />
                            ))}
                        </div>
                    ) : visible.length === 0 ? (
                        <NoMatches hint={q ? "Try a different search." : "Nothing in this group."} onClear={q || filter !== "all" ? clearFilters : null} />
                    ) : (
                        <>
                            {/* Desktop */}
                            <div className="hidden lg:block overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="text-left text-xs font-medium text-stone-500 bg-stone-50/70 border-b border-stone-100">
                                        <tr>
                                            <th scope="col" className="py-3 pl-5 pr-3 font-medium">Customer</th>
                                            <th scope="col" className="px-3 py-3 font-medium">Plan</th>
                                            <th scope="col" className="px-3 py-3 font-medium">Ends / ended</th>
                                            <th scope="col" className="px-3 py-3 font-medium">Status</th>
                                            <th scope="col" className="px-3 py-3 font-medium">Renewal invoice</th>
                                            <th scope="col" className="py-3 pl-3 pr-5 font-medium">
                                                <span className="sr-only">Actions</span>
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-stone-100">
                                        {visible.map(({ sub, state }) => (
                                            <tr key={sub._id} className="align-middle hover:bg-stone-50/60 transition-colors">
                                                <td className="py-3.5 pl-5 pr-3 max-w-[260px]">{customer(sub)}</td>
                                                <td className="px-3 py-3.5">
                                                    <p className="font-medium text-stone-900">{sub.planName}</p>
                                                    <p className="text-[13px] text-stone-500">
                                                        {sub.periodLabel} · {formatUsd(sub.unitPrice)}/mo
                                                    </p>
                                                    <NextPlan sub={sub} />
                                                </td>
                                                <td className="px-3 py-3.5 whitespace-nowrap">
                                                    <p className="font-medium text-stone-900 tabular-nums">{formatDay(sub.currentPeriodEnd)}</p>
                                                    <p className={`text-[13px] ${state.key === "active" ? "text-stone-500" : "text-red-600"}`}>{daysLeftText(state)}</p>
                                                </td>
                                                <td className="px-3 py-3.5">
                                                    <StatusChip state={state} />
                                                </td>
                                                <td className="px-3 py-3.5">
                                                    <InvoiceNote open={sub.openRenewal} />
                                                </td>
                                                <td className="py-3.5 pl-3 pr-5">{actions(sub, "justify-end flex-nowrap")}</td>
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
                                        <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-stone-50 p-3 text-[13px]">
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
                                                <dd className={state.key === "active" ? "text-stone-500" : "text-red-600"}>{daysLeftText(state)}</dd>
                                            </div>
                                        </dl>
                                        <div className="mt-3">
                                            <InvoiceNote open={sub.openRenewal} />
                                        </div>
                                        {actions(sub, "mt-3 [&>button]:flex-1 sm:[&>button]:flex-none")}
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
