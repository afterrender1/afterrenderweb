"use client";
import React, { useCallback, useMemo, useState } from "react";
import { AlertCircle, Download, ExternalLink, Minus, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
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
    textareaClass,
    labelClass,
    primaryBtn,
    secondaryBtn,
    api,
    friendlyError,
} from "./ui";
import { useUsers } from "./hooks";
import { formatDate, formatFull, formatRelative, useIsDesktop } from "./shared";
import { Dot, RequestStatus, Section, Rows, CopyValue, Muted, Stat, FilterTabs, ListSkeleton } from "./detail";
import { useRefreshBilling, ExtendDialog, ChangePlanDialog, CancelDialog, ResumeDialog, RenewalInvoiceFlow } from "./subscriptionActions";
import { formatUsd, requestBillingText } from "@/app/lib/checkout";
import { YES_NO_QUESTIONS } from "@/app/lib/onboarding";
import { EDIT_ITEM_LIMITS, validateEditItem } from "@/app/lib/editItems";
import { STATE_META, daysLeftText, formatDay, subscriptionState } from "@/app/lib/subscriptions";

const displayName = (u) => u.name || u.email;
const TONE_DOT = { green: "bg-emerald-500", red: "bg-red-500", gray: "bg-stone-400" };
const smallBtn = "inline-flex items-center gap-1 h-7 px-2.5 rounded border border-stone-200 bg-white text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer disabled:opacity-50";

const SubState = ({ state }) => <Dot className={TONE_DOT[STATE_META[state.key].tone]}>{STATE_META[state.key].label}</Dot>;

const Onboarded = ({ user }) => (user.onboarding ? <Dot className="bg-emerald-500">Onboarded</Dot> : <Dot className="bg-amber-500">Onboarding pending</Dot>);

const ExternalLinkValue = ({ href }) =>
    href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="hover:underline break-all">
            {href}
        </a>
    ) : (
        <Muted>Not provided</Muted>
    );

// The plan to show in the list: the first one that isn't cancelled
const mainSubscription = (u, now) => u.subscriptions.map((s) => ({ s, state: subscriptionState(s, now) })).find(({ state }) => state.key !== "cancelled");

const ListItem = ({ u, active, onSelect, now }) => {
    const main = mainSubscription(u, now);
    return (
        <li>
            <button
                type="button"
                onClick={() => onSelect(u.id)}
                aria-current={active ? "true" : undefined}
                className={`w-full text-left pl-3 pr-4 py-3 border-l-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:bg-stone-100 ${
                    active ? "bg-stone-100 border-stone-900" : "border-transparent hover:bg-stone-50"
                }`}
            >
                <span className="flex items-center gap-2">
                    <span className="flex-1 min-w-0 truncate text-sm font-medium text-stone-900">{displayName(u)}</span>
                    {u.blocked && <span className="shrink-0 text-[11px] font-medium text-red-600">Paused</span>}
                    <time dateTime={u.createdAt} title={`Joined ${formatFull(u.createdAt)}`} className="shrink-0 text-xs text-stone-400 tabular-nums">
                        {formatRelative(u.createdAt)}
                    </time>
                </span>
                {u.name && <span className="block truncate text-xs text-stone-500 mt-0.5">{u.email}</span>}
                <span className="mt-1.5 flex items-center justify-between gap-3">
                    <span className="truncate text-xs text-stone-600">
                        {main ? (
                            <>
                                {main.s.planName} · {daysLeftText(main.state)}
                            </>
                        ) : u.packages.length ? (
                            u.packages[0].itemName
                        ) : (
                            <Muted>No active plan</Muted>
                        )}
                    </span>
                    {main ? <SubState state={main.state} /> : <Onboarded user={u} />}
                </span>
            </button>
        </li>
    );
};

/* ---------- Detail sections ---------- */

