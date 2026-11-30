"use client";
import React, { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import {
    AlertCircle,
    AtSign,
    Copy,
    Inbox,
    Mail,
    MailOpen,
    Phone,
    RefreshCw,
    Search,
    ReceiptText,
    Trash2,
    X,
    Send,
    Clock,
    CircleDollarSign,
    Link2,
    ExternalLink,
    KeyRound,
    UserCheck,
} from "lucide-react";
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
    dangerBtn,
    iconBtn,
    api,
    friendlyError,
} from "./ui";
import { usePaymentRequests } from "./hooks";
import SendPaymentLinkModal from "./SendPaymentLinkModal";
import SendAccessModal from "./SendAccessModal";
import { REQUEST_STATUSES, formatUsd, requestBillingText } from "@/app/lib/checkout";

/* ---------- Helpers ---------- */

const STATUS_STYLE = {
    new: "bg-blue-50 text-blue-700 border-blue-200",
    link_sent: "bg-amber-50 text-amber-700 border-amber-200",
    paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
    cancelled: "bg-stone-100 text-stone-500 border-stone-200",
};
const STATUS_LABEL = Object.fromEntries(REQUEST_STATUSES.map((s) => [s.id, s.label]));

const StatusBadge = ({ status }) => (
    <span
        className={`inline-flex items-center h-5 px-2 rounded-md border text-[11px] font-medium whitespace-nowrap ${
            STATUS_STYLE[status] || STATUS_STYLE.new
        }`}
    >
        {STATUS_LABEL[status] || "New"}
    </span>
);

const fullName = (r) => `${r.firstName} ${r.lastName}`.trim();
const initials = (r) => `${r.firstName?.[0] || ""}${r.lastName?.[0] || ""}`.toUpperCase() || "?";

const formatFull = (value) =>
    new Date(value).toLocaleString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });

const formatShort = (value) =>
    new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// "Just now", "12m ago", "3h ago", "Yesterday", "Nov 28", "Nov 28, 2025"
