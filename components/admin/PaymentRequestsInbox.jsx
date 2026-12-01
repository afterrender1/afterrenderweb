"use client";
import React, { useCallback, useMemo, useState } from "react";
import { AlertCircle, KeyRound, MailCheck, RefreshCw, Search, Send, Trash2, X } from "lucide-react";
import {
    Card,
    PageHeader,
    Skeleton,
    EmptyState,
    Snackbar,
    Modal,
    ModalHeader,
    ModalBody,
    ModalFooter,
    modalPanel,
    inputClass,
    selectClass,
    primaryBtn,
    secondaryBtn,
    ghostBtn,
    api,
    friendlyError,
} from "./ui";
import { useSWRConfig } from "swr";
import { KEYS, usePaymentRequests } from "./hooks";
import { formatFull, formatShort, formatRelative, useIsDesktop } from "./shared";
import { STATUS_LABEL, RequestStatus, Section, Rows, CopyValue, Stat, FilterTabs, ListSkeleton } from "./detail";
import SendPaymentLinkModal from "./SendPaymentLinkModal";
import SendAccessModal from "./SendAccessModal";
import { REQUEST_STATUSES, formatUsd, requestBillingText } from "@/app/lib/checkout";

/* ---------- Helpers ---------- */

const fullName = (r) => `${r.firstName} ${r.lastName}`.trim();

// Everything that happened to a request, oldest first
const activityOf = (r) => {
    const items = [
        { at: r.createdAt, text: `Checkout submitted (${r.itemName}, ${formatUsd(r.total)})` },
        { at: r.createdAt, text: r.emailSent ? "Notification emailed to you" : "Notification email failed (saved here only)", warn: !r.emailSent },
        ...(r.linkEmails || []).map((e) => ({ at: e.sentAt, text: `Payment link sent to ${[e.to, ...(e.cc || [])].join(", ")}` })),
        ...(r.accessEmails || []).map((e) => ({
            at: e.sentAt,
            text: e.confirmation
                ? `Order confirmation emailed to ${e.to} (existing login)`
                : `${e.accountCreated ? "Dashboard account created, login sent" : "New login details sent"} to ${e.to}`,
        })),
    ];
    if (r.paidAt) items.push({ at: r.paidAt, text: "Marked as paid" });
    return items.sort((a, b) => new Date(a.at) - new Date(b.at));
};

// The one thing to do next for a request
const nextStep = (r) => {
    const access = r.accessEmails || [];
    const links = r.linkEmails || [];
    if (r.status === "cancelled") return { text: "This request was cancelled." };
    if (r.status === "paid" && r.kind === "renewal") return { text: "Paid. The subscription was extended automatically and the customer got a confirmation email." };
    // The customer already had a dashboard login: they get a confirmation, never a new password
    const confirmations = access.filter((e) => e.confirmation);
    if (r.status === "paid" && (r.existingAccount || confirmations.length)) {
        return confirmations.length
            ? { text: `Customer already had a login. Order confirmation emailed ${formatShort(confirmations[confirmations.length - 1].sentAt)}.`, action: "confirm", label: "Resend confirmation" }
            : { text: "Customer already has a login, but the confirmation email didn't go out.", action: "confirm", label: "Send confirmation" };
    }
    if (r.status === "paid") {
        return access.length
            ? { text: `Login sent ${formatShort(access[access.length - 1].sentAt)}.`, action: "access", label: "Resend login" }
            : { text: "Payment received. Send the customer their login.", action: "access", label: "Send login & confirmation" };
    }
    return links.length
        ? { text: `Payment link sent ${formatShort(links[links.length - 1].sentAt)}. Waiting for payment.`, action: "link", label: "Send link again" }
        : { text: "Send the customer a payment link.", action: "link", label: "Send payment link" };
};

/* ---------- Pieces ---------- */

