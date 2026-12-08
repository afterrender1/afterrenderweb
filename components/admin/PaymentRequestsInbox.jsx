"use client";
import React, { useCallback, useMemo, useState } from "react";
import {
    AlertCircle,
    Check,
    Download,
    Inbox,
    KeyRound,
    MailCheck,
    MailOpen,
    Mail,
    RefreshCw,
    ReceiptText,
    Search,
    Send,
    Trash2,
    X,
    DollarSign,
    Clock,
    CircleDot,
} from "lucide-react";
import {
    Panel,
    Chip,
    Avatar,
    Skeleton,
    EmptyState,
    Snackbar,
    Modal,
    ModalHeader,
    ModalBody,
    ModalFooter,
    modalPanel,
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
import { STATUS_LABEL, Rows, CopyValue } from "./detail";
import SendPaymentLinkModal from "./SendPaymentLinkModal";
import SendAccessModal from "./SendAccessModal";
import { REQUEST_STATUSES, formatUsd, requestBillingText } from "@/app/lib/checkout";

/* ---------- Helpers ---------- */

const fullName = (r) => `${r.firstName} ${r.lastName}`.trim();
const num = (n) => Number(n || 0).toLocaleString("en-US");
const plural = (n, word) => `${num(n)} ${word}${n === 1 ? "" : "s"}`;

const STATUS_DOT = { new: "bg-blue-500", link_sent: "bg-amber-500", paid: "bg-emerald-500", cancelled: "bg-stone-400" };
const StatusChip = ({ status }) => <Chip dot={STATUS_DOT[status] || STATUS_DOT.new}>{STATUS_LABEL[status] || "New"}</Chip>;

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

// Where the request is in the flow, from data the request already carries (display only)
const progressOf = (r) => {
    const access = r.accessEmails || [];
    const paid = r.status === "paid";
    const linkSent = (r.linkEmails || []).length > 0 || r.status === "link_sent" || paid;
    const existing = r.existingAccount || access.some((e) => e.confirmation);
    const last =
        r.kind === "renewal"
            ? { label: "Plan extended", done: paid }
            : existing
              ? { label: "Confirmation sent", done: access.some((e) => e.confirmation) }
              : { label: "Login sent", done: access.some((e) => !e.confirmation) };
    return [
        { label: "Request received", done: true },
        { label: "Payment link sent", done: linkSent },
        { label: "Paid", done: paid },
        last,
    ];
};

/* ---------- Pieces ---------- */

const StatCard = ({ icon: Icon, label, value, note, active, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`group text-left flex flex-col bg-white border rounded-2xl p-5 transition-[border-color,box-shadow] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 min-w-0 ${
            active
                ? "border-stone-900 shadow-[0_0_0_1px_rgba(28,25,23,1)]"
                : "border-stone-200 shadow-[0_1px_2px_rgba(28,25,23,0.04)] hover:border-stone-300 hover:shadow-[0_4px_16px_-6px_rgba(28,25,23,0.12)]"
        }`}
    >
        <span className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-stone-500 truncate">{label}</span>
            <Icon size={16} strokeWidth={1.75} className={`shrink-0 transition-colors ${active ? "text-stone-900" : "text-stone-400 group-hover:text-stone-900"}`} />
        </span>
        <span className="mt-3 text-[28px] leading-none font-semibold tracking-tight text-stone-900 tabular-nums truncate">{value}</span>
        <span className="mt-3 text-xs text-stone-500 truncate">{note}</span>
    </button>
);

const ListItem = ({ r, active, onSelect }) => {
    const name = fullName(r);
    return (
        <li>
            <button
                type="button"
                onClick={() => onSelect(r._id)}
                aria-current={active ? "true" : undefined}
                className={`w-full text-left flex gap-3 px-3 py-3 rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 ${
                    active ? "bg-stone-100" : "hover:bg-stone-50"
                }`}
            >
                <span className="relative">
                    <Avatar text={name || r.email} />
                    {!r.read && <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-blue-600 ring-2 ring-white" />}
                </span>
                <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2">
                        {!r.read && <span className="sr-only">Unread: </span>}
                        <span className={`flex-1 min-w-0 truncate text-sm ${r.read ? "font-medium text-stone-700" : "font-semibold text-stone-900"}`}>{name}</span>
                        <time dateTime={r.createdAt} title={formatFull(r.createdAt)} className="shrink-0 text-xs text-stone-400 tabular-nums">
                            {formatRelative(r.createdAt)}
                        </time>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-3">
                        <span className="truncate text-xs text-stone-500">
                            {r.kind === "renewal" && <span className="mr-1 font-medium text-stone-700">Renewal ·</span>}
                            {r.itemName}
                            {r.itemType === "subscription" ? ` · ${r.periodLabel}` : ""}
                        </span>
                        <span className="shrink-0 text-sm font-semibold text-stone-900 tabular-nums">{formatUsd(r.total)}</span>
                    </span>
                    <span className="mt-2 block">
                        <StatusChip status={r.status} />
                    </span>
                </span>
            </button>
        </li>
    );
};

// Horizontal steps: done steps are filled, the first open one is "current"
const Progress = ({ r }) => {
    if (r.status === "cancelled") {
        return (
            <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-600">
                <X size={16} className="text-stone-400" aria-hidden="true" />
                This request was cancelled. Change the status to reopen it.
            </div>
        );
    }
    const steps = progressOf(r);
    const current = steps.findIndex((s) => !s.done);
    return (
        <ol className="grid grid-cols-2 sm:grid-cols-4 gap-x-2 gap-y-4" aria-label="Progress">
            {steps.map((s, i) => {
                const isCurrent = i === current;
                return (
                    <li key={s.label} className="relative flex flex-col gap-2 min-w-0">
                        <span className="flex items-center gap-2">
                            <span
                                className={`size-6 shrink-0 grid place-items-center rounded-full text-[11px] font-semibold ${
                                    s.done ? "bg-stone-900 text-white" : isCurrent ? "bg-white text-stone-900 ring-2 ring-stone-900" : "bg-stone-100 text-stone-400"
                                }`}
                            >
                                {s.done ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : i + 1}
                            </span>
                            {i < steps.length - 1 && <span aria-hidden="true" className={`hidden sm:block h-0.5 flex-1 rounded-full ${s.done ? "bg-stone-900" : "bg-stone-200"}`} />}
                        </span>
                        <span className={`text-xs leading-snug ${s.done ? "text-stone-900 font-semibold" : isCurrent ? "text-stone-900 font-medium" : "text-stone-400"}`}>
                            {s.label}
                            <span className="sr-only">{s.done ? " (done)" : isCurrent ? " (next)" : ""}</span>
                        </span>
                    </li>
                );
            })}
        </ol>
    );
};

const Block = ({ title, children }) => (
    <section className="rounded-xl border border-stone-200 p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-3">{title}</h3>
        {children}
    </section>
);

function RequestDetail({ r, busy, onStatus, onToggleRead, onDelete, onCopy, onSendLink, onSendAccess, onConfirm }) {
    const step = nextStep(r);
    const link = r.paymentLink || r.linkEmails?.[r.linkEmails.length - 1]?.paymentUrl;
    const tel = r.phone.replace(/[^\d+]/g, "");
    const name = fullName(r);
    const activity = activityOf(r);

    return (
        <div>
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                    <Avatar text={name || r.email} className="size-12 text-base" />
                    <div className="min-w-0">
                        <h2 className="text-lg font-semibold tracking-tight text-stone-900 truncate">{name}</h2>
                        <p className="text-sm text-stone-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                            {r.invoiceNumber && <span className="font-mono text-xs text-stone-600 bg-stone-100 rounded px-1.5 py-0.5">{r.invoiceNumber}</span>}
                            <span>
                                {r.kind === "renewal" ? "Renewal requested" : "Requested"} <time dateTime={r.createdAt}>{formatFull(r.createdAt)}</time>
                            </span>
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <a href={`/api/admin/payment-requests/${r._id}/invoice`} download className={`${secondaryBtn} !rounded-lg`} title="Download invoice PDF">
                        <Download size={15} />
                        Invoice
                    </a>
                    <div className="w-44">
                        <label htmlFor={`status-${r._id}`} className="sr-only">
                            Status
                        </label>
                        <select id={`status-${r._id}`} value={r.status} disabled={busy} onChange={(e) => onStatus(r, e.target.value)} className={`${selectClass} !rounded-lg font-medium`}>
                            {REQUEST_STATUSES.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Progress */}
            <div className="mt-6">
                <Progress r={r} />
            </div>

            {/* Next step */}
            <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl bg-stone-50 border border-stone-200 p-4">
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">{step.action ? "Next step" : "Status"}</p>
                    <p className="mt-1 text-sm text-stone-800">{step.text}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 tabular-nums">
                        {formatUsd(r.total)} <span className="text-sm font-normal text-stone-500">· {r.itemName}</span>
                    </p>
                </div>
                {step.action && (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => (step.action === "access" ? onSendAccess(r) : step.action === "confirm" ? onConfirm(r) : onSendLink(r))}
                        className={`${primaryBtn} !h-11 !px-5 !rounded-lg w-full sm:w-auto`}
                    >
                        {step.action === "access" ? <KeyRound size={16} /> : step.action === "confirm" ? <MailCheck size={16} /> : <Send size={16} />}
                        {busy && step.action === "confirm" ? "Sending…" : step.label}
                    </button>
                )}
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-2">
                <Block title="Customer">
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
                </Block>

                <Block title="Order">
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
                </Block>
            </div>

            <div className="mt-4">
                <Block title="Activity">
                    <ol className="relative">
                        {activity.map((a, i) => (
                            <li key={`${a.at}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
                                {i < activity.length - 1 && <span aria-hidden="true" className="absolute left-[5px] top-4 bottom-0 w-px bg-stone-200" />}
                                <span aria-hidden="true" className={`relative mt-1.5 size-[11px] shrink-0 rounded-full ring-[3px] ring-white ${a.warn ? "bg-amber-500" : "bg-stone-300"}`} />
                                <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-4">
                                    <span className={`text-sm ${a.warn ? "text-amber-700" : "text-stone-700"}`}>{a.text}</span>
                                    <time dateTime={a.at} className="shrink-0 text-xs text-stone-400 tabular-nums">
                                        {formatShort(a.at)}
                                    </time>
                                </div>
                            </li>
                        ))}
                    </ol>
                </Block>
            </div>

            <div className="pt-4 mt-5 border-t border-stone-200 flex items-center justify-between gap-2">
                <button type="button" disabled={busy} onClick={() => onToggleRead(r)} className={`${ghostBtn} !rounded-lg`}>
                    {r.read ? <Mail size={15} /> : <MailOpen size={15} />}
                    {r.read ? "Mark as unread" : "Mark as read"}
                </button>
                <button type="button" disabled={busy} onClick={() => onDelete(r)} className={`${dangerGhostBtn} !rounded-lg`}>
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

    // `message` is a toast ({ title, message }) or a function of the API response returning one
    const save = async (r, changes, message) => {
        const previous = data;
        setBusyId(r._id);
        replaceLocal(r._id, (cur) => ({ ...cur, ...changes }));
        try {
            const res = await api(`/api/admin/payment-requests/${r._id}`, { method: "PATCH", body: JSON.stringify(changes) });
            if (res.request) replaceLocal(r._id, res.request);
            if (message) setToast({ type: "success", ...(typeof message === "function" ? message(res) : message) });
        } catch (err) {
            mutate(previous, { revalidate: false });
            setToast({ type: "error", title: "Update failed", message: friendlyError(err, "Couldn't update the request. Nothing was changed.") });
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
        const label = STATUS_LABEL[status];
        const message =
            status === "paid" && sub
                ? r.kind === "renewal"
                    ? { title: "Payment received", message: "The subscription is extended and the customer was emailed." }
                    : { title: "Payment received", message: "Marked as Paid. The subscription has started." }
                : r.status === "paid" && sub
                  ? { title: `Moved to “${label}”`, message: "The subscription change was undone." }
                  : status === "paid"
                    ? { title: "Payment received", message: `${fullName(r)}'s request is marked as Paid.` }
                    : { title: `Status updated`, message: `${fullName(r)}'s request is now “${label}”.` };
        // Paid first orders from customers who already have a login get their confirmation automatically
        await save(r, { status }, (res) =>
            res?.confirmation?.existing
                ? res.confirmation.emailed
                    ? { title: "Payment received", message: "The customer already had a login, so their order confirmation was emailed." }
                    : res.confirmation.failed
                      ? { type: "error", title: "Paid, but email failed", message: "The customer already has a login, but the confirmation email failed. Use Send confirmation." }
                      : { title: "Payment received", message: "Marked as Paid. The customer already has a login." }
                : message
        );
        // Subscriptions changed: refresh the Users and Renewals lists too
        globalMutate(KEYS.users);
        globalMutate(KEYS.renewals);
    };
    const onToggleRead = (r) =>
        save(r, { read: !r.read }, r.read ? { title: "Marked as unread", message: "It's back at the top of your Unread list." } : { title: "Marked as read" });

    const onCopy = async (text, label) => {
        try {
            await navigator.clipboard.writeText(text);
            setToast({ type: "success", title: `${label} copied`, message: "Ready to paste." });
        } catch {
            setToast({ type: "error", title: "Copy failed", message: "Your browser blocked the clipboard. Select the text and copy it manually." });
        }
    };

    const onLinkSent = (updated, to) => {
        replaceLocal(updated._id, updated);
        setSendFor(null);
        setToast({ type: "success", title: "Payment link sent", message: `Emailed to ${to}. Mark it Paid once the payment comes in.` });
    };

    const onConfirm = async (r) => {
        setBusyId(r._id);
        try {
            const res = await api(`/api/admin/payment-requests/${r._id}/send-confirmation`, { method: "POST" });
            replaceLocal(r._id, res.request);
            setToast({ type: "success", title: "Confirmation sent", message: `Order confirmation emailed to ${r.email}.` });
        } catch (err) {
            setToast({ type: "error", title: "Email not sent", message: friendlyError(err, "The email couldn't be sent. Try again in a moment.") });
        } finally {
            setBusyId(null);
        }
    };

    const onAccessSent = (updated, to, created) => {
        replaceLocal(updated._id, updated);
        setAccessFor(null);
        setToast(
            created
                ? { type: "success", title: "Account created", message: `Login details sent to ${to}. They can sign in now.` }
                : { type: "success", title: "Login details sent", message: `New login details emailed to ${to}.` }
        );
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
            setToast({ type: "success", title: "Request deleted", message: `${fullName(r)}'s request was removed.` });
        } catch (err) {
            setToast({ type: "error", title: "Delete failed", message: friendlyError(err, "Couldn't delete the request.") });
        } finally {
            setBusyId(null);
        }
    };

    const refresh = async () => {
        try {
            const res = await mutate();
            if (res) setToast({ type: "success", title: "Up to date", message: `${plural(res.total ?? res.requests?.length ?? 0, "request")} loaded.` });
            else setToast({ type: "error", title: "Refresh failed", message: "Couldn't reach the server. Showing the last loaded list." });
        } catch (err) {
            setToast({ type: "error", title: "Refresh failed", message: friendlyError(err) });
        }
    };

    // Stat cards double as quick filters (click again to clear)
    const toggleFilter = (id) => setFilter((f) => (f === id ? "all" : id));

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

    const refreshButton = (label = "Refresh") => (
        <button type="button" onClick={refresh} disabled={isValidating} className={`${secondaryBtn} !h-10 !rounded-lg`}>
            <RefreshCw size={15} className={isValidating ? "animate-spin" : ""} />
            {label}
        </button>
    );

    return (
        <div>
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-7">
                <div className="min-w-0">
                    <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-stone-900">Payment requests</h1>
                    <p className="text-[15px] text-stone-500 mt-1">Orders from the checkout page. Send the payment link, mark it paid, then send the customer&apos;s login.</p>
                </div>
                {refreshButton()}
            </div>

            {/* Totals (click to filter) */}
            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <Skeleton key={i} className="h-[126px] rounded-2xl" />
                    ))}
                </div>
            ) : (
                data && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
                        <StatCard icon={ReceiptText} label="Total requests" value={num(data.total ?? requests.length)} note="Show all requests" active={filter === "all"} onClick={() => setFilter("all")} />
                        <StatCard
                            icon={Inbox}
                            label="Unread"
                            value={num(data.unread ?? counts.unread)}
                            note={counts.unread ? "Click to see only unread" : "All caught up"}
                            active={filter === "unread"}
                            onClick={() => toggleFilter("unread")}
                        />
                        <StatCard
                            icon={Clock}
                            label="Waiting for payment link"
                            value={num(counts.new)}
                            note={counts.new ? "Needs a payment link" : "Nothing waiting"}
                            active={filter === "new"}
                            onClick={() => toggleFilter("new")}
                        />
                        <StatCard
                            icon={DollarSign}
                            label="Paid"
                            value={num(counts.paid)}
                            note={`${formatUsd(paidRevenue)} collected`}
                            active={filter === "paid"}
                            onClick={() => toggleFilter("paid")}
                        />
                    </div>
                )
            )}

            {error && !data ? (
                <EmptyState icon={AlertCircle} title="Couldn't load payment requests" description={friendlyError(error)} action={refreshButton("Try again")} />
            ) : !isLoading && requests.length === 0 ? (
                <EmptyState title="No payment requests yet" description="When a customer completes the checkout form, the request shows up here and in your email." />
            ) : (
                <div className="grid gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] items-start">
                    {/* List */}
                    <Panel className="overflow-hidden min-w-0">
                        <div className="p-4 pb-3 border-b border-stone-100">
                            <div className="relative">
                                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                                <input
                                    type="search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search name, email, phone, plan"
                                    aria-label="Search payment requests"
                                    className="h-10 w-full rounded-lg border border-stone-200 bg-white pl-9 pr-9 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors hover:border-stone-300 focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 [&::-webkit-search-cancel-button]:hidden"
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

                            {/* Filter pills */}
                            <div role="tablist" aria-label="Filter payment requests" className="mt-3 flex flex-wrap gap-1.5">
                                {FILTERS.map((f) => {
                                    const active = filter === f.id;
                                    return (
                                        <button
                                            key={f.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            onClick={() => setFilter(f.id)}
                                            className={`shrink-0 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 ${
                                                active ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
                                            }`}
                                        >
                                            {f.label}
                                            <span className={`tabular-nums text-xs ${active ? "text-white/60" : "text-stone-400"}`}>{counts[f.id] ?? 0}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {isLoading ? (
                            <div className="p-3 space-y-2" aria-hidden="true">
                                {Array.from({ length: 6 }, (_, i) => (
                                    <Skeleton key={i} className="h-[84px] rounded-xl" />
                                ))}
                            </div>
                        ) : visible.length === 0 ? (
                            <div className="px-6 py-12 text-center">
                                <p className="text-sm font-medium text-stone-900">Nothing matches</p>
                                <p className="mt-1 text-sm text-stone-500">{query ? "Try a different search." : "No requests with this status."}</p>
                                {(query || filter !== "all") && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setQuery("");
                                            setFilter("all");
                                        }}
                                        className={`${secondaryBtn} !rounded-lg mt-4`}
                                    >
                                        Clear filters
                                    </button>
                                )}
                            </div>
                        ) : (
                            <ul className="p-2 space-y-0.5">
                                {visible.map((r) => (
                                    <ListItem key={r._id} r={r} active={r._id === selectedId} onSelect={select} />
                                ))}
                            </ul>
                        )}
                    </Panel>

                    {/* Detail (desktop) */}
                    {isDesktop && (
                        <Panel className="p-6 min-w-0 lg:sticky lg:top-6">
                            {detail || (
                                <div className="py-20 flex flex-col items-center text-center">
                                    <span className="size-12 grid place-items-center rounded-full bg-stone-100 text-stone-500">
                                        <CircleDot size={20} strokeWidth={1.75} />
                                    </span>
                                    <p className="mt-4 text-sm font-semibold text-stone-900">Select a request</p>
                                    <p className="mt-1 max-w-xs text-sm text-stone-500">See the customer, the order and the next step, all in one place.</p>
                                </div>
                            )}
                        </Panel>
                    )}
                </div>
            )}

            {/* Detail (phones / tablets) */}
            {!isDesktop && selected && (
                <Modal onClose={() => setSelectedId(null)} className="sm:max-w-2xl">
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
                            <div className="flex gap-3">
                                <span className="size-10 shrink-0 grid place-items-center rounded-full bg-red-50 text-red-600">
                                    <Trash2 size={18} />
                                </span>
                                <p className="text-sm text-stone-600">
                                    The request from <span className="font-medium text-stone-900">{fullName(confirmDelete)}</span> for{" "}
                                    <span className="font-medium text-stone-900">{confirmDelete.itemName}</span> will be removed permanently. Emails already sent and
                                    the customer&apos;s dashboard account are not affected.
                                </p>
                            </div>
                        </ModalBody>
                        <ModalFooter>
                            <button type="button" onClick={() => setConfirmDelete(null)} disabled={busyId === confirmDelete._id} className={`${secondaryBtn} !rounded-lg`}>
                                Cancel
                            </button>
                            <button type="button" onClick={doDelete} disabled={busyId === confirmDelete._id} className={`${dangerSolidBtn} !rounded-lg`}>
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

