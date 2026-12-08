"use client";
import React, { useCallback, useMemo, useState } from "react";
import {
    AlertCircle,
    AlertTriangle,
    ArrowRightLeft,
    CircleUserRound,
    DollarSign,
    Download,
    ExternalLink,
    LockKeyhole,
    Minus,
    Plus,
    Trash2,
    UnlockKeyhole,
    Users as UsersIcon,
    BadgeCheck,
} from "lucide-react";
import {
    Panel,
    Chip,
    Avatar,
    PageTitle,
    RefreshButton,
    StatCard,
    StatGrid,
    StatGridSkeleton,
    SearchField,
    FilterPills,
    NoMatches,
    SelectPrompt,
    Block,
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
import { STATUS_LABEL, Rows, CopyValue, Muted } from "./detail";
import { useRefreshBilling, ExtendDialog, ChangePlanDialog, CancelDialog, ResumeDialog, RenewalInvoiceFlow } from "./subscriptionActions";
import { formatUsd, requestBillingText } from "@/app/lib/checkout";
import { YES_NO_QUESTIONS } from "@/app/lib/onboarding";
import { EDIT_ITEM_LIMITS, validateEditItem } from "@/app/lib/editItems";
import { STATE_META, daysLeftText, formatDay, pendingChangeStartsAt, subscriptionState } from "@/app/lib/subscriptions";

const displayName = (u) => u.name || u.email;
const num = (n) => Number(n || 0).toLocaleString("en-US");
const TONE_DOT = { green: "bg-emerald-500", red: "bg-red-500", gray: "bg-stone-400" };
const REQUEST_DOT = { new: "bg-blue-500", link_sent: "bg-amber-500", paid: "bg-emerald-500", cancelled: "bg-stone-400" };
const smallBtn =
    "inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50 hover:border-stone-300 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20";

const SubState = ({ state }) => <Chip dot={TONE_DOT[STATE_META[state.key].tone]}>{STATE_META[state.key].label}</Chip>;

const Onboarded = ({ user }) => (user.onboarding ? <Chip dot="bg-emerald-500">Onboarded</Chip> : <Chip dot="bg-amber-500">Onboarding pending</Chip>);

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
                className={`w-full text-left flex gap-3 px-3 py-3 rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 ${
                    active ? "bg-stone-100" : "hover:bg-stone-50"
                }`}
            >
                <span className="relative">
                    <Avatar text={displayName(u)} src={u.image} />
                    {u.activeSessions > 0 && <span aria-hidden="true" title="Signed in" className="absolute bottom-0 right-0 size-3 rounded-full bg-emerald-500 ring-2 ring-white" />}
                </span>
                <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2">
                        <span className="flex-1 min-w-0 truncate text-sm font-semibold text-stone-900">{displayName(u)}</span>
                        <time dateTime={u.createdAt} title={`Joined ${formatFull(u.createdAt)}`} className="shrink-0 text-xs text-stone-400 tabular-nums">
                            {formatRelative(u.createdAt)}
                        </time>
                    </span>
                    {u.name && <span className="block truncate text-xs text-stone-500 mt-0.5">{u.email}</span>}
                    <span className="mt-1 block truncate text-xs text-stone-600">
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
                    <span className="mt-2 flex flex-wrap gap-1.5">
                        {u.blocked && <Chip dot="bg-red-500">Paused</Chip>}
                        {main ? <SubState state={main.state} /> : <Onboarded user={u} />}
                    </span>
                </span>
            </button>
        </li>
    );
};

/* ---------- Detail sections ---------- */

// Plan the next paid renewal switches to; the current plan, price and end date stay until then
const UpcomingPlan = ({ sub, state }) => {
    const startsAt = pendingChangeStartsAt(sub, state);
    return (
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
            <ArrowRightLeft size={14} className="mt-px shrink-0" aria-hidden="true" />
            <span>
                <span className="font-semibold">
                    Upcoming: {sub.pendingChange.planName} · {sub.pendingChange.periodLabel}
                </span>{" "}
                {startsAt ? `from ${formatDay(startsAt)}` : "from the next paid renewal"}. Takes effect when the renewal invoice for it is paid; the current plan and end date stay until then.
            </span>
        </p>
    );
};