function SubscriptionCard({ sub, now, onAction }) {
    const state = subscriptionState(sub, now);
    const [showHistory, setShowHistory] = useState(false);
    const cancelled = state.key === "cancelled";
    return (
        <li className="rounded-md border border-stone-200 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-900">{sub.planName}</p>
                    <p className="text-xs text-stone-500">
                        {sub.periodLabel} · {formatUsd(sub.unitPrice)}/mo
                    </p>
                </div>
                <SubState state={state} />
            </div>
            <dl className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                <div>
                    <dt className="text-stone-500">Started</dt>
                    <dd className="text-stone-900">{formatDay(sub.startedAt)}</dd>
                </div>
                <div>
                    <dt className="text-stone-500">{cancelled || state.key === "renewal_due" || state.key === "expired" ? "Ended" : sub.cancelAtPeriodEnd ? "Ends" : "Renews"}</dt>
                    <dd className="text-stone-900">{formatDay(cancelled ? state.endedAt : sub.currentPeriodEnd)}</dd>
                </div>
                <div>
                    <dt className="text-stone-500">Time left</dt>
                    <dd className="text-stone-900">{daysLeftText(state) || "—"}</dd>
                </div>
            </dl>
            {sub.openRenewal && (
                <p className="mt-2 text-xs text-amber-700">
                    Renewal {sub.openRenewal.invoiceNumber} is open ({sub.openRenewal.status === "link_sent" ? "link sent, waiting for payment" : "invoice not sent yet"}).
                </p>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">
                {!cancelled && (
                    <button type="button" onClick={() => onAction("renewal", sub)} className={smallBtn}>
                        {sub.openRenewal ? "Open renewal invoice" : "Send renewal invoice"}
                    </button>
                )}
                {!sub.cancelledAt && (
                    <button type="button" onClick={() => onAction("extend", sub)} className={smallBtn}>
                        Extend
                    </button>
                )}
                {!cancelled && (
                    <button type="button" onClick={() => onAction("change", sub)} className={smallBtn}>
                        Change plan
                    </button>
                )}
                {sub.cancelledAt || sub.cancelAtPeriodEnd ? (
                    <button type="button" onClick={() => onAction("resume", sub)} className={smallBtn}>
                        Remove cancellation
                    </button>
                ) : (
                    <button type="button" onClick={() => onAction("cancel", sub)} className={`${smallBtn} text-red-600`}>
                        Cancel
                    </button>
                )}
                {sub.events?.length > 0 && (
                    <button type="button" onClick={() => setShowHistory((v) => !v)} className="ml-auto text-xs text-stone-500 hover:text-stone-900 cursor-pointer" aria-expanded={showHistory}>
                        {showHistory ? "Hide history" : `History (${sub.events.length})`}
                    </button>
                )}
            </div>
            {showHistory && (
                <ol className="mt-2.5 pt-2.5 border-t border-stone-100 space-y-1 text-xs">
                    {[...sub.events].reverse().map((e, i) => (
                        <li key={i} className="grid grid-cols-[110px_minmax(0,1fr)] gap-2">
                            <time className="text-stone-400 tabular-nums">{formatDate(e.at)}</time>
                            <span className="text-stone-700">{e.text}</span>
                        </li>
                    ))}
                </ol>
            )}
        </li>
    );
}

function PackageRow({ pkg, onToast }) {
    const refresh = useRefreshBilling();
    const [busy, setBusy] = useState(false);
    const set = async (value) => {
        if (value < 0 || value > pkg.videos) return;
        setBusy(true);
        try {
            await api(`/api/admin/payment-requests/${pkg._id}`, { method: "PATCH", body: JSON.stringify({ videosDelivered: value }) });
            await refresh();
            onToast({ message: `${pkg.itemName}: ${value} of ${pkg.videos} delivered` });
        } catch (err) {
            onToast({ type: "error", message: friendlyError(err) });
        } finally {
            setBusy(false);
        }
    };
    return (
        <li className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-stone-200 px-3 py-2.5">
            <div className="min-w-0">
                <p className="text-sm font-medium text-stone-900">{pkg.itemName}</p>
                <p className="text-xs text-stone-500">
                    {pkg.invoiceNumber} · bought {formatDay(pkg.paidAt)}
                </p>
            </div>
            <div className="flex items-center gap-2">
                <span className="text-xs text-stone-500">Delivered</span>
                <div className="flex items-center rounded border border-stone-200">
                    <button type="button" onClick={() => set(pkg.videosDelivered - 1)} disabled={busy || pkg.videosDelivered <= 0} className="grid place-items-center size-7 text-stone-600 hover:bg-stone-50 disabled:opacity-40 cursor-pointer" aria-label="One less">
                        <Minus size={13} />
                    </button>
                    <span className="w-14 text-center text-sm font-medium text-stone-900 tabular-nums">
                        {pkg.videosDelivered}/{pkg.videos}
                    </span>
                    <button type="button" onClick={() => set(pkg.videosDelivered + 1)} disabled={busy || pkg.videosDelivered >= pkg.videos} className="grid place-items-center size-7 text-stone-600 hover:bg-stone-50 disabled:opacity-40 cursor-pointer" aria-label="One more">
                        <Plus size={13} />
                    </button>
                </div>
            </div>
        </li>
    );
}

function AddEditItemDialog({ user, onClose, onToast }) {
    const refresh = useRefreshBilling();
    const [values, setValues] = useState({ title: "", link: "", note: "" });
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const set = (k) => (e) => {
        setValues((v) => ({ ...v, [k]: e.target.value }));
        if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
    };
    const submit = async () => {
        const { errors: errs } = validateEditItem(values);
        setErrors(errs);
        if (Object.keys(errs).length) return;
        setBusy(true);
        try {
            await api(`/api/admin/users/${user.id}/edits`, { method: "POST", body: JSON.stringify(values) });
            await refresh();
            onToast({ message: `Shared with ${displayName(user)}` });
            onClose();
        } catch (err) {
            onToast({ type: "error", message: friendlyError(err) });
            setBusy(false);
        }
    };
    return (
        <Modal onClose={() => !busy && onClose()} className="sm:max-w-md">
            <div className={modalPanel}>
                <ModalHeader title="Add to Your edits" onClose={onClose} disabled={busy} />
                <ModalBody className="space-y-4">
                    <p className="text-sm text-stone-600">Shows on {displayName(user)}&apos;s “Your edits” page with today&apos;s date.</p>
                    <div>
                        <label htmlFor="ei-title" className={labelClass}>
                            Title
                        </label>
                        <input id="ei-title" value={values.title} onChange={set("title")} maxLength={EDIT_ITEM_LIMITS.title} placeholder="e.g. Reel #3 – final cut" className={inputClass} />
                        {errors.title && <p className="mt-1.5 text-xs text-red-600">{errors.title}</p>}
                    </div>
                    <div>
                        <label htmlFor="ei-link" className={labelClass}>
                            Link
                        </label>
                        <input id="ei-link" type="url" value={values.link} onChange={set("link")} maxLength={EDIT_ITEM_LIMITS.link} placeholder="https://drive.google.com/…" className={inputClass} />
                        {errors.link && <p className="mt-1.5 text-xs text-red-600">{errors.link}</p>}
                    </div>
                    <div>
                        <label htmlFor="ei-note" className={labelClass}>
                            Note
                        </label>
                        <textarea id="ei-note" value={values.note} onChange={set("note")} maxLength={EDIT_ITEM_LIMITS.note} rows={4} placeholder="Optional" className={textareaClass} />
                        {errors.note && <p className="mt-1.5 text-xs text-red-600">{errors.note}</p>}
                    </div>
                </ModalBody>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
                        Cancel
                    </button>
                    <button type="button" onClick={submit} disabled={busy} className={primaryBtn}>
                        Add item
                    </button>
                </ModalFooter>
            </div>
        </Modal>
    );
}

function BlockDialog({ user, onClose, onToast }) {
    const refresh = useRefreshBilling();
    const [busy, setBusy] = useState(false);
    const action = user.blocked ? "unblock" : "block";
    const submit = async () => {
        setBusy(true);
        try {
            await api(`/api/admin/users/${user.id}`, { method: "POST", body: JSON.stringify({ action }) });
            await refresh();
            onToast({ message: action === "block" ? `${displayName(user)}'s login is paused` : `${displayName(user)} can log in again` });
            onClose();
        } catch (err) {
            onToast({ type: "error", message: friendlyError(err) });
            setBusy(false);
        }
    };
    const btn = action === "block" ? primaryBtn.replace("bg-stone-900 text-stone-50 hover:bg-stone-800", "bg-red-600 text-white hover:bg-red-700") : primaryBtn;
    return (
        <Modal onClose={() => !busy && onClose()} className="sm:max-w-md">
            <div className={modalPanel}>
                <ModalHeader title={action === "block" ? "Pause login?" : "Restore login?"} onClose={onClose} disabled={busy} />
                <ModalBody>
                    <p className="text-sm text-stone-600">
                        {action === "block"
                            ? `${displayName(user)} is signed out everywhere and can't log in until you restore access. Their data stays as it is.`
                            : `${displayName(user)} can log in again with their current password.`}
                    </p>
                </ModalBody>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
                        Cancel
                    </button>
                    <button type="button" onClick={submit} disabled={busy} className={btn}>
                        {action === "block" ? "Pause login" : "Restore login"}
                    </button>
                </ModalFooter>
            </div>
        </Modal>
    );
}

function UserDetail({ u, now, onCopy, onToast, onDialog }) {
    const refresh = useRefreshBilling();
    const tel = u.phone.replace(/[^\d+]/g, "");
    const ob = u.onboarding;
    const activeSubs = u.subscriptions.filter((s) => subscriptionState(s, now).key !== "cancelled").length;

    const removeItem = async (item) => {
        try {
            await api(`/api/admin/edits/${item._id}`, { method: "DELETE" });
            await refresh();
            onToast({ message: "Item removed" });
        } catch (err) {
            onToast({ type: "error", message: friendlyError(err) });
        }
    };

    return (
        <div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-stone-900 truncate">{displayName(u)}</h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                        Joined {formatDate(u.createdAt)} · {u.lastSeen ? `last active ${formatRelative(u.lastSeen)}` : "hasn't logged in yet"}
                        {u.activeSessions > 0 && ` · ${u.activeSessions} device${u.activeSessions === 1 ? "" : "s"}`}
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {u.blocked ? <Dot className="bg-red-500">Login paused</Dot> : <Dot className="bg-emerald-500">Login active</Dot>}
                    <button type="button" onClick={() => onDialog({ type: "block", user: u })} className={smallBtn}>
                        {u.blocked ? "Restore login" : "Pause login"}
                    </button>
                </div>
            </div>

            <div className="mt-4 grid grid-cols-3 rounded-md border border-stone-200 divide-x divide-stone-200 bg-stone-50">
                <Stat label="Lifetime paid" value={formatUsd(u.lifetimeTotal)} />
                <Stat label="Active plans" value={activeSubs} />
                <Stat label="Invoices" value={u.invoices.length} />
            </div>

            <Section title={`Subscriptions (${u.subscriptions.length})`}>
                {u.subscriptions.length ? (
                    <ul className="space-y-2">
                        {u.subscriptions.map((s) => (
                            <SubscriptionCard key={s._id} sub={s} now={now} onAction={(type, sub) => onDialog({ type, sub })} />
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-stone-500">None. A subscription starts when its payment request is marked Paid.</p>
                )}
            </Section>

            {u.packages.length > 0 && (
                <Section title="On Demand packages">
                    <ul className="space-y-2">
                        {u.packages.map((p) => (
                            <PackageRow key={p._id} pkg={p} onToast={onToast} />
                        ))}
                    </ul>
                </Section>
            )}

            <Section title={`Your edits (${u.editItems.length})`}>
                {u.editItems.length > 0 && (
                    <ul className="mb-2 divide-y divide-stone-100 rounded-md border border-stone-200">
                        {u.editItems.map((item) => (
                            <li key={item._id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium text-stone-900 break-words">{item.title}</p>
                                    {item.note && <p className="text-xs text-stone-600 whitespace-pre-line break-words mt-0.5">{item.note}</p>}
                                    <p className="text-xs text-stone-400 mt-0.5">{formatDate(item.createdAt)}</p>
                                </div>
                                {item.link && (
                                    <a href={item.link} target="_blank" rel="noopener noreferrer" className="p-1 rounded text-stone-400 hover:text-stone-900 hover:bg-stone-100" title="Open link" aria-label="Open link">
                                        <ExternalLink size={14} />
                                    </a>
                                )}
                                <button type="button" onClick={() => removeItem(item)} className="p-1 rounded text-stone-400 hover:text-red-600 hover:bg-red-50 cursor-pointer" title="Remove" aria-label="Remove item">
                                    <Trash2 size={14} />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                <button type="button" onClick={() => onDialog({ type: "addItem", user: u })} className={smallBtn}>
                    <Plus size={13} />
                    Add item
                </button>
                {!ob && <p className="mt-2 text-xs text-stone-500">The customer sees these after completing onboarding.</p>}
            </Section>

            <Section title="Onboarding form">
                {ob ? (
                    <Rows
                        rows={[
                            ...YES_NO_QUESTIONS.map((q) => [q.label.replace(/^Do you want /, "").replace(/\?$/, "").replace(/^./, (c) => c.toUpperCase()), ob[q.id] ? "Yes" : "No"]),
                            ["Google Drive", <ExternalLinkValue key="d" href={ob.driveLink} />],
                            ["Inspiration video", <ExternalLinkValue key="i" href={ob.inspirationLink} />],
                            ["Color theme", ob.colorTheme || <Muted key="c">Not provided</Muted>],
                            ["Submitted", formatFull(ob.createdAt)],
                        ]}
                    />
                ) : (
                    <p className="text-sm text-stone-500">Not submitted yet. Their “Your edits” page stays locked until they fill it in.</p>
                )}
            </Section>

            <Section title="Contact">
                <Rows
                    rows={[
                        ["Email", <CopyValue key="e" value={u.email} label="Email" href={`mailto:${u.email}`} onCopy={onCopy} />],
                        ["Phone", u.phone ? <CopyValue key="p" value={u.phone} label="Phone" href={`tel:${tel}`} onCopy={onCopy} /> : <Muted key="p">Not provided</Muted>],
                        [
                            "Instagram",
                            u.instagram ? (
                                <a key="i" href={`https://www.instagram.com/${u.instagram}/`} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                    @{u.instagram}
                                </a>
                            ) : (
                                <Muted key="i">Not provided</Muted>
                            ),
                        ],
                    ]}
                />
            </Section>

            <Section title={`Invoices (${u.invoices.length})`}>
                {u.invoices.length ? (
                    <ul className="divide-y divide-stone-100 rounded-md border border-stone-200">
                        {u.invoices.map((r) => (
                            <li key={r._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2.5 text-sm">
                                <div className="min-w-0">
                                    <p className="text-stone-900 truncate">
                                        <span className="font-mono text-xs text-stone-500 mr-2">{r.invoiceNumber || "—"}</span>
                                        {r.itemName}
                                        {r.kind === "renewal" && <span className="ml-1.5 text-xs text-stone-500">(renewal)</span>}
                                    </p>
                                    <p className="text-xs text-stone-500">
                                        {requestBillingText(r)} · {formatDate(r.createdAt)}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                    <span className="font-medium text-stone-900 tabular-nums">{formatUsd(r.total)}</span>
                                    <RequestStatus status={r.status} />
                                    <a href={`/api/admin/payment-requests/${r._id}/invoice`} download className="p-1 rounded text-stone-400 hover:text-stone-900 hover:bg-stone-100" title="Download PDF" aria-label="Download PDF">
                                        <Download size={14} />
                                    </a>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-stone-500">No invoices linked to this account.</p>
                )}
            </Section>
        </div>
    );
}

/* ---------- Page ---------- */

const FILTERS = [
    { id: "all", label: "All" },
    { id: "active", label: "Active plan" },
    { id: "attention", label: "Renewal due / expired" },
    { id: "pending", label: "Onboarding pending" },
    { id: "paused", label: "Paused" },
];

export default function UsersPage() {
    const { data, error, isLoading, isValidating, mutate } = useUsers();
    const users = useMemo(() => data?.users ?? [], [data]);
    const isDesktop = useIsDesktop();
    // One clock for the whole render, refreshed whenever the data refreshes
    const now = useMemo(() => (data ? new Date() : new Date(0)), [data]);

    const [filter, setFilter] = useState("all");
    const [query, setQuery] = useState("");
    const [selectedId, setSelectedId] = useState(null);
    const [dialog, setDialog] = useState(null);
    const [toast, setToast] = useState(null);
    const closeToast = useCallback(() => setToast(null), []);
    const closeDialog = useCallback(() => setDialog(null), []);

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
            return [u.name, u.email, u.phone, u.instagram, ...u.subscriptions.map((s) => s.planName)].some((v) => String(v || "").toLowerCase().includes(q));
        });
    }, [users, filter, query, flags]);

    const selected = users.find((u) => u.id === selectedId) || null;
    const lifetimeAll = users.reduce((sum, u) => sum + u.lifetimeTotal, 0);

    const onCopy = async (text, label) => {
        try {
            await navigator.clipboard.writeText(text);
            setToast({ message: `${label} copied` });
        } catch {
            setToast({ type: "error", message: "Couldn't copy to clipboard" });
        }
    };

    const detail = selected && <UserDetail u={selected} now={now} onCopy={onCopy} onToast={setToast} onDialog={setDialog} />;
    const dialogProps = { onClose: closeDialog, onToast: setToast };

    return (
        <div>
            <PageHeader
                title="Users"
                description="Customers with a dashboard login: plans, renewals, onboarding, shared edits and invoices. Dates in US Eastern time."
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
                    <Stat label="Total users" value={counts.all} />
                    <Stat label="With an active plan" value={counts.active} className="border-l" />
                    <Stat label="Renewal due / expired" value={counts.attention} className="border-t sm:border-t-0 sm:border-l" />
                    <Stat label="Lifetime paid (all users)" value={formatUsd(lifetimeAll)} className="border-t border-l sm:border-t-0" />
                </Card>
            )}

            {error && !data ? (
                <EmptyState
                    icon={AlertCircle}
                    title="Couldn't load users"
                    description={friendlyError(error)}
                    action={
                        <button type="button" onClick={() => mutate()} className={secondaryBtn}>
                            <RefreshCw size={15} />
                            Try again
                        </button>
                    }
                />
            ) : !isLoading && users.length === 0 ? (
                <EmptyState title="No users yet" description="Customers appear here after you send them their dashboard login from Payment requests." />
            ) : (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] items-start">
                    <Card className="overflow-hidden min-w-0">
                        <div className="p-3 pb-0">
                            <div className="relative">
                                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                                <input
                                    type="search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search name, email, plan"
                                    aria-label="Search users"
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
                        <FilterTabs filters={FILTERS} active={filter} counts={counts} onChange={setFilter} label="Filter users" />
                        {isLoading ? (
                            <ListSkeleton />
                        ) : visible.length === 0 ? (
                            <p className="px-4 py-10 text-center text-sm text-stone-500">Nothing matches this filter.</p>
                        ) : (
                            <ul className="divide-y divide-stone-100">
                                {visible.map((u) => (
                                    <ListItem key={u.id} u={u} now={now} active={u.id === selectedId} onSelect={setSelectedId} />
                                ))}
                            </ul>
                        )}
                    </Card>

                    {isDesktop && (
                        <Card className="p-5 min-w-0">
                            {detail || <p className="py-16 text-center text-sm text-stone-500">Select a user to see their plans, renewals, onboarding and invoices.</p>}
                        </Card>
                    )}
                </div>
            )}

            {!isDesktop && selected && (
                <Modal onClose={() => setSelectedId(null)} className="sm:max-w-lg">
                    <div className={modalPanel}>
                        <ModalHeader title="User" onClose={() => setSelectedId(null)} />
                        <ModalBody>{detail}</ModalBody>
                    </div>
                </Modal>
            )}

            {dialog?.type === "renewal" && <RenewalInvoiceFlow sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "extend" && <ExtendDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "change" && <ChangePlanDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "cancel" && <CancelDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "resume" && <ResumeDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "addItem" && <AddEditItemDialog user={dialog.user} {...dialogProps} />}
            {dialog?.type === "block" && <BlockDialog user={dialog.user} {...dialogProps} />}

            <Snackbar toast={toast} onClose={closeToast} />
        </div>
    );
}