const ListItem = ({ r, active, onSelect }) => (
    <li>
        <button
            type="button"
            onClick={() => onSelect(r._id)}
            aria-current={active ? "true" : undefined}
            className={`w-full text-left pl-3 pr-4 py-3 border-l-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:bg-stone-100 ${
                active ? "bg-stone-100 border-stone-900" : "border-transparent hover:bg-stone-50"
            }`}
        >
            <span className="flex items-center gap-2">
                <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${r.read ? "bg-transparent" : "bg-blue-600"}`} />
                {!r.read && <span className="sr-only">Unread: </span>}
                <span className={`flex-1 min-w-0 truncate text-sm ${r.read ? "text-stone-700" : "font-semibold text-stone-900"}`}>{fullName(r)}</span>
                <time dateTime={r.createdAt} title={formatFull(r.createdAt)} className="shrink-0 text-xs text-stone-400 tabular-nums">
                    {formatRelative(r.createdAt)}
                </time>
            </span>
            <span className="mt-1 pl-3.5 flex items-center justify-between gap-3">
                <span className="truncate text-xs text-stone-500">
                    {r.kind === "renewal" && <span className="mr-1 font-medium text-stone-700">Renewal ·</span>}
                    {r.itemName}
                    {r.itemType === "subscription" ? ` · ${r.periodLabel}` : ""}
                </span>
                <span className="shrink-0 text-xs font-medium text-stone-900 tabular-nums">{formatUsd(r.total)}</span>
            </span>
            <span className="mt-1 pl-3.5 block">
                <RequestStatus status={r.status} />
            </span>
        </button>
    </li>
);

function RequestDetail({ r, busy, onStatus, onToggleRead, onDelete, onCopy, onSendLink, onSendAccess, onConfirm }) {
    const step = nextStep(r);
    const link = r.paymentLink || r.linkEmails?.[r.linkEmails.length - 1]?.paymentUrl;
    const tel = r.phone.replace(/[^\d+]/g, "");

    return (
        <div>
            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-stone-900 truncate">{fullName(r)}</h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                        {r.invoiceNumber && <span className="font-mono mr-1.5">{r.invoiceNumber}</span>}
                        {r.kind === "renewal" ? "Renewal requested" : "Requested"} <time dateTime={r.createdAt}>{formatFull(r.createdAt)}</time>
                        {" · "}
                        <a href={`/api/admin/payment-requests/${r._id}/invoice`} download className="text-stone-700 hover:underline">
                            Invoice PDF
                        </a>
                    </p>
                </div>
                <div className="sm:w-48 shrink-0">
                    <label htmlFor={`status-${r._id}`} className="sr-only">
                        Status
                    </label>
                    <select id={`status-${r._id}`} value={r.status} disabled={busy} onChange={(e) => onStatus(r, e.target.value)} className={selectClass}>
                        {REQUEST_STATUSES.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Next step */}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-md border border-stone-200 bg-stone-50 px-3.5 py-3">
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-900 tabular-nums">
                        {formatUsd(r.total)} <span className="font-normal text-stone-500">· {r.itemName}</span>
                    </p>
                    <p className="text-xs text-stone-600 mt-0.5">{step.text}</p>
                </div>
                {step.action && (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => (step.action === "access" ? onSendAccess(r) : step.action === "confirm" ? onConfirm(r) : onSendLink(r))}
                        className={`${primaryBtn} w-full sm:w-auto`}
                    >
                        {step.action === "access" ? <KeyRound size={15} /> : step.action === "confirm" ? <MailCheck size={15} /> : <Send size={15} />}
                        {step.label}
                    </button>
                )}
            </div>

            <Section title="Customer">
                <Rows
                    rows={[
                        ["Email", <CopyValue key="e" value={r.email} label="Email" href={`mailto:${r.email}`} onCopy={onCopy} />],
                        ["Phone", <CopyValue key="p" value={r.phone} label="Phone" href={`tel:${tel}`} onCopy={onCopy} />],
                        [
                            "Instagram",
                            r.instagram ? (
                                <a key="i" href={`https://www.instagram.com/${r.instagram}/`} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                    @{r.instagram}
                                </a>
                            ) : (
                                <span key="i" className="text-stone-400">
                                    Not provided
                                </span>
                            ),
                        ],
                    ]}
                />
            </Section>

            <Section title="Order">
                <Rows
                    rows={[
                        ["Plan", r.itemName],
                        ["Type", r.itemType === "subscription" ? "Subscription" : "On Demand package"],
                        ["Billing", requestBillingText(r)],
                        r.itemType === "subscription" && r.discountPercent > 0 && ["Regular price", `${formatUsd(r.basePrice)}/mo (${r.discountPercent}% off)`],
                        r.itemType === "subscription" && ["Monthly price", `${formatUsd(r.unitPrice)}/mo`],
                        r.itemType === "subscription" && r.months > 1 && ["Calculation", `${formatUsd(r.unitPrice)} × ${r.months} months`],
                        ["Total", <span key="t" className="font-semibold tabular-nums">{formatUsd(r.total)}</span>],
                        link && ["Payment link", <CopyValue key="l" value={link} label="Payment link" href={link} onCopy={onCopy} mono />],
                    ]}
                />
            </Section>

            <Section title="Activity">
                <ol className="space-y-1.5 text-sm">
                    {activityOf(r).map((a, i) => (
                        <li key={`${a.at}-${i}`} className="grid grid-cols-[110px_minmax(0,1fr)] sm:grid-cols-[130px_minmax(0,1fr)] gap-x-3">
                            <time dateTime={a.at} className="text-stone-400 tabular-nums">
                                {formatShort(a.at)}
                            </time>
                            <span className={a.warn ? "text-amber-700" : "text-stone-700"}>{a.text}</span>
                        </li>
                    ))}
                </ol>
            </Section>

            <div className="pt-4 mt-5 border-t border-stone-200 flex items-center justify-between gap-2">
                <button type="button" disabled={busy} onClick={() => onToggleRead(r)} className={ghostBtn}>
                    {r.read ? "Mark as unread" : "Mark as read"}
                </button>
                <button type="button" disabled={busy} onClick={() => onDelete(r)} className={dangerGhostBtn}>
                    <Trash2 size={15} />
                    Delete
                </button>
            </div>
        </div>
    );
}