const formatRelative = (value) => {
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
const useIsDesktop = () =>
    useSyncExternalStore(
        subscribeLg,
        () => window.matchMedia(LG_QUERY).matches,
        () => false
    );

// Everything that happened to a request, oldest first
const activityOf = (r) => {
    const items = [
        { at: r.createdAt, tone: "stone", title: "Checkout submitted", text: `${r.itemName} · ${formatUsd(r.total)}` },
        r.emailSent
            ? { at: r.createdAt, tone: "stone", title: "Notification emailed to you" }
            : { at: r.createdAt, tone: "amber", title: "Notification email failed", text: "Saved here only" },
        ...(r.linkEmails || []).map((e) => ({
            at: e.sentAt,
            tone: "amber",
            title: "Payment link sent",
            text: [e.to, ...(e.cc || [])].join(", "),
        })),
    ];
    if (r.paidAt) items.push({ at: r.paidAt, tone: "emerald", title: "Marked as paid" });
    for (const e of r.accessEmails || []) {
        items.push({
            at: e.sentAt,
            tone: "emerald",
            title: e.accountCreated ? "Dashboard account created & login sent" : "New login details sent",
            text: e.to,
        });
    }
    return items.sort((a, b) => new Date(a.at) - new Date(b.at));
};

const DOT = { stone: "bg-stone-400", amber: "bg-amber-500", emerald: "bg-emerald-500" };

/* ---------- Pieces ---------- */

const StatTile = ({ icon: Icon, label, value, hint, tone = "stone" }) => {
    const tones = {
        stone: "bg-stone-100 text-stone-600",
        blue: "bg-blue-50 text-blue-600",
        amber: "bg-amber-50 text-amber-600",
        emerald: "bg-emerald-50 text-emerald-600",
    };
    return (
        <Card className="p-3.5 sm:p-4 min-w-0">
            <div className="flex items-center gap-2.5">
                <span className={`size-8 shrink-0 rounded-md grid place-items-center ${tones[tone]}`}>
                    <Icon size={16} />
                </span>
                <p className="text-xs text-stone-500 truncate">{label}</p>
            </div>
            <p className="mt-2.5 text-xl sm:text-2xl font-semibold tracking-tight text-stone-900 tabular-nums truncate">{value}</p>
            {hint && <p className="text-[11px] text-stone-400 mt-0.5 truncate">{hint}</p>}
        </Card>
    );
};

const ListItem = ({ r, active, onSelect }) => (
    <li>
        <button
            type="button"
            onClick={() => onSelect(r._id)}
            aria-current={active ? "true" : undefined}
            className={`w-full text-left flex gap-3 px-3.5 py-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:bg-stone-100 ${
                active ? "bg-stone-100" : "hover:bg-stone-50"
            }`}
        >
            <span className="relative shrink-0">
                <span
                    className={`size-9 rounded-full grid place-items-center text-xs font-semibold ${
                        r.read ? "bg-stone-100 text-stone-500" : "bg-stone-900 text-stone-50"
                    }`}
                >
                    {initials(r)}
                </span>
                {!r.read && (
                    <>
                        <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-blue-600 ring-2 ring-white" />
                        <span className="sr-only">Unread: </span>
                    </>
                )}
            </span>
            <span className="flex-1 min-w-0">
                <span className="flex items-baseline justify-between gap-2">
                    <span className={`truncate text-sm ${r.read ? "text-stone-700" : "font-semibold text-stone-900"}`}>{fullName(r)}</span>
                    <time dateTime={r.createdAt} title={formatFull(r.createdAt)} className="shrink-0 text-[11px] text-stone-400 tabular-nums">
                        {formatRelative(r.createdAt)}
                    </time>
                </span>
                <span className="block truncate text-xs text-stone-500 mt-0.5">{r.email}</span>
                <span className="mt-1.5 flex items-center justify-between gap-2">
                    <span className={`truncate text-xs ${r.read ? "text-stone-600" : "font-medium text-stone-800"}`}>
                        {r.itemName}
                        {r.itemType === "subscription" && <span className="text-stone-400"> · {r.periodLabel}</span>}
                    </span>
                    <span className="shrink-0 flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-stone-900 tabular-nums">{formatUsd(r.total)}</span>
                        <StatusBadge status={r.status} />
                    </span>
                </span>
            </span>
        </button>
    </li>
);

const SectionTitle = ({ children }) => <h3 className="text-[11px] font-medium uppercase tracking-wider text-stone-400">{children}</h3>;

const DetailRow = ({ icon: Icon, label, children, action }) => (
    <div className="flex items-center gap-3 py-2.5">
        <span className="size-8 shrink-0 rounded-md bg-stone-100 text-stone-500 grid place-items-center">
            <Icon size={15} />
        </span>
        <div className="flex-1 min-w-0">
            <p className="text-[11px] text-stone-400">{label}</p>
            <div className="text-sm text-stone-900 truncate">{children}</div>
        </div>
        {action}
    </div>
);

const OrderRow = ({ label, children, strong }) => (
    <div className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
        <span className="text-stone-500">{label}</span>
        <span className={`text-right tabular-nums ${strong ? "font-semibold text-stone-900" : "text-stone-800"}`}>{children}</span>
    </div>
);

const CopyButton = ({ onClick, label }) => (
    <button type="button" onClick={onClick} className={iconBtn} title={`Copy ${label}`} aria-label={`Copy ${label}`}>
        <Copy size={15} />
    </button>
);

function RequestDetail({ r, busy, onStatus, onToggleRead, onDelete, onCopy, onSendLink, onSendAccess }) {
    const ig = r.instagram ? `https://www.instagram.com/${r.instagram}/` : "";
    const tel = r.phone.replace(/[^\d+]/g, "");
    const sends = r.linkEmails || [];
    const lastSend = sends[sends.length - 1];
    const isPaid = r.status === "paid";
    const accessSends = r.accessEmails || [];
    const lastAccess = accessSends[accessSends.length - 1];

    return (
        <div className="flex flex-col min-h-0">
            {/* Header */}
            <div className="flex items-start gap-3">
                <span className="size-11 shrink-0 rounded-full bg-stone-900 text-stone-50 grid place-items-center text-sm font-semibold">
                    {initials(r)}
                </span>
                <div className="flex-1 min-w-0">
                    <h2 className="text-base sm:text-lg font-semibold text-stone-900 truncate">{fullName(r)}</h2>
                    <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                        <Clock size={12} className="shrink-0" />
                        <time dateTime={r.createdAt}>{formatFull(r.createdAt)}</time>
                    </p>
                </div>
                <StatusBadge status={r.status} />
            </div>

            {/* Amount + main action */}
            <div className="mt-4 rounded-lg border border-stone-200 bg-stone-50/60 px-4 py-3.5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-xs text-stone-500">Amount due</p>
                        <p className="text-2xl font-semibold tracking-tight text-stone-900 tabular-nums">{formatUsd(r.total)}</p>
                        <p className="text-sm text-stone-700 mt-0.5 truncate">
                            {r.itemName} <span className="text-stone-400">· {requestBillingText(r)}</span>
                        </p>
                    </div>
                    {isPaid ? (
                        <button type="button" onClick={() => onSendAccess(r)} disabled={busy} className={`${primaryBtn} w-full sm:w-auto`}>
                            <KeyRound size={15} />
                            {accessSends.length ? "Resend login details" : "Send login & confirmation"}
                        </button>
                    ) : (
                        <button type="button" onClick={() => onSendLink(r)} disabled={busy} className={`${primaryBtn} w-full sm:w-auto`}>
                            <Send size={15} />
                            {sends.length ? "Send link again" : "Send payment link"}
                        </button>
                    )}
                </div>
            </div>

            {/* Dashboard access (paid requests) */}
            {isPaid && (
                <div
                    className={`mt-3 flex items-center gap-3 rounded-lg border px-3 py-2.5 ${
                        lastAccess ? "border-emerald-200 bg-emerald-50/50" : "border-dashed border-stone-300 bg-white"
                    }`}
                >
                    <UserCheck size={16} className={`shrink-0 ${lastAccess ? "text-emerald-600" : "text-stone-400"}`} />
                    <p className="flex-1 min-w-0 text-xs text-stone-600">
                        {lastAccess ? (
                            <>
                                Dashboard login sent {formatShort(lastAccess.sentAt)} to <span className="text-stone-900">{lastAccess.to}</span>
                            </>
                        ) : (
                            "Payment received. Send the customer their payment confirmation and dashboard login."
                        )}
                    </p>
                </div>
            )}

            {/* Latest payment link */}
            {lastSend && (
                <div className="mt-3 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2.5">
                    <Link2 size={16} className="shrink-0 text-amber-600" />
                    <div className="flex-1 min-w-0">
                        <p className="text-xs text-stone-500">
                            Link sent {formatShort(lastSend.sentAt)} to {lastSend.to}
                        </p>
                        <a
                            href={r.paymentLink || lastSend.paymentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block truncate font-mono text-[12.5px] text-stone-800 hover:underline"
                        >
                            {r.paymentLink || lastSend.paymentUrl}
                        </a>
                    </div>
                    <CopyButton onClick={() => onCopy(r.paymentLink || lastSend.paymentUrl, "Payment link")} label="payment link" />
                    <a href={r.paymentLink || lastSend.paymentUrl} target="_blank" rel="noopener noreferrer" className={iconBtn} title="Open link" aria-label="Open link">
                        <ExternalLink size={15} />
                    </a>
                </div>
            )}

            {/* Status */}
            <div className="mt-4">
                <label htmlFor={`status-${r._id}`} className="block text-[13px] font-medium text-stone-700 mb-1.5">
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

            {/* Customer */}
            <div className="mt-5">
                <SectionTitle>Customer</SectionTitle>
                <div className="mt-1 divide-y divide-stone-100">
                    <DetailRow icon={Mail} label="Email" action={<CopyButton onClick={() => onCopy(r.email, "Email")} label="email" />}>
                        <a href={`mailto:${r.email}`} className="hover:underline">
                            {r.email}
                        </a>
                    </DetailRow>
                    <DetailRow icon={Phone} label="Phone" action={<CopyButton onClick={() => onCopy(r.phone, "Phone number")} label="phone" />}>
                        <a href={`tel:${tel}`} className="hover:underline">
                            {r.phone}
                        </a>
                    </DetailRow>
                    <DetailRow icon={AtSign} label="Instagram">
                        {r.instagram ? (
                            <a href={ig} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                @{r.instagram}
                            </a>
                        ) : (
                            <span className="text-stone-400">Not provided</span>
                        )}
                    </DetailRow>
                </div>
            </div>

            {/* Order */}
            <div className="mt-4">
                <SectionTitle>Order</SectionTitle>
                <div className="mt-1.5 rounded-lg border border-stone-200 px-3.5 py-1.5">
                    <OrderRow label="Plan">{r.itemName}</OrderRow>
                    <OrderRow label="Type">{r.itemType === "subscription" ? "Subscription" : "On Demand package"}</OrderRow>
                    <OrderRow label="Billing">{requestBillingText(r)}</OrderRow>
                    {r.itemType === "subscription" && (
                        <>
                            {r.discountPercent > 0 && (
                                <OrderRow label="Regular price">
                                    <span className="line-through text-stone-400">{formatUsd(r.basePrice)}/mo</span>
                                </OrderRow>
                            )}
                            {r.discountPercent > 0 && <OrderRow label="Discount">{r.discountPercent}% off</OrderRow>}
                            <OrderRow label="Monthly price">{formatUsd(r.unitPrice)}/mo</OrderRow>
                            {r.months > 1 && (
                                <OrderRow label="Calculation">
                                    {formatUsd(r.unitPrice)} × {r.months} months
                                </OrderRow>
                            )}
                        </>
                    )}
                    <div className="border-t border-stone-100 mt-1">
                        <OrderRow label="Total" strong>
                            {formatUsd(r.total)}
                        </OrderRow>
                    </div>
                </div>
            </div>

            {/* Activity */}
            <div className="mt-5">
                <SectionTitle>Activity</SectionTitle>
                <ol className="mt-2.5 relative">
                    {activityOf(r).map((a, i, all) => (
                        <li key={`${a.title}-${i}`} className="relative flex gap-3 pb-3 last:pb-0">
                            {i < all.length - 1 && <span aria-hidden="true" className="absolute left-[4.5px] top-3 bottom-0 w-px bg-stone-200" />}
                            <span aria-hidden="true" className={`relative mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ring-white ${DOT[a.tone]}`} />
                            <div className="flex-1 min-w-0 flex flex-wrap items-baseline justify-between gap-x-3">
                                <div className="min-w-0">
                                    <p className="text-sm text-stone-800">{a.title}</p>
                                    {a.text && <p className="text-xs text-stone-500 truncate">{a.text}</p>}
                                </div>
                                <time dateTime={a.at} className="text-xs text-stone-400 tabular-nums whitespace-nowrap">
                                    {formatShort(a.at)}
                                </time>
                            </div>
                        </li>
                    ))}
                </ol>
            </div>

            {/* Secondary actions */}
            <div className="mt-5 pt-4 border-t border-stone-200 flex flex-col sm:flex-row gap-2">
                <button type="button" disabled={busy} onClick={() => onToggleRead(r)} className={secondaryBtn}>
                    {r.read ? <Mail size={15} /> : <MailOpen size={15} />}
                    {r.read ? "Mark unread" : "Mark read"}
                </button>
                <button type="button" disabled={busy} onClick={() => onDelete(r)} className={`${dangerBtn} sm:ml-auto`}>
                    <Trash2 size={15} />
                    Delete
                </button>
            </div>
        </div>
    );
}

const ListSkeleton = () => (
    <ul className="divide-y divide-stone-100" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="flex gap-3 px-3.5 py-3">
                <Skeleton className="size-9 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-3 w-full" />
                </div>
            </li>
        ))}
    </ul>
);

