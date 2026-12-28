"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
    AlertCircle,
    AlertTriangle,
    ArrowRightLeft,
    BadgeCheck,
    Ban,
    CalendarPlus,
    ChevronRight,
    CircleUserRound,
    DollarSign,
    Download,
    ExternalLink,
    FileText,
    LockKeyhole,
    Minus,
    Plus,
    ReceiptText,
    RotateCcw,
    SearchX,
    Send,
    Trash2,
    UnlockKeyhole,
    Users as UsersIcon,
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
    iconBtn,
    iconBtnDanger,
    ConfirmDialog,
    OverflowMenu,
    Tabs,
    api,
    friendlyError,
} from "./ui";
import { useUsers } from "./hooks";
import ClientEditorPicker from "./ClientEditorPicker";
import { formatDate, formatFull, formatRelative, formatShort, requestHref, useIsDesktop, useUrlState } from "./shared";
import { RequestChip, Rows, CopyValue, Muted } from "./detail";
import { useRefreshBilling, ExtendDialog, ChangePlanDialog, CancelDialog, ResumeDialog, RenewalInvoiceFlow } from "./subscriptionActions";
import { formatUsd, requestBillingText } from "@/app/lib/checkout";
import { YES_NO_QUESTIONS } from "@/app/lib/onboarding";
import { EDIT_ITEM_LIMITS, validateEditItem } from "@/app/lib/editItems";
import { STATE_META, daysLeftText, formatDay, pendingChangeStartsAt, subscriptionState } from "@/app/lib/subscriptions";

const displayName = (u) => u.name || u.email;
const num = (n) => Number(n || 0).toLocaleString("en-US");
const plural = (n, word) => `${num(n)} ${word}${n === 1 ? "" : "s"}`;
const TONE_DOT = { green: "bg-emerald-500", red: "bg-red-500", gray: "bg-stone-400" };
const smallBtn = `${secondaryBtn} !h-9 !px-3 !text-[13px]`;
const smallPrimaryBtn = `${primaryBtn} !h-9 !px-3 !text-[13px]`;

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

const SectionTitle = ({ children, action }) => (
    <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">{children}</h3>
        {action}
    </div>
);

// Most urgent first: renewal due, expired, active (soonest end first), ending, cancelled
const STATE_ORDER = { renewal_due: 0, expired: 1, active: 2, cancel_scheduled: 3, cancelled: 4 };
const subsWithState = (u, now) =>
    u.subscriptions
        .map((s) => ({ s, state: subscriptionState(s, now) }))
        .sort((a, b) => STATE_ORDER[a.state.key] - STATE_ORDER[b.state.key] || new Date(a.s.currentPeriodEnd) - new Date(b.s.currentPeriodEnd));

const ListItem = ({ u, active, onSelect, now }) => {
    const current = subsWithState(u, now).filter(({ state }) => state.key !== "cancelled");
    const main = current[0];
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
                                {current.length > 1 && <span className="text-stone-400"> · +{current.length - 1} more</span>}
                            </>
                        ) : u.packages.length ? (
                            u.packages[0].itemName
                        ) : (
                            <Muted>No active plan</Muted>
                        )}
                    </span>
                    <span className="mt-2 flex flex-wrap gap-1.5">
                        {u.blocked && <Chip dot="bg-red-500">Login paused</Chip>}
                        {main && <SubState state={main.state} />}
                        {current.length > 1 && <Chip dot="bg-stone-900">{current.length} plans</Chip>}
                        {!u.onboarding && <Chip dot="bg-amber-500">Onboarding pending</Chip>}
                    </span>
                </span>
            </button>
        </li>
    );
};

/* ---------- Subscriptions ---------- */

// Plan the next paid renewal switches to; the current plan, price and end date stay until then
const UpcomingPlan = ({ sub, state }) => {
    const startsAt = pendingChangeStartsAt(sub, state);
    return (
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
            <ArrowRightLeft size={14} className="mt-px shrink-0" aria-hidden="true" />
            <span>
                <span className="font-semibold">
                    Scheduled change: {sub.pendingChange.planName} · {sub.pendingChange.periodLabel}
                </span>{" "}
                {startsAt ? `from ${formatDay(startsAt)}` : "from the next paid renewal"}. Takes effect when the renewal invoice for it is paid; the current plan and end date stay until then.
            </span>
        </p>
    );
};

