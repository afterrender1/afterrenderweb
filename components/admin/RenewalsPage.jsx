"use client";
import React, { useCallback, useMemo, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Card, PageHeader, Skeleton, EmptyState, Snackbar, secondaryBtn, friendlyError } from "./ui";
import { useRenewals } from "./hooks";
import { Dot, Stat, FilterTabs } from "./detail";
import { ExtendDialog, RenewalInvoiceFlow } from "./subscriptionActions";
import { formatUsd } from "@/app/lib/checkout";
import { STATE_META, daysLeftText, formatDay, subscriptionState } from "@/app/lib/subscriptions";

const TONE_DOT = { green: "bg-emerald-500", red: "bg-red-500", gray: "bg-stone-400" };
const smallBtn = "inline-flex items-center h-8 px-3 rounded-md border border-stone-200 bg-white text-xs font-medium text-stone-800 hover:bg-stone-50 cursor-pointer whitespace-nowrap";

// What's happening with the renewal invoice for a row
const InvoiceNote = ({ open }) => {
    if (!open) return <span className="text-stone-400">No invoice yet</span>;
    if (open.status === "link_sent") return <span className="text-amber-700">{open.invoiceNumber}: sent, waiting for payment</span>;
    return <span className="text-blue-700">{open.invoiceNumber}: not sent yet</span>;
};

const FILTERS = [
    { id: "all", label: "All" },
    { id: "expired", label: "Expired" },
    { id: "renewal_due", label: "Renewal due" },
    { id: "soon", label: "Ending in 7 days" },
];

export default function RenewalsPage() {
    const { data, error, isLoading, isValidating, mutate } = useRenewals();
    const now = useMemo(() => (data ? new Date() : new Date(0)), [data]);
    const rows = useMemo(() => (data?.renewals ?? []).map((sub) => ({ sub, state: subscriptionState(sub, now) })), [data, now]);

    const [filter, setFilter] = useState("all");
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
    const visible = rows.filter((r) => filter === "all" || (filter === "soon" ? r.state.key === "active" : r.state.key === filter));
    const awaiting = rows.filter((r) => r.sub.openRenewal?.status === "link_sent").reduce((sum, r) => sum + (r.sub.openRenewal.total || 0), 0);

    const actions = (sub) => (
        <div className="flex flex-wrap gap-1.5 justify-end">
            <button type="button" onClick={() => setDialog({ type: "renewal", sub })} className={smallBtn}>
                {sub.openRenewal ? "Open invoice" : "Send renewal invoice"}
            </button>
            <button type="button" onClick={() => setDialog({ type: "extend", sub })} className={smallBtn}>
                Extend
            </button>
        </div>
    );

    return (
        <div>
            <PageHeader
                title="Renewals"
                description="Plans ending in the next 7 days, in their 3-day grace period, or expired. Marking a renewal invoice Paid extends the plan."
                actions={
                    <button type="button" onClick={() => mutate()} disabled={isValidating} className={secondaryBtn}>
                        <RefreshCw size={15} className={isValidating ? "animate-spin" : ""} />
                        Refresh
                    </button>
                }
            />

            {isLoading ? (
                <Skeleton className="h-[74px] mb-5 rounded-lg" />
            ) : (
                <Card className="mb-5 grid grid-cols-2 sm:grid-cols-4 overflow-hidden">
                    <Stat label="Expired" value={counts.expired} />
                    <Stat label="Renewal due (grace)" value={counts.renewal_due} className="border-l" />
                    <Stat label="Ending in 7 days" value={counts.soon} className="border-t sm:border-t-0 sm:border-l" />
                    <Stat label="Invoices awaiting payment" value={formatUsd(awaiting)} className="border-t border-l sm:border-t-0" />
                </Card>
            )}

            {error && !data ? (
                <EmptyState
                    icon={AlertCircle}
                    title="Couldn't load renewals"
                    description={friendlyError(error)}
                    action={
                        <button type="button" onClick={() => mutate()} className={secondaryBtn}>
                            <RefreshCw size={15} />
                            Try again
                        </button>
                    }
                />
            ) : !isLoading && rows.length === 0 ? (
                <EmptyState title="Nothing to renew right now" description="Plans show up here 7 days before they end, and stay until they're renewed, extended or cancelled." />
            ) : (
                <Card className="overflow-hidden">
                    <FilterTabs filters={FILTERS} active={filter} counts={counts} onChange={setFilter} label="Filter renewals" />
                    {isLoading ? (
                        <div className="p-4 space-y-3" aria-hidden="true">
                            {[0, 1, 2].map((i) => (
                                <Skeleton key={i} className="h-12" />
                            ))}
                        </div>
                    ) : visible.length === 0 ? (
                        <p className="px-4 py-10 text-center text-sm text-stone-500">Nothing in this group.</p>
                    ) : (
                        <>
                            {/* Desktop */}
                            <table className="hidden md:table w-full text-sm">
                                <thead className="text-left text-xs text-stone-500 border-b border-stone-200">
                                    <tr>
                                        <th className="px-4 py-2.5 font-medium">Customer</th>
                                        <th className="px-4 py-2.5 font-medium">Plan</th>
                                        <th className="px-4 py-2.5 font-medium">Ends / ended</th>
                                        <th className="px-4 py-2.5 font-medium">Status</th>
                                        <th className="px-4 py-2.5 font-medium">Renewal invoice</th>
                                        <th className="px-4 py-2.5 font-medium">
                                            <span className="sr-only">Actions</span>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-stone-100">
                                    {visible.map(({ sub, state }) => (
                                        <tr key={sub._id} className="align-middle">
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-stone-900">{sub.customerName || sub.email}</p>
                                                <p className="text-xs text-stone-500">{sub.email}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="text-stone-900">{sub.planName}</p>
                                                <p className="text-xs text-stone-500">
                                                    {sub.periodLabel} · {formatUsd(sub.unitPrice)}/mo
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <p className="text-stone-900">{formatDay(sub.currentPeriodEnd)}</p>
                                                <p className="text-xs text-stone-500">{daysLeftText(state)}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <Dot className={TONE_DOT[STATE_META[state.key].tone]}>{STATE_META[state.key].label}</Dot>
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <InvoiceNote open={sub.openRenewal} />
                                            </td>
                                            <td className="px-4 py-3">{actions(sub)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {/* Phones */}
                            <ul className="md:hidden divide-y divide-stone-100">
                                {visible.map(({ sub, state }) => (
                                    <li key={sub._id} className="p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="font-medium text-stone-900 truncate">{sub.customerName || sub.email}</p>
                                                <p className="text-xs text-stone-500 truncate">
                                                    {sub.planName} · {formatDay(sub.currentPeriodEnd)} · {daysLeftText(state)}
                                                </p>
                                            </div>
                                            <Dot className={TONE_DOT[STATE_META[state.key].tone]}>{STATE_META[state.key].label}</Dot>
                                        </div>
                                        <p className="mt-1.5 text-xs">
                                            <InvoiceNote open={sub.openRenewal} />
                                        </p>
                                        <div className="mt-3">{actions(sub)}</div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </Card>
            )}

            {dialog?.type === "renewal" && <RenewalInvoiceFlow sub={dialog.sub} onClose={closeDialog} onToast={setToast} />}
            {dialog?.type === "extend" && <ExtendDialog sub={dialog.sub} onClose={closeDialog} onToast={setToast} />}

            <Snackbar toast={toast} onClose={closeToast} />
        </div>
    );
}