/* ---------- Page ---------- */

const FILTERS = [{ id: "all", label: "All" }, { id: "unread", label: "Unread" }, ...REQUEST_STATUSES];
const dangerSolidBtn = primaryBtn.replace("bg-stone-900 text-stone-50 hover:bg-stone-800", "bg-red-600 text-white hover:bg-red-700");

export default function PaymentRequestsInbox() {
    const { data, error, isLoading, isValidating, mutate } = usePaymentRequests();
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
            if (message) setToast({ message });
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

    const onStatus = (r, status) => save(r, { status }, `Marked as “${STATUS_LABEL[status]}”`);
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
        />
    );

    return (
        <div>
            <PageHeader
                title="Payment requests"
                description="Orders from the checkout page. Open one and send the customer their payment link."
                actions={
                    <button type="button" onClick={() => mutate()} disabled={isValidating} className={secondaryBtn}>
                        <RefreshCw size={15} className={isValidating ? "animate-spin" : ""} />
                        Refresh
                    </button>
                }
            />

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
                {isLoading ? (
                    Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[92px] sm:h-[100px] rounded-lg" />)
                ) : (
                    <>
                        <StatTile icon={ReceiptText} label="Total requests" value={data?.total ?? requests.length} />
                        <StatTile icon={Inbox} label="Unread" value={data?.unread ?? counts.unread} tone="blue" />
                        <StatTile icon={Send} label="Awaiting payment link" value={counts.new} tone="amber" />
                        <StatTile icon={CircleDollarSign} label="Paid" value={counts.paid} hint={`${formatUsd(paidRevenue)} collected`} tone="emerald" />
                    </>
                )}
            </div>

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
                <EmptyState
                    icon={ReceiptText}
                    title="No payment requests yet"
                    description="When a customer completes the checkout form, their request shows up here and in your email."
                />
            ) : (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] items-start">
                    {/* List */}
                    <Card className="overflow-hidden min-w-0">
                        <div className="p-3 border-b border-stone-200 space-y-2.5">
                            <div className="relative">
                                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                                <input
                                    type="search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search name, email, plan…"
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
                            <div role="tablist" aria-label="Filter payment requests" className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5 [scrollbar-width:none]">
                                {FILTERS.map((f) => {
                                    const active = filter === f.id;
                                    return (
                                        <button
                                            key={f.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            onClick={() => setFilter(f.id)}
                                            className={`shrink-0 inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                                                active ? "bg-stone-900 border-stone-900 text-stone-50" : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
                                            }`}
                                        >
                                            {f.label}
                                            <span className={`tabular-nums ${active ? "text-stone-300" : "text-stone-400"}`}>{counts[f.id] ?? 0}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {isLoading ? (
                            <ListSkeleton />
                        ) : visible.length === 0 ? (
                            <div className="px-4 py-12 text-center">
                                <p className="text-sm font-medium text-stone-700">No matching requests</p>
                                <p className="text-xs text-stone-500 mt-1">Try another filter or search term.</p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-stone-100 lg:max-h-[calc(100dvh-330px)] lg:min-h-[320px] overflow-y-auto overscroll-contain">
                                {visible.map((r) => (
                                    <ListItem key={r._id} r={r} active={r._id === selectedId} onSelect={select} />
                                ))}
                            </ul>
                        )}
                    </Card>

                    {/* Detail (desktop) */}
                    {isDesktop && (
                        <Card className="p-5 min-w-0 lg:sticky lg:top-6">
                            {detail || (
                                <div className="flex flex-col items-center justify-center text-center py-16">
                                    <div className="size-11 rounded-lg bg-stone-100 text-stone-500 grid place-items-center mb-3">
                                        <MailOpen size={20} />
                                    </div>
                                    <p className="text-sm font-semibold text-stone-900">Select a request</p>
                                    <p className="text-sm text-stone-500 mt-1 max-w-xs">Customer details, the order and the payment link appear here.</p>
                                </div>
                            )}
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
                                <span className="font-medium text-stone-900">{confirmDelete.itemName}</span> will be removed permanently. Emails already
                                sent are not affected.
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