function SubscriptionCard({ sub, now, onAction, highlight }) {
    const ref = useRef(null);
    const state = subscriptionState(sub, now);
    const cancelled = state.key === "cancelled";
    const ended = cancelled || state.key === "renewal_due" || state.key === "expired";

    // Opened from Renewals: bring this plan into view
    useEffect(() => {
        if (highlight) ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, [highlight]);

    const menu = [
        sub.openRenewal && !cancelled && { label: "Resend renewal invoice", icon: Send, onClick: () => onAction("renewal", sub) },
        "divider",
        !(sub.cancelledAt || sub.cancelAtPeriodEnd) && { label: "Cancel subscription…", icon: Ban, danger: true, onClick: () => onAction("cancel", sub) },
    ];

    return (
        <li
            ref={ref}
            className={`rounded-xl border bg-white p-4 sm:p-5 transition-shadow ${highlight ? "border-stone-900 shadow-[0_0_0_1px_rgba(28,25,23,1)]" : "border-stone-200"} ${cancelled ? "bg-stone-50/60" : ""}`}
        >
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className={`text-[15px] font-semibold ${cancelled ? "text-stone-500" : "text-stone-900"}`}>{sub.planName}</p>
                    <p className="text-[13px] text-stone-500 mt-0.5">
                        {sub.periodLabel} · {formatUsd(sub.unitPrice)}/mo
                    </p>
                </div>
                <SubState state={state} />
            </div>
            <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 text-[13px]">
                <div className="min-w-0">
                    <dt className="text-stone-500">Period start</dt>
                    <dd className="mt-0.5 font-medium text-stone-900 tabular-nums">{formatDay(sub.currentPeriodStart)}</dd>
                </div>
                <div className="min-w-0">
                    <dt className="text-stone-500">{ended ? "Ended" : sub.cancelAtPeriodEnd ? "Ends" : "Renews"}</dt>
                    <dd className="mt-0.5 font-medium text-stone-900 tabular-nums">{formatDay(cancelled ? state.endedAt : sub.currentPeriodEnd)}</dd>
                </div>
                <div className="min-w-0">
                    <dt className="text-stone-500">Time left</dt>
                    <dd className={`mt-0.5 font-medium ${state.key === "renewal_due" || state.key === "expired" ? "text-red-600" : "text-stone-900"}`}>{daysLeftText(state) || "—"}</dd>
                </div>
                <div className="min-w-0">
                    <dt className="text-stone-500">Plan started</dt>
                    <dd className="mt-0.5 font-medium text-stone-900 tabular-nums">{formatDay(sub.startedAt)}</dd>
                </div>
            </dl>
            {sub.pendingChange && !cancelled && <UpcomingPlan sub={sub} state={state} />}
            {sub.openRenewal && (
                <p className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <ReceiptText size={14} className="mt-px shrink-0" aria-hidden="true" />
                    <span>
                        <span className="font-semibold">Renewal {sub.openRenewal.invoiceNumber || "invoice"} is open</span> ·{" "}
                        {sub.openRenewal.status === "link_sent" ? "payment link sent, awaiting payment" : "payment link not sent yet"}.
                    </span>
                </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2">
                {!cancelled &&
                    (sub.openRenewal ? (
                        <Link href={requestHref(sub.openRenewal._id)} className={smallPrimaryBtn}>
                            <FileText size={14} aria-hidden="true" />
                            View payment request
                        </Link>
                    ) : (
                        <button type="button" onClick={() => onAction("renewal", sub)} className={smallPrimaryBtn}>
                            <Send size={14} aria-hidden="true" />
                            Send renewal invoice
                        </button>
                    ))}
                {!sub.cancelledAt && (
                    <button type="button" onClick={() => onAction("extend", sub)} className={smallBtn}>
                        <CalendarPlus size={14} aria-hidden="true" />
                        Extend
                    </button>
                )}
                {!cancelled && (
                    <button type="button" onClick={() => onAction("change", sub)} className={smallBtn}>
                        <ArrowRightLeft size={14} aria-hidden="true" />
                        Change plan
                    </button>
                )}
                {(sub.cancelledAt || sub.cancelAtPeriodEnd) && (
                    <button type="button" onClick={() => onAction("resume", sub)} className={smallBtn}>
                        <RotateCcw size={14} aria-hidden="true" />
                        Remove cancellation
                    </button>
                )}
                <OverflowMenu label={`More actions for ${sub.planName}`} items={menu} className="ml-auto" />
            </div>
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
                            className="grid place-items-center size-9 text-stone-600 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
                            aria-label="One less"
                        >
                            <Minus size={14} />
                        </button>
                        <span className="w-14 text-center text-sm font-semibold text-stone-900 tabular-nums" aria-live="polite">
                            {pkg.videosDelivered}/{pkg.videos}
                        </span>
                        <button
                            type="button"
                            onClick={() => set(pkg.videosDelivered + 1)}
                            disabled={busy || pkg.videosDelivered >= pkg.videos}
                            className="grid place-items-center size-9 text-stone-600 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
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

/* ---------- Shared files (customer's My videos page) ---------- */

const FieldLabel = ({ htmlFor, children, hint, count, max }) => (
    <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className={labelClass}>
            {children} {hint && <span className="font-normal text-stone-400">{hint}</span>}
        </label>
        {max && (
            <span className={`text-[11px] tabular-nums ${count > max * 0.9 ? "text-amber-600" : "text-stone-400"}`}>
                {count}/{max}
            </span>
        )}
    </div>
);

function AddEditItemDialog({ user, onClose, onToast }) {
    const refresh = useRefreshBilling();
    const [values, setValues] = useState({ title: "", link: "", note: "" });
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const set = (k) => (e) => {
        setValues((v) => ({ ...v, [k]: e.target.value }));
        if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
    };
    const submit = async (e) => {
        e?.preventDefault();
        const { errors: errs } = validateEditItem(values);
        setErrors(errs);
        if (Object.keys(errs).length) return;
        setBusy(true);
        try {
            await api(`/api/admin/users/${user.id}/edits`, { method: "POST", body: JSON.stringify(values) });
            await refresh();
            onToast({ type: "success", title: "Edit shared", message: `“${values.title}” now shows on ${displayName(user)}'s My videos page (Shared files).` });
            onClose();
        } catch (err) {
            onToast({ type: "error", title: "Couldn't share the edit", message: friendlyError(err) });
            setBusy(false);
        }
    };
    const err = (k) => errors[k] && <p id={`ei-${k}-error`} className="mt-1.5 text-xs text-red-600">{errors[k]}</p>;
    const aria = (k) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `ei-${k}-error` } : {});
    return (
        <Modal onClose={() => !busy && onClose()} className="sm:max-w-lg">
            <form onSubmit={submit} className={modalPanel} noValidate>
                <ModalHeader title="Share an edit" onClose={onClose} disabled={busy} />
                <ModalBody className="space-y-4">
                    <p className="text-sm text-stone-600">
                        Shows on <span className="font-medium text-stone-900">{displayName(user)}</span>&apos;s “My videos” page (Shared files) with today&apos;s date. Add a link, a note, or both.
                    </p>
                    {!user.onboarding && (
                        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                            <AlertTriangle size={14} className="mt-px shrink-0" aria-hidden="true" />
                            They&apos;ll see it after completing onboarding.
                        </p>
                    )}
                    <div>
                        <FieldLabel htmlFor="ei-title" count={values.title.length} max={EDIT_ITEM_LIMITS.title}>
                            Title
                        </FieldLabel>
                        <input id="ei-title" value={values.title} onChange={set("title")} maxLength={EDIT_ITEM_LIMITS.title} placeholder="e.g. Reel #3 – final cut" className={inputClass} {...aria("title")} />
                        {err("title")}
                    </div>
                    <div>
                        <FieldLabel htmlFor="ei-link" hint="(Drive, Dropbox, Frame.io…)">
                            Link
                        </FieldLabel>
                        <input id="ei-link" type="url" inputMode="url" value={values.link} onChange={set("link")} maxLength={EDIT_ITEM_LIMITS.link} placeholder="https://drive.google.com/…" className={inputClass} {...aria("link")} />
                        {err("link")}
                    </div>
                    <div>
                        <FieldLabel htmlFor="ei-note" hint="(optional)" count={values.note.length} max={EDIT_ITEM_LIMITS.note}>
                            Note
                        </FieldLabel>
                        <textarea id="ei-note" value={values.note} onChange={set("note")} maxLength={EDIT_ITEM_LIMITS.note} rows={4} placeholder="Anything the customer should know about this edit" className={textareaClass} {...aria("note")} />
                        {err("note")}
                    </div>
                </ModalBody>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
                        Cancel
                    </button>
                    <button type="submit" disabled={busy} className={primaryBtn}>
                        <Plus size={15} aria-hidden="true" />
                        {busy ? "Sharing…" : "Share edit"}
                    </button>
                </ModalFooter>
            </form>
        </Modal>
    );
}

function RemoveEditDialog({ user, item, onClose, onToast }) {
    const refresh = useRefreshBilling();
    const [busy, setBusy] = useState(false);
    const remove = async () => {
        setBusy(true);
        try {
            await api(`/api/admin/edits/${item._id}`, { method: "DELETE" });
            await refresh();
            onToast({ type: "success", title: "Item removed", message: `“${item.title}” is no longer on ${displayName(user)}'s My videos page (Shared files).` });
            onClose();
        } catch (err) {
            onToast({ type: "error", title: "Couldn't remove the item", message: friendlyError(err) });
            setBusy(false);
        }
    };
    return (
        <ConfirmDialog title="Remove this edit?" tone="danger" icon={Trash2} confirmLabel="Remove" busyLabel="Removing…" busy={busy} onClose={onClose} onConfirm={remove}>
            <p>
                <span className="font-medium text-stone-900">“{item.title}”</span> is removed from {displayName(user)}&apos;s “My videos” page (Shared files). The file behind the link isn&apos;t
                touched.
            </p>
        </ConfirmDialog>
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
    return (
        <ConfirmDialog
            title={action === "block" ? "Pause login?" : "Restore login?"}
            tone={action === "block" ? "danger" : "default"}
            icon={action === "block" ? LockKeyhole : UnlockKeyhole}
            confirmLabel={action === "block" ? "Pause login" : "Restore login"}
            busyLabel={action === "block" ? "Pausing…" : "Restoring…"}
            busy={busy}
            onClose={onClose}
            onConfirm={submit}
        >
            <p>
                {action === "block"
                    ? `${displayName(user)} is signed out everywhere and can't log in until you restore access. Their data stays as it is.`
                    : `${displayName(user)} can log in again with their current password.`}
            </p>
        </ConfirmDialog>
    );
}

/* ---------- Detail ---------- */

const MiniStat = ({ label, value }) => (
    <div className="min-w-0 bg-white px-4 py-3">
        <p className="text-xs text-stone-500 truncate">{label}</p>
        <p className="mt-1 text-xl font-semibold tracking-tight text-stone-900 tabular-nums truncate">{value}</p>
    </div>
);

function OverviewTab({ u, now, onCopy, onTab }) {
    const tel = u.phone.replace(/[^\d+]/g, "");
    const ob = u.onboarding;
    const subs = subsWithState(u, now);
    const current = subs.filter(({ state }) => state.key !== "cancelled");
    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200">
                <MiniStat label="Lifetime paid" value={formatUsd(u.lifetimeTotal)} />
                <MiniStat label="Active plans" value={current.length} />
                <MiniStat label="Invoices" value={u.invoices.length} />
                <MiniStat label="Edits shared" value={u.editItems.length} />
            </div>

            <Block
                title="Plans"
                action={
                    subs.length > 0 && (
                        <button type="button" onClick={() => onTab("subscriptions")} className="inline-flex items-center gap-0.5 text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer rounded">
                            Manage <ChevronRight size={14} aria-hidden="true" />
                        </button>
                    )
                }
            >
                {current.length || u.packages.length ? (
                    <ul className="divide-y divide-stone-100 -my-1">
                        {current.map(({ s, state }) => (
                            <li key={s._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-stone-900 truncate">
                                        {s.planName} <span className="font-normal text-stone-500">· {s.periodLabel}</span>
                                    </p>
                                    <p className={`text-xs mt-0.5 ${state.key === "renewal_due" || state.key === "expired" ? "text-red-600" : "text-stone-500"}`}>
                                        {daysLeftText(state)}
                                        {s.pendingChange && <span className="text-blue-700"> · changes to {s.pendingChange.planName.replace(/ Plan$/, "")} · {s.pendingChange.periodLabel}</span>}
                                        {s.openRenewal && <span className="text-amber-700"> · renewal invoice open</span>}
                                    </p>
                                </div>
                                <SubState state={state} />
                            </li>
                        ))}
                        {u.packages.map((p) => (
                            <li key={p._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-stone-900 truncate">{p.itemName}</p>
                                    <p className="text-xs text-stone-500 mt-0.5">
                                        {p.source === "ads" ? "Video pack · Ads page" : "On Demand"} · {p.videosDelivered} of {p.videos} videos delivered
                                    </p>
                                </div>
                                <Chip dot={p.videosDelivered >= p.videos ? "bg-stone-400" : "bg-emerald-500"}>{p.videosDelivered >= p.videos ? "Complete" : "In progress"}</Chip>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-stone-500">{subs.length ? "No active plans. Cancelled plans are under Subscriptions." : "No plans yet. A plan starts when its payment request is marked Paid."}</p>
                )}
            </Block>

            <ClientEditorPicker clientId={u.id} editorId={u.editorId} />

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
                <Block title="Account">
                    <Rows
                        rows={[
                            ["Login", u.blocked ? <Chip key="l" dot="bg-red-500">Paused</Chip> : <Chip key="l" dot="bg-emerald-500">Active</Chip>],
                            ["Joined", formatDate(u.createdAt)],
                            ["Last active", u.lastSeen ? formatRelative(u.lastSeen) : <Muted key="s">Hasn&apos;t logged in yet</Muted>],
                            ["Signed in on", u.activeSessions > 0 ? plural(u.activeSessions, "device") : <Muted key="d">No devices</Muted>],
                        ]}
                    />
                </Block>
            </div>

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
                    <p className="text-sm text-stone-500">Not submitted yet. Their “My videos” page stays locked until they fill it in.</p>
                )}
            </Block>
        </div>
    );
}

function SubscriptionsTab({ u, now, highlightSub, onDialog, onToast }) {
    const subs = subsWithState(u, now);
    const current = subs.filter(({ state }) => state.key !== "cancelled");
    const cancelled = subs.filter(({ state }) => state.key === "cancelled");
    const card = ({ s }) => <SubscriptionCard key={s._id} sub={s} now={now} highlight={s._id === highlightSub} onAction={(type, sub) => onDialog({ type, sub })} />;
    return (
        <div className="space-y-6">
            <section>
                <SectionTitle>Recurring subscriptions ({current.length})</SectionTitle>
                {current.length ? (
                    <ul className="space-y-3">{current.map(card)}</ul>
                ) : (
                    <p className="text-sm text-stone-500">None active. A subscription starts when its payment request is marked Paid.</p>
                )}
            </section>
            {cancelled.length > 0 && (
                <section>
                    <SectionTitle>Cancelled ({cancelled.length})</SectionTitle>
                    <ul className="space-y-3">{cancelled.map(card)}</ul>
                </section>
            )}
            <section>
                <SectionTitle>On Demand packages ({u.packages.length})</SectionTitle>
                {u.packages.length ? (
                    <ul className="space-y-3">
                        {u.packages.map((p) => (
                            <PackageRow key={p._id} pkg={p} onToast={onToast} />
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-stone-500">No paid packages. One-time packages show up here, separate from subscriptions.</p>
                )}
            </section>
        </div>
    );
}

function EditsTab({ u, onDialog }) {
    return (
        <div>
            <SectionTitle
                action={
                    <button type="button" onClick={() => onDialog({ type: "addItem", user: u })} className={smallPrimaryBtn}>
                        <Plus size={14} aria-hidden="true" />
                        Share edit
                    </button>
                }
            >
                Delivered edits ({u.editItems.length})
            </SectionTitle>
            {!u.onboarding && (
                <p className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <AlertTriangle size={14} className="mt-px shrink-0" aria-hidden="true" />
                    Onboarding isn&apos;t done yet. The customer sees these edits once they complete it.
                </p>
            )}
            {u.editItems.length > 0 ? (
                <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
                    {u.editItems.map((item) => (
                        <li key={item._id} className="flex items-start gap-3 px-4 py-3.5">
                            <span className="mt-0.5 size-9 shrink-0 grid place-items-center rounded-lg bg-stone-100 text-stone-500" aria-hidden="true">
                                <FileText size={16} />
                            </span>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-stone-900 break-words">{item.title}</p>
                                {item.note && <p className="text-[13px] text-stone-600 whitespace-pre-line break-words mt-0.5">{item.note}</p>}
                                <p className="text-xs text-stone-400 mt-1 tabular-nums">Shared {formatDate(item.createdAt)}</p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                                {item.link && (
                                    <a href={item.link} target="_blank" rel="noopener noreferrer" className={iconBtn} title="Open link" aria-label={`Open link for ${item.title}`}>
                                        <ExternalLink size={16} />
                                    </a>
                                )}
                                <button type="button" onClick={() => onDialog({ type: "removeItem", user: u, item })} className={iconBtnDanger} title="Remove" aria-label={`Remove ${item.title}`}>
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <div className="rounded-xl border border-dashed border-stone-300 px-6 py-10 text-center">
                    <p className="text-sm font-medium text-stone-900">Nothing shared yet</p>
                    <p className="mt-1 text-sm text-stone-500">Share a finished video and it shows on the customer&apos;s “My videos” page (Shared files).</p>
                </div>
            )}
        </div>
    );
}

function InvoicesTab({ u }) {
    const [query, setQuery] = useState("");
    const q = query.trim().toLowerCase();
    const list = u.invoices.filter((r) => !q || [r.invoiceNumber, r.itemName, r.periodLabel, r.status].some((v) => String(v || "").toLowerCase().includes(q)));
    if (!u.invoices.length) return <p className="text-sm text-stone-500">No invoices linked to this account.</p>;
    return (
        <div>
            {u.invoices.length > 3 && (
                <div className="mb-3 sm:max-w-xs">
                    <SearchField value={query} onChange={setQuery} placeholder="Search invoice or plan" label="Search invoices" />
                </div>
            )}
            {list.length ? (
                <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
                    <li aria-hidden="true" className="hidden sm:grid grid-cols-[minmax(0,1fr)_110px_96px_150px_76px] gap-4 px-4 py-2.5 text-xs font-medium text-stone-500 bg-stone-50/70 rounded-t-xl">
                        <span>Invoice</span>
                        <span>Date</span>
                        <span className="text-right">Amount</span>
                        <span>Status</span>
                        <span />
                    </li>
                    {list.map((r) => (
                        <li key={r._id} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_110px_96px_150px_76px] items-center gap-x-4 gap-y-1.5 px-4 py-3 text-sm">
                            <div className="min-w-0">
                                <p className="font-medium text-stone-900 truncate">
                                    <span className="font-mono text-xs font-normal text-stone-600 bg-stone-100 rounded px-1.5 py-0.5 mr-2">{r.invoiceNumber || "—"}</span>
                                    {r.itemName}
                                </p>
                                <p className="text-xs text-stone-500 mt-1 truncate">
                                    {r.kind === "renewal" ? "Renewal · " : ""}
                                    {requestBillingText(r)}
                                </p>
                            </div>
                            <span className="text-right sm:text-left text-[13px] text-stone-600 tabular-nums whitespace-nowrap" title={r.paidAt ? `Paid ${formatShort(r.paidAt)}` : `Created ${formatShort(r.createdAt)}`}>
                                <span className="sm:hidden text-stone-400">{r.paidAt ? "Paid " : ""}</span>
                                {formatDate(r.paidAt || r.createdAt)}
                            </span>
                            <span className="sm:text-right font-semibold text-stone-900 tabular-nums">{formatUsd(r.total)}</span>
                            <span className="justify-self-end sm:justify-self-start">
                                <RequestChip status={r.status} />
                            </span>
                            <span className="col-span-2 sm:col-span-1 flex items-center gap-1 sm:justify-end">
                                <Link href={requestHref(r._id)} className={iconBtn} title="View payment request" aria-label={`View payment request ${r.invoiceNumber || ""}`}>
                                    <ReceiptText size={16} />
                                </Link>
                                <a href={`/api/admin/payment-requests/${r._id}/invoice`} download className={iconBtn} title="Download PDF" aria-label={`Download PDF ${r.invoiceNumber || ""}`}>
                                    <Download size={16} />
                                </a>
                            </span>
                        </li>
                    ))}
                </ul>
            ) : (
                <NoMatches hint="Try a different search." onClear={() => setQuery("")} />
            )}
        </div>
    );
}

// Recorded history only: subscription events, plus account, onboarding and shared-edit dates
function ActivityTab({ u }) {
    const items = [
        ...u.subscriptions.flatMap((s) => (s.events || []).map((e) => ({ at: e.at, text: e.text, tag: s.planName }))),
        { at: u.createdAt, text: "Dashboard account created" },
        u.onboarding && { at: u.onboarding.createdAt, text: "Onboarding form submitted" },
        ...u.editItems.map((e) => ({ at: e.createdAt, text: `Edit shared: “${e.title}”` })),
    ]
        .filter((e) => e && e.at)
        .sort((a, b) => new Date(b.at) - new Date(a.at));
    if (!items.length) return <p className="text-sm text-stone-500">No activity recorded yet.</p>;
    return (
        <ol className="relative">
            {items.map((a, i) => (
                <li key={`${a.at}-${i}`} className="relative flex gap-3 pb-5 last:pb-0">
                    {i < items.length - 1 && <span aria-hidden="true" className="absolute left-[5px] top-4 bottom-0 w-px bg-stone-200" />}
                    <span aria-hidden="true" className="relative mt-1.5 size-[11px] shrink-0 rounded-full bg-stone-300 ring-[3px] ring-white" />
                    <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-4 gap-y-0.5">
                        <span className="text-sm text-stone-700 min-w-0">
                            {a.text}
                            {a.tag && <span className="ml-2 inline-flex h-5 items-center rounded-md bg-stone-100 px-1.5 text-[11px] font-medium text-stone-600 align-middle">{a.tag}</span>}
                        </span>
                        <time dateTime={new Date(a.at).toISOString()} className="shrink-0 text-xs text-stone-400 tabular-nums">
                            {formatShort(a.at)}
                        </time>
                    </div>
                </li>
            ))}
        </ol>
    );
}

const TAB_IDS = ["overview", "subscriptions", "edits", "invoices", "activity"];

function UserDetail({ u, now, tab, onTab, highlightSub, onCopy, onToast, onDialog }) {
    const tabs = [
        { id: "overview", label: "Overview" },
        { id: "subscriptions", label: "Subscriptions", count: u.subscriptions.length + u.packages.length },
        { id: "edits", label: "Shared files", count: u.editItems.length },
        { id: "invoices", label: "Invoices", count: u.invoices.length },
        { id: "activity", label: "Activity" },
    ];
    const idPrefix = `user-${u.id}`;
    return (
        <div>
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                    <Avatar text={displayName(u)} src={u.image} className="size-12 text-base" />
                    <div className="min-w-0">
                        <h2 className="text-lg font-semibold tracking-tight text-stone-900 truncate">{displayName(u)}</h2>
                        <p className="text-sm text-stone-500 mt-0.5 truncate">
                            {u.name ? `${u.email} · ` : ""}
                            {u.lastSeen ? `active ${formatRelative(u.lastSeen)}` : "hasn't logged in yet"}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {u.blocked ? (
                        <button type="button" onClick={() => onDialog({ type: "block", user: u })} className={smallBtn}>
                            <UnlockKeyhole size={14} aria-hidden="true" />
                            Restore login
                        </button>
                    ) : (
                        <OverflowMenu label="More actions for this customer" items={[{ label: "Pause login…", icon: LockKeyhole, danger: true, onClick: () => onDialog({ type: "block", user: u }) }]} />
                    )}
                </div>
            </div>
            {u.blocked && (
                <p className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <LockKeyhole size={14} className="mt-px shrink-0" aria-hidden="true" />
                    Login paused. This customer is signed out and can&apos;t log in until you restore access.
                </p>
            )}

            <div className="mt-5">
                <Tabs tabs={tabs} active={tab} onChange={onTab} label="Customer sections" idPrefix={idPrefix} />
            </div>
            <div id={`${idPrefix}-panel-${tab}`} role="tabpanel" aria-labelledby={`${idPrefix}-tab-${tab}`} className="pt-5 focus:outline-none" tabIndex={-1}>
                {tab === "overview" && <OverviewTab u={u} now={now} onCopy={onCopy} onTab={onTab} />}
                {tab === "subscriptions" && <SubscriptionsTab u={u} now={now} highlightSub={highlightSub} onDialog={onDialog} onToast={onToast} />}
                {tab === "edits" && <EditsTab u={u} onDialog={onDialog} />}
                {tab === "invoices" && <InvoicesTab key={u.id} u={u} />}
                {tab === "activity" && <ActivityTab u={u} />}
            </div>
        </div>
    );
}

// Linked from another page, but not in the loaded list
const MissingUser = ({ onClear }) => (
    <div className="py-20 flex flex-col items-center text-center">
        <span className="size-12 grid place-items-center rounded-full bg-stone-100 text-stone-500">
            <SearchX size={20} strokeWidth={1.75} />
        </span>
        <p className="mt-4 text-sm font-semibold text-stone-900">Customer not found</p>
        <p className="mt-1 max-w-xs text-sm text-stone-500">This account may have been removed, or it isn&apos;t a customer account.</p>
        <button type="button" onClick={onClear} className={`${secondaryBtn} mt-4`}>
            Close
        </button>
    </div>
);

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
    const isDesktop = useIsDesktop();
    // One clock for the whole render, refreshed whenever the data refreshes
    const now = useMemo(() => (data ? new Date() : new Date(0)), [data]);

    // Selected customer, tab, highlighted plan and filter live in the URL (?user=…&tab=…&sub=…&filter=…)
    const [params, setParams] = useUrlState();
    const selectedId = params.get("user");
    const tab = TAB_IDS.includes(params.get("tab")) ? params.get("tab") : "overview";
    const highlightSub = params.get("sub");
    const filter = FILTER_IDS.has(params.get("filter")) ? params.get("filter") : "all";
    const setFilter = (id) => setParams({ filter: id === "all" ? null : id });
    const setSelectedId = (id) => setParams({ user: id, sub: null });
    const setTab = (id) => setParams({ tab: id === "overview" ? null : id, sub: null });

    const [query, setQuery] = useState("");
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
            return [u.name, u.email, u.phone, u.instagram, ...u.subscriptions.map((s) => s.planName), ...u.invoices.map((r) => r.invoiceNumber)].some((v) =>
                String(v || "").toLowerCase().includes(q)
            );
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
    const toggleFilter = (id) => setFilter(filter === id ? "all" : id);

    const detail = selected && (
        <UserDetail u={selected} now={now} tab={tab} onTab={setTab} highlightSub={highlightSub} onCopy={onCopy} onToast={setToast} onDialog={setDialog} />
    );
    const missing = !selected && selectedId && data && <MissingUser onClear={() => setSelectedId(null)} />;
    const dialogProps = { onClose: closeDialog, onToast: setToast };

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
                <div className="grid gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] items-start">
                    <Panel className="overflow-hidden min-w-0">
                        <div className="p-4 pb-3 border-b border-stone-100">
                            <SearchField value={query} onChange={setQuery} placeholder="Search name, email, phone, plan, invoice" label="Search users" />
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
                            {detail || missing || <SelectPrompt icon={CircleUserRound} title="Select a user" description="See their plans, renewals, onboarding, shared edits and invoices." />}
                        </Panel>
                    )}
                </div>
            )}

            {!isDesktop && (selected || missing) && (
                <Modal onClose={() => setSelectedId(null)} className="sm:max-w-2xl">
                    <div className={modalPanel}>
                        <ModalHeader title="Customer" onClose={() => setSelectedId(null)} />
                        <ModalBody>{detail || missing}</ModalBody>
                    </div>
                </Modal>
            )}

            {dialog?.type === "renewal" && <RenewalInvoiceFlow sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "extend" && <ExtendDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "change" && <ChangePlanDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "cancel" && <CancelDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "resume" && <ResumeDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "addItem" && <AddEditItemDialog user={dialog.user} {...dialogProps} />}
            {dialog?.type === "removeItem" && <RemoveEditDialog user={dialog.user} item={dialog.item} {...dialogProps} />}
            {dialog?.type === "block" && <BlockDialog user={dialog.user} {...dialogProps} />}

            <Snackbar toast={toast} onClose={closeToast} />
        </div>
    );
}