/* ---------- Page ---------- */

const FILTERS = [{ id: "all", label: "All" }, { id: "unread", label: "Unread" }, ...REQUEST_STATUSES.map((s) => ({ ...s, label: s.id === "link_sent" ? "Link sent" : s.label }))];
const dangerGhostBtn = ghostBtn.replace("text-stone-700 hover:bg-stone-100", "text-red-600 hover:bg-red-50");
const dangerSolidBtn = primaryBtn.replace("bg-stone-900 text-stone-50 hover:bg-stone-800", "bg-red-600 text-white hover:bg-red-700");

export default function PaymentRequestsInbox() {
    const { data, error, isLoading, isValidating, mutate } = usePaymentRequests();
    const { mutate: globalMutate } = useSWRConfig();
    const requests = useMemo(() => data?.requests ?? [], [data]);
    const isDesktop = useIsDesktop();

    const [filter, setFilter] = useState("all");
    const [query, setQuery] = useState("");
    const [selectedId, setSelectedId] = useState(null);
    const [busyId, setBusyId] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [sendFor, setSendFor] = useState(null);
    const [accessFor, setAccessFor] = useState(null);
    const [toast, setToast] = useState(null);
    const closeToast = useCallback(() => setToast(null), []);

    const counts = useMemo(() => {
        const c = { all: requests.length, unread: 0 };
        for (const s of REQUEST_STATUSES) c[s.id] = 0;
        for (const r of requests) {
            if (!r.read) c.unread += 1;
            c[r.status] = (c[r.status] || 0) + 1;
        }
        return c;
    }, [requests]);

    const paidRevenue = useMemo(() => requests.filter((r) => r.status === "paid").reduce((sum, r) => sum + (r.total || 0), 0), [requests]);

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return requests.filter((r) => {
            if (filter === "unread" && r.read) return false;
            if (filter !== "all" && filter !== "unread" && r.status !== filter) return false;
            if (!q) return true;
            return [fullName(r), r.email, r.phone, r.instagram, r.itemName].some((v) => String(v || "").toLowerCase().includes(q));
        });
    }, [requests, filter, query]);

    const selected = requests.find((r) => r._id === selectedId) || null;

    // Swaps one request in the cache; keeps the global unread count in step
    const replaceLocal = (id, next) =>
        mutate(
            (d) => {
                if (!d) return d;
                let unread = d.unread || 0;
                const list = d.requests.map((r) => {
                    if (r._id !== id) return r;
                    const merged = typeof next === "function" ? next(r) : next;
                    if (merged.read !== r.read) unread += merged.read ? -1 : 1;
                    return merged;
                });
                return { ...d, requests: list, unread: Math.max(0, unread) };
            },
            { revalidate: false }
        );

    const save = async (r, changes, message) => {
        const previous = data;
        setBusyId(r._id);
        replaceLocal(r._id, (cur) => ({ ...cur, ...changes }));
        try {
            const res = await api(`/api/admin/payment-requests/${r._id}`, { method: "PATCH", body: JSON.stringify(changes) });
            if (res.request) replaceLocal(r._id, res.request);
            if (message) setToast({ message: typeof message === "function" ? message(res) : message });
        } catch (err) {
            mutate(previous, { revalidate: false });
            setToast({ type: "error", message: friendlyError(err, "Couldn't update the request.") });
        } finally {
            setBusyId(null);
        }
    };

    const select = (id) => {
        setSelectedId(id);
        const r = requests.find((x) => x._id === id);
        // Opening a request marks it read (quietly; failures roll back)
        if (r && !r.read) save(r, { read: true });
    };

    const onStatus = async (r, status) => {
        const sub = r.itemType === "subscription";
        const message =
            status === "paid" && sub
                ? r.kind === "renewal"
                    ? "Marked as Paid. The subscription is extended and the customer was emailed."
                    : "Marked as Paid. The subscription has started."
                : r.status === "paid" && sub
                  ? `Marked as “${STATUS_LABEL[status]}”. The subscription change was undone.`
                  : `Marked as “${STATUS_LABEL[status]}”`;
        // Paid first orders from customers who already have a login get their confirmation automatically
        await save(r, { status }, (res) =>
            res?.confirmation?.existing
                ? res.confirmation.emailed
                    ? "Marked as Paid. The customer already had a login, so their order confirmation was emailed."
                    : res.confirmation.failed
                      ? "Marked as Paid. The customer already has a login, but the confirmation email failed. Use Send confirmation."
                      : "Marked as Paid. The customer already has a login."
                : message
        );
        // Subscriptions changed: refresh the Users and Renewals lists too
        globalMutate(KEYS.users);
        globalMutate(KEYS.renewals);
    };
    const onToggleRead = (r) => save(r, { read: !r.read }, r.read ? "Marked as unread" : "Marked as read");

    const onCopy = async (text, label) => {
        try {
            await navigator.clipboard.writeText(text);
            setToast({ message: `${label} copied` });
        } catch {
            setToast({ type: "error", message: "Couldn't copy to clipboard" });
        }
    };

    const onLinkSent = (updated, to) => {
        replaceLocal(updated._id, updated);
        setSendFor(null);
        setToast({ message: `Payment link sent to ${to}` });
    };

    const onConfirm = async (r) => {
        setBusyId(r._id);
        try {
            const res = await api(`/api/admin/payment-requests/${r._id}/send-confirmation`, { method: "POST" });
            replaceLocal(r._id, res.request);
            setToast({ message: `Order confirmation sent to ${r.email}` });
        } catch (err) {
            setToast({ type: "error", message: friendlyError(err, "The email couldn't be sent.") });
        } finally {
            setBusyId(null);
        }
    };

    const onAccessSent = (updated, to, created) => {
        replaceLocal(updated._id, updated);
        setAccessFor(null);
        setToast({ message: created ? `Account created and login sent to ${to}` : `New login details sent to ${to}` });
    };

    const doDelete = async () => {
        const r = confirmDelete;
        if (!r) return;
        setBusyId(r._id);
        try {
            await api(`/api/admin/payment-requests/${r._id}`, { method: "DELETE" });
            mutate(
                (d) =>
                    d && {
                        ...d,
                        requests: d.requests.filter((x) => x._id !== r._id),
                        total: Math.max(0, (d.total || 1) - 1),
                        unread: Math.max(0, (d.unread || 0) - (r.read ? 0 : 1)),
                    },
                { revalidate: false }
            );
            if (selectedId === r._id) setSelectedId(null);
            setConfirmDelete(null);
            setToast({ message: "Payment request deleted" });
        } catch (err) {
            setToast({ type: "error", message: friendlyError(err, "Couldn't delete the request.") });
        } finally {
            setBusyId(null);
        }
    };

    const detail = selected && (
        <RequestDetail
            r={selected}
            busy={busyId === selected._id}
            onStatus={onStatus}
            onToggleRead={onToggleRead}
            onDelete={setConfirmDelete}
            onCopy={onCopy}
            onSendLink={setSendFor}
            onSendAccess={setAccessFor}
            onConfirm={onConfirm}
        />
    );

    return (
        <div>
            <PageHeader
                title="Payment requests"
                description="Orders from the checkout page. Send the payment link, mark it paid, then send the customer's login."
                actions={
                    <button type="button" onClick={() => mutate()} disabled={isValidating} className={secondaryBtn}>
                        <RefreshCw size={15} className={isValidating ? "animate-spin" : ""} />
                        Refresh
                    </button>
                }
            />

            {/* Totals */}
            {isLoading ? (
                <Skeleton className="h-[74px] mb-5 rounded-lg" />
            ) : (
                <Card className="mb-5 grid grid-cols-2 sm:grid-cols-4 overflow-hidden">
                    <Stat label="Total requests" value={data?.total ?? requests.length} />
                    <Stat label="Unread" value={data?.unread ?? counts.unread} className="border-l" />
                    <Stat label="Waiting for payment link" value={counts.new} className="border-t sm:border-t-0 sm:border-l" />
                    <Stat label="Paid" value={counts.paid} hint={`${formatUsd(paidRevenue)} collected`} className="border-t border-l sm:border-t-0" />
                </Card>
            )}

            {error && !data ? (
                <EmptyState
                    icon={AlertCircle}
                    title="Couldn't load payment requests"
                    description={friendlyError(error)}
                    action={
                        <button type="button" onClick={() => mutate()} className={secondaryBtn}>
                            <RefreshCw size={15} />
                            Try again
                        </button>
                    }
                />
            ) : !isLoading && requests.length === 0 ? (
                <EmptyState title="No payment requests yet" description="When a customer completes the checkout form, the request shows up here and in your email." />
            ) : (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
                    {/* List */}
                    <Card className="overflow-hidden min-w-0">
                        <div className="p-3 pb-0">
                            <div className="relative">
                                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                                <input
                                    type="search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search name, email, plan"
                                    aria-label="Search payment requests"
                                    className={`${inputClass} pl-9 pr-9`}
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => setQuery("")}
                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-stone-400 hover:text-stone-700 cursor-pointer"
                                        aria-label="Clear search"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>
                        </div>
                        <FilterTabs filters={FILTERS} active={filter} counts={counts} onChange={setFilter} label="Filter payment requests" />

                        {isLoading ? (
                            <ListSkeleton />
                        ) : visible.length === 0 ? (
                            <p className="px-4 py-10 text-center text-sm text-stone-500">Nothing matches this filter.</p>
                        ) : (
                            <ul className="divide-y divide-stone-100">
                                {visible.map((r) => (
                                    <ListItem key={r._id} r={r} active={r._id === selectedId} onSelect={select} />
                                ))}
                            </ul>
                        )}
                    </Card>

                    {/* Detail (desktop) */}
                    {isDesktop && (
                        <Card className="p-5 min-w-0 lg:sticky lg:top-6">
                            {detail || <p className="py-16 text-center text-sm text-stone-500">Select a request to see the customer, the order and what to do next.</p>}
                        </Card>
                    )}
                </div>
            )}

            {/* Detail (phones / tablets) */}
            {!isDesktop && selected && (
                <Modal onClose={() => setSelectedId(null)} className="sm:max-w-lg">
                    <div className={modalPanel}>
                        <ModalHeader title="Payment request" onClose={() => setSelectedId(null)} />
                        <ModalBody>{detail}</ModalBody>
                    </div>
                </Modal>
            )}

            {sendFor && <SendPaymentLinkModal request={sendFor} onClose={() => setSendFor(null)} onSent={onLinkSent} />}
            {accessFor && <SendAccessModal request={accessFor} onClose={() => setAccessFor(null)} onSent={onAccessSent} />}

            {confirmDelete && (
                <Modal onClose={() => busyId !== confirmDelete._id && setConfirmDelete(null)} className="sm:max-w-md">
                    <div className={modalPanel}>
                        <ModalHeader title="Delete payment request?" onClose={() => setConfirmDelete(null)} disabled={busyId === confirmDelete._id} />
                        <ModalBody>
                            <p className="text-sm text-stone-600">
                                The request from <span className="font-medium text-stone-900">{fullName(confirmDelete)}</span> for{" "}
                                <span className="font-medium text-stone-900">{confirmDelete.itemName}</span> will be removed permanently. Emails already sent and
                                the customer&apos;s dashboard account are not affected.
                            </p>
                        </ModalBody>
                        <ModalFooter>
                            <button type="button" onClick={() => setConfirmDelete(null)} disabled={busyId === confirmDelete._id} className={secondaryBtn}>
                                Cancel
                            </button>
                            <button type="button" onClick={doDelete} disabled={busyId === confirmDelete._id} className={dangerSolidBtn}>
                                <Trash2 size={15} />
                                {busyId === confirmDelete._id ? "Deleting…" : "Delete"}
                            </button>
                        </ModalFooter>
                    </div>
                </Modal>
            )}

            <Snackbar toast={toast} onClose={closeToast} />
        </div>
    );
}