function SubscriptionCard({ sub, now, onAction }) {
    const state = subscriptionState(sub, now);
    const [showHistory, setShowHistory] = useState(false);
    const cancelled = state.key === "cancelled";
    return (
        <li className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-stone-900">{sub.planName}</p>
                    <p className="text-xs text-stone-500 mt-0.5">
                        {sub.periodLabel} · {formatUsd(sub.unitPrice)}/mo
                    </p>
                </div>
                <SubState state={state} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-stone-50 px-3 py-2.5 text-xs">
                <div className="min-w-0">
                    <dt className="text-stone-500">Started</dt>
                    <dd className="mt-0.5 font-medium text-stone-900">{formatDay(sub.startedAt)}</dd>
                </div>
                <div className="min-w-0">
                    <dt className="text-stone-500">{cancelled || state.key === "renewal_due" || state.key === "expired" ? "Ended" : sub.cancelAtPeriodEnd ? "Ends" : "Renews"}</dt>
                    <dd className="mt-0.5 font-medium text-stone-900">{formatDay(cancelled ? state.endedAt : sub.currentPeriodEnd)}</dd>
                </div>
                <div className="min-w-0">
                    <dt className="text-stone-500">Time left</dt>
                    <dd className="mt-0.5 font-medium text-stone-900">{daysLeftText(state) || "—"}</dd>
                </div>
            </dl>
            {sub.pendingChange && !cancelled && <UpcomingPlan sub={sub} state={state} />}
            {sub.openRenewal && (
                <p className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <AlertTriangle size={14} className="mt-px shrink-0" aria-hidden="true" />
                    Renewal {sub.openRenewal.invoiceNumber} is open ({sub.openRenewal.status === "link_sent" ? "link sent, waiting for payment" : "invoice not sent yet"}).
                </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {!cancelled && (
                    <button type="button" onClick={() => onAction("renewal", sub)} className={`${smallBtn} !bg-stone-900 !text-white !border-stone-900 hover:!bg-stone-800`}>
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
                    <button type="button" onClick={() => onAction("cancel", sub)} className={`${smallBtn} !text-red-600 hover:!bg-red-50 hover:!border-red-200`}>
                        Cancel
                    </button>
                )}
                {sub.events?.length > 0 && (
                    <button
                        type="button"
                        onClick={() => setShowHistory((v) => !v)}
                        className="ml-auto text-xs font-medium text-stone-500 hover:text-stone-900 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20"
                        aria-expanded={showHistory}
                    >
                        {showHistory ? "Hide history" : `History (${sub.events.length})`}
                    </button>
                )}
            </div>
            {showHistory && (
                <ol className="mt-3 pt-3 border-t border-stone-100 space-y-1.5 text-xs">
                    {[...sub.events].reverse().map((e, i) => (
                        <li key={i} className="grid grid-cols-[100px_minmax(0,1fr)] gap-2">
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
            onToast({
                type: "success",
                title: value === pkg.videos ? "Package complete" : "Delivery updated",
                message: `${pkg.itemName}: ${value} of ${pkg.videos} videos delivered.`,
            });
        } catch (err) {
            onToast({ type: "error", title: "Delivery count not saved", message: friendlyError(err) });
        } finally {
            setBusy(false);
        }
    };
    const pct = pkg.videos ? Math.round((pkg.videosDelivered / pkg.videos) * 100) : 0;
    return (
        <li className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-900">{pkg.itemName}</p>
                    <p className="text-xs text-stone-500 mt-0.5">
                        {pkg.invoiceNumber} · bought {formatDay(pkg.paidAt)}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-stone-500">Delivered</span>
                    <div className="flex items-center rounded-lg border border-stone-200 overflow-hidden">
                        <button
                            type="button"
                            onClick={() => set(pkg.videosDelivered - 1)}
                            disabled={busy || pkg.videosDelivered <= 0}
                            className="grid place-items-center size-8 text-stone-600 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
                            aria-label="One less"
                        >
                            <Minus size={14} />
                        </button>
                        <span className="w-14 text-center text-sm font-semibold text-stone-900 tabular-nums">
                            {pkg.videosDelivered}/{pkg.videos}
                        </span>
                        <button
                            type="button"
                            onClick={() => set(pkg.videosDelivered + 1)}
                            disabled={busy || pkg.videosDelivered >= pkg.videos}
                            className="grid place-items-center size-8 text-stone-600 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
                            aria-label="One more"
                        >
                            <Plus size={14} />
                        </button>
                    </div>
                </div>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-stone-100" aria-hidden="true">
                <span className="block h-full rounded-full bg-stone-900 transition-[width]" style={{ width: `${pct}%` }} />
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
            onToast({ type: "success", title: "Edit shared", message: `“${values.title}” now shows on ${displayName(user)}'s Your edits page.` });
            onClose();
        } catch (err) {
            onToast({ type: "error", title: "Couldn't share the edit", message: friendlyError(err) });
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
                        <input id="ei-title" value={values.title} onChange={set("title")} maxLength={EDIT_ITEM_LIMITS.title} placeholder="e.g. Reel #3 – final cut" className={`${inputClass} sm:!h-10 !rounded-lg`} />
                        {errors.title && <p className="mt-1.5 text-xs text-red-600">{errors.title}</p>}
                    </div>
                    <div>
                        <label htmlFor="ei-link" className={labelClass}>
                            Link
                        </label>
                        <input id="ei-link" type="url" value={values.link} onChange={set("link")} maxLength={EDIT_ITEM_LIMITS.link} placeholder="https://drive.google.com/…" className={`${inputClass} sm:!h-10 !rounded-lg`} />
                        {errors.link && <p className="mt-1.5 text-xs text-red-600">{errors.link}</p>}
                    </div>
                    <div>
                        <label htmlFor="ei-note" className={labelClass}>
                            Note
                        </label>
                        <textarea id="ei-note" value={values.note} onChange={set("note")} maxLength={EDIT_ITEM_LIMITS.note} rows={4} placeholder="Optional" className={`${textareaClass} !rounded-lg`} />
                        {errors.note && <p className="mt-1.5 text-xs text-red-600">{errors.note}</p>}
                    </div>
                </ModalBody>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={busy} className={`${secondaryBtn} !rounded-lg`}>
                        Cancel
                    </button>
                    <button type="button" onClick={submit} disabled={busy} className={`${primaryBtn} !rounded-lg`}>
                        {busy ? "Adding…" : "Add item"}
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
            onToast(
                action === "block"
                    ? { type: "success", title: "Login paused", message: `${displayName(user)} was signed out everywhere and can't log in.` }
                    : { type: "success", title: "Login restored", message: `${displayName(user)} can log in again.` }
            );
            onClose();
        } catch (err) {
            onToast({ type: "error", title: action === "block" ? "Couldn't pause login" : "Couldn't restore login", message: friendlyError(err) });
            setBusy(false);
        }
    };
    const btn = action === "block" ? primaryBtn.replace("bg-stone-900 text-stone-50 hover:bg-stone-800", "bg-red-600 text-white hover:bg-red-700") : primaryBtn;
    return (
        <Modal onClose={() => !busy && onClose()} className="sm:max-w-md">
            <div className={modalPanel}>
                <ModalHeader title={action === "block" ? "Pause login?" : "Restore login?"} onClose={onClose} disabled={busy} />
                <ModalBody>
                    <div className="flex gap-3">
                        <span className={`size-10 shrink-0 grid place-items-center rounded-full ${action === "block" ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"}`}>
                            {action === "block" ? <LockKeyhole size={18} /> : <UnlockKeyhole size={18} />}
                        </span>
                        <p className="text-sm text-stone-600">
                            {action === "block"
                                ? `${displayName(user)} is signed out everywhere and can't log in until you restore access. Their data stays as it is.`
                                : `${displayName(user)} can log in again with their current password.`}
                        </p>
                    </div>
                </ModalBody>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={busy} className={`${secondaryBtn} !rounded-lg`}>
                        Cancel
                    </button>
                    <button type="button" onClick={submit} disabled={busy} className={`${btn} !rounded-lg`}>
                        {action === "block" ? (busy ? "Pausing…" : "Pause login") : busy ? "Restoring…" : "Restore login"}
                    </button>
                </ModalFooter>
            </div>
        </Modal>
    );
}

const MiniStat = ({ label, value }) => (
    <div className="min-w-0 px-4 py-3">
        <p className="text-xs text-stone-500 truncate">{label}</p>
        <p className="mt-1 text-xl font-semibold tracking-tight text-stone-900 tabular-nums truncate">{value}</p>
    </div>
);

function UserDetail({ u, now, onCopy, onToast, onDialog }) {
    const refresh = useRefreshBilling();
    const tel = u.phone.replace(/[^\d+]/g, "");
    const ob = u.onboarding;
    const activeSubs = u.subscriptions.filter((s) => subscriptionState(s, now).key !== "cancelled").length;

    const removeItem = async (item) => {
        try {
            await api(`/api/admin/edits/${item._id}`, { method: "DELETE" });
            await refresh();
            onToast({ type: "success", title: "Item removed", message: `“${item.title}” is no longer on ${displayName(u)}'s Your edits page.` });
        } catch (err) {
            onToast({ type: "error", title: "Couldn't remove the item", message: friendlyError(err) });
        }
    };

    return (
        <div>
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                    <Avatar text={displayName(u)} src={u.image} className="size-12 text-base" />
                    <div className="min-w-0">
                        <h2 className="text-lg font-semibold tracking-tight text-stone-900 truncate">{displayName(u)}</h2>
                        <p className="text-sm text-stone-500 mt-0.5">
                            Joined {formatDate(u.createdAt)} · {u.lastSeen ? `last active ${formatRelative(u.lastSeen)}` : "hasn't logged in yet"}
                            {u.activeSessions > 0 && ` · ${u.activeSessions} device${u.activeSessions === 1 ? "" : "s"}`}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {u.blocked ? <Chip dot="bg-red-500">Login paused</Chip> : <Chip dot="bg-emerald-500">Login active</Chip>}
                    <button
                        type="button"
                        onClick={() => onDialog({ type: "block", user: u })}
                        className={`${smallBtn} ${u.blocked ? "" : "hover:!text-red-600 hover:!border-red-200 hover:!bg-red-50"}`}
                    >
                        {u.blocked ? <UnlockKeyhole size={13} /> : <LockKeyhole size={13} />}
                        {u.blocked ? "Restore login" : "Pause login"}
                    </button>
                </div>
            </div>

            <div className="mt-5 grid grid-cols-3 rounded-xl border border-stone-200 divide-x divide-stone-200 bg-stone-50">
                <MiniStat label="Lifetime paid" value={formatUsd(u.lifetimeTotal)} />
                <MiniStat label="Active plans" value={activeSubs} />
                <MiniStat label="Invoices" value={u.invoices.length} />
            </div>

            <div className="mt-4 space-y-4">
                <Block title={`Subscriptions (${u.subscriptions.length})`}>
                    {u.subscriptions.length ? (
                        <ul className="space-y-3">
                            {u.subscriptions.map((s) => (
                                <SubscriptionCard key={s._id} sub={s} now={now} onAction={(type, sub) => onDialog({ type, sub })} />
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-stone-500">None. A subscription starts when its payment request is marked Paid.</p>
                    )}
                </Block>

                {u.packages.length > 0 && (
                    <Block title="On Demand packages">
                        <ul className="space-y-3">
                            {u.packages.map((p) => (
                                <PackageRow key={p._id} pkg={p} onToast={onToast} />
                            ))}
                        </ul>
                    </Block>
                )}

                <Block
                    title={`Your edits (${u.editItems.length})`}
                    action={
                        <button type="button" onClick={() => onDialog({ type: "addItem", user: u })} className={smallBtn}>
                            <Plus size={13} />
                            Add item
                        </button>
                    }
                >
                    {u.editItems.length > 0 ? (
                        <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
                            {u.editItems.map((item) => (
                                <li key={item._id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                                    <div className="flex-1 min-w-0">
                                        <p className="font-medium text-stone-900 break-words">{item.title}</p>
                                        {item.note && <p className="text-xs text-stone-600 whitespace-pre-line break-words mt-0.5">{item.note}</p>}
                                        <p className="text-xs text-stone-400 mt-0.5">{formatDate(item.createdAt)}</p>
                                    </div>
                                    {item.link && (
                                        <a href={item.link} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-md text-stone-400 hover:text-stone-900 hover:bg-stone-100" title="Open link" aria-label="Open link">
                                            <ExternalLink size={15} />
                                        </a>
                                    )}
                                    <button type="button" onClick={() => removeItem(item)} className="p-1.5 rounded-md text-stone-400 hover:text-red-600 hover:bg-red-50 cursor-pointer" title="Remove" aria-label="Remove item">
                                        <Trash2 size={15} />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-stone-500">Nothing shared yet.</p>
                    )}
                    {!ob && <p className="mt-2 text-xs text-stone-500">The customer sees these after completing onboarding.</p>}
                </Block>

                <div className="grid gap-4 xl:grid-cols-2">
                    <Block title="Contact">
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
                    </Block>

                    <Block title="Onboarding form" action={<Onboarded user={u} />}>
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
                    </Block>
                </div>

                <Block title={`Invoices (${u.invoices.length})`}>
                    {u.invoices.length ? (
                        <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
                            {u.invoices.map((r) => (
                                <li key={r._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-3 text-sm">
                                    <div className="min-w-0">
                                        <p className="text-stone-900 truncate font-medium">
                                            <span className="font-mono text-xs font-normal text-stone-600 bg-stone-100 rounded px-1.5 py-0.5 mr-2">{r.invoiceNumber || "—"}</span>
                                            {r.itemName}
                                            {r.kind === "renewal" && <span className="ml-1.5 text-xs font-normal text-stone-500">(renewal)</span>}
                                        </p>
                                        <p className="text-xs text-stone-500 mt-1">
                                            {requestBillingText(r)} · {formatDate(r.createdAt)}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <span className="font-semibold text-stone-900 tabular-nums">{formatUsd(r.total)}</span>
                                        <Chip dot={REQUEST_DOT[r.status] || REQUEST_DOT.new}>{STATUS_LABEL[r.status] || "New"}</Chip>
                                        <a
                                            href={`/api/admin/payment-requests/${r._id}/invoice`}
                                            download
                                            className="p-1.5 rounded-md text-stone-400 hover:text-stone-900 hover:bg-stone-100"
                                            title="Download PDF"
                                            aria-label="Download PDF"
                                        >
                                            <Download size={15} />
                                        </a>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-stone-500">No invoices linked to this account.</p>
                    )}
                </Block>
            </div>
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
            setToast({ type: "success", title: `${label} copied`, message: "Ready to paste." });
        } catch {
            setToast({ type: "error", title: "Copy failed", message: "Your browser blocked the clipboard. Select the text and copy it manually." });
        }
    };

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
    const toggleFilter = (id) => setFilter((f) => (f === id ? "all" : id));

    const detail = selected && <UserDetail u={selected} now={now} onCopy={onCopy} onToast={setToast} onDialog={setDialog} />;
    const dialogProps = { onClose: closeDialog, onToast: setToast };

    return (
        <div>
            <PageTitle
                title="Users"
                description="Customers with a dashboard login: plans, renewals, onboarding, shared edits and invoices. Dates in US Eastern time."
                actions={<RefreshButton onClick={refresh} spinning={isValidating} />}
            />

            {isLoading ? (
                <StatGridSkeleton />
            ) : (
                data && (
                    <StatGrid>
                        <StatCard icon={UsersIcon} label="Total users" value={num(counts.all)} note="Show all users" active={filter === "all"} onClick={() => setFilter("all")} />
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
                        <StatCard icon={DollarSign} label="Lifetime paid (all users)" value={formatUsd(lifetimeAll)} note={`${num(counts.pending)} onboarding pending`} />
                    </StatGrid>
                )
            )}

            {error && !data ? (
                <EmptyState icon={AlertCircle} title="Couldn't load users" description={friendlyError(error)} action={<RefreshButton onClick={refresh} spinning={isValidating} label="Try again" />} />
            ) : !isLoading && users.length === 0 ? (
                <EmptyState title="No users yet" description="Customers appear here after you send them their dashboard login from Payment requests." />
            ) : (
                <div className="grid gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] items-start">
                    <Panel className="overflow-hidden min-w-0">
                        <div className="p-4 pb-3 border-b border-stone-100">
                            <SearchField value={query} onChange={setQuery} placeholder="Search name, email, phone, plan" label="Search users" />
                            <FilterPills filters={FILTERS} active={filter} counts={counts} onChange={setFilter} label="Filter users" />
                        </div>
                        {isLoading ? (
                            <div className="p-3 space-y-2" aria-hidden="true">
                                {Array.from({ length: 6 }, (_, i) => (
                                    <Skeleton key={i} className="h-[92px] rounded-xl" />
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
                                {visible.map((u) => (
                                    <ListItem key={u.id} u={u} now={now} active={u.id === selectedId} onSelect={setSelectedId} />
                                ))}
                            </ul>
                        )}
                    </Panel>

                    {isDesktop && (
                        <Panel className="p-6 min-w-0">
                            {detail || <SelectPrompt icon={CircleUserRound} title="Select a user" description="See their plans, renewals, onboarding, shared edits and invoices." />}
                        </Panel>
                    )}
                </div>
            )}

            {!isDesktop && selected && (
                <Modal onClose={() => setSelectedId(null)} className="sm:max-w-2xl">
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
