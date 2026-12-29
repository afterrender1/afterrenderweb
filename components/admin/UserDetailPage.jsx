"use client";
// Admin → Clients → one customer: profile, KPIs, plans and packs, orders, videos, shared files and activity.
// The same actions as before (subscriptionActions, shared edits, login pause) plus editor, Send login and video updates.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSWRConfig } from "swr";
import {
    AlertCircle,
    AlertTriangle,
    ArrowLeft,
    ArrowRightLeft,
    Ban,
    CalendarPlus,
    ChevronRight,
    Download,
    ExternalLink,
    FileText,
    KeyRound,
    LockKeyhole,
    Minus,
    Plus,
    ReceiptText,
    RotateCcw,
    SearchX,
    Send,
    Trash2,
    UnlockKeyhole,
    UserCog,
} from "lucide-react";
import {
    Panel,
    Chip,
    Avatar,
    RefreshButton,
    SearchField,
    NoMatches,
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
    dangerBtn,
    iconBtn,
    iconBtnDanger,
    ConfirmDialog,
    OverflowMenu,
    Tabs,
    api,
    friendlyError,
} from "./ui";
import { useCustomer, useEditors } from "./hooks";
import ClientEditorPicker from "./ClientEditorPicker";
import SendAccessModal from "./SendAccessModal";
import { VideoDetail } from "./ProductionBoard";
import { formatDate, formatFull, formatRelative, formatShort, requestHref, useUrlState } from "./shared";
import { RequestChip, RefundChip, AdsChip, Rows, CopyValue, Muted } from "./detail";
import { useRefreshBilling, ExtendDialog, ChangePlanDialog, CancelDialog, ResumeDialog, RenewalInvoiceFlow } from "./subscriptionActions";
import { ActivePlanBadge } from "@/components/PlanBadge";
import { TicketChip, ticketHref } from "./TicketsPage";
import { CATEGORY_LABEL } from "@/app/lib/ticketShared";
import { formatUsd, requestBillingText } from "@/app/lib/checkout";
import { YES_NO_QUESTIONS } from "@/app/lib/onboarding";
import { EDIT_ITEM_LIMITS, validateEditItem } from "@/app/lib/editItems";
import { STATE_META, daysLeftText, formatDay, pendingChangeStartsAt, subscriptionState } from "@/app/lib/subscriptions";
import { STATUS_META, dueText, isLate, localDate, localDateTime } from "@/app/lib/videoStatus";

export const displayName = (u) => u.name || u.email;
export const num = (n) => Number(n || 0).toLocaleString("en-US");
const plural = (n, word) => `${num(n)} ${word}${n === 1 ? "" : "s"}`;
const TONE_DOT = { green: "bg-emerald-500", red: "bg-red-500", gray: "bg-stone-400" };
const smallBtn = `${secondaryBtn} !h-9 !px-3 !text-[13px]`;
const smallPrimaryBtn = `${primaryBtn} !h-9 !px-3 !text-[13px]`;

export const SubState = ({ state }) => <Chip dot={TONE_DOT[STATE_META[state.key].tone]}>{STATE_META[state.key].label}</Chip>;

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
export const subsWithState = (u, now) =>
    u.subscriptions
        .map((s) => ({ s, state: subscriptionState(s, now) }))
        .sort((a, b) => STATE_ORDER[a.state.key] - STATE_ORDER[b.state.key] || new Date(a.s.currentPeriodEnd) - new Date(b.s.currentPeriodEnd));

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

function OverviewTab({ u, now, onCopy, onTab, editorSelect }) {
    const tel = u.phone.replace(/[^\d+]/g, "");
    const ob = u.onboarding;
    const subs = subsWithState(u, now);
    const current = subs.filter(({ state }) => state.key !== "cancelled");
    return (
        <div className="space-y-4">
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

            <div className="grid gap-4 xl:grid-cols-2 items-start">
                <ClientEditorPicker clientId={u.id} editorId={u.editorId} selectRef={editorSelect} />
                <TestEditBlock u={u} now={now} onTab={onTab} />
            </div>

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
                            ["Email", u.emailVerified ? <Chip key="v" dot="bg-emerald-500">Verified</Chip> : <Chip key="v" dot="bg-amber-500">Not verified</Chip>],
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

            <Block
                title={`Support tickets${u.tickets?.length ? ` (${u.tickets.length})` : ""}`}
                action={
                    <Link href="/admin/tickets?status=all" className="inline-flex items-center gap-0.5 text-xs font-semibold text-stone-600 hover:text-stone-900 rounded">
                        All tickets <ChevronRight size={14} aria-hidden="true" />
                    </Link>
                }
            >
                {u.tickets?.length ? (
                    <ul className="divide-y divide-stone-100 -my-1">
                        {u.tickets.map((t) => (
                            <li key={t.id}>
                                <Link href={ticketHref(t.id)} className="group flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20">
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-stone-900 truncate group-hover:underline underline-offset-4 decoration-stone-300">
                                            {t.subject}
                                            {t.unreadByAdmin && <span aria-label="Unread" className="ml-1.5 inline-block size-1.5 rounded-full bg-stone-900 align-middle" />}
                                        </p>
                                        <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
                                            {t.ticketNumber} · {CATEGORY_LABEL[t.category]} · {formatRelative(t.updatedAt)}
                                        </p>
                                    </div>
                                    <TicketChip status={t.status} />
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-stone-500">No tickets yet. Tickets opened from their dashboard’s Messages page show up here.</p>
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

// Plan / Video pack / Test edit
const ORDER_TYPE = { subscription: "Plan", package: "Video pack", test: "Test edit" };
const OrderType = ({ r }) => (
    <span
        className={`inline-flex items-center h-5 px-1.5 rounded-md text-[11px] font-semibold ring-1 ring-inset ${
            r.itemType === "test" ? "bg-amber-50 text-amber-800 ring-amber-600/20" : "bg-stone-100 text-stone-700 ring-stone-500/20"
        }`}
    >
        {r.itemType === "package" && r.source !== "ads" ? "On Demand pack" : ORDER_TYPE[r.itemType] || "Order"}
    </span>
);

function OrdersTab({ u }) {
    const [query, setQuery] = useState("");
    const q = query.trim().toLowerCase();
    const list = u.invoices.filter((r) => !q || [r.invoiceNumber, r.itemName, r.periodLabel, r.status, ORDER_TYPE[r.itemType]].some((v) => String(v || "").toLowerCase().includes(q)));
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
                        <li key={r._id} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_110px_96px_150px_76px] items-start sm:items-center gap-x-4 gap-y-1.5 px-4 py-3 text-sm">
                            <div className="min-w-0">
                                <p className="font-medium text-stone-900 truncate">
                                    <span className="font-mono text-xs font-normal text-stone-600 bg-stone-100 rounded px-1.5 py-0.5 mr-2">{r.invoiceNumber || "—"}</span>
                                    {r.itemName}
                                </p>
                                <p className="text-xs text-stone-500 mt-1 truncate">
                                    {r.kind === "renewal" ? "Renewal · " : ""}
                                    {requestBillingText(r)}
                                </p>
                                <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                    <OrderType r={r} />
                                    <AdsChip r={r} />
                                    <RefundChip refund={r.refund} />
                                    {r.creditApplied > 0 && (
                                        <span className="text-[11px] font-medium text-emerald-700">
                                            −{formatUsd(r.creditApplied)} credit{r.creditFrom ? ` from ${r.creditFrom}` : ""}
                                        </span>
                                    )}
                                </span>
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
                                <Link href={requestHref(r._id)} className={iconBtn} title="Open in Payment requests" aria-label={`Open payment request ${r.invoiceNumber || ""}`}>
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

// Recorded history only: subscription events, production activity, plus account, onboarding and shared-edit dates
function ActivityTab({ u }) {
    const items = [
        ...u.subscriptions.flatMap((s) => (s.events || []).map((e) => ({ at: e.at, text: e.text, tag: s.planName }))),
        { at: u.createdAt, text: "Dashboard account created" },
        u.onboarding && { at: u.onboarding.createdAt, text: "Onboarding form submitted" },
        ...u.editItems.map((e) => ({ at: e.createdAt, text: `Edit shared: “${e.title}”` })),
        ...(u.activities || []).map((a) => ({ at: a.createdAt, text: a.text, tag: "Video" })),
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
/* ---------- $15 test edit and its credit ---------- */

const WAITING_TEXT = { account: "Paid, waiting for the customer to create their login", clip: "Paid, waiting for their clip and brief" };
const CREDIT_META = {
    used: { label: "Used", dot: "bg-stone-900" },
    available: { label: "Available", dot: "bg-emerald-500" },
    refunded: { label: "Refunded", dot: "bg-red-500" },
    expired: { label: "Expired", dot: "bg-amber-500" },
    none: { label: "None", dot: "bg-stone-300" },
};
const creditText = (c) =>
    c.status === "used"
        ? `${formatUsd(c.amount)} taken off${c.on ? ` ${c.on}` : ""}${c.from ? ` (from ${c.from})` : ""}`
        : c.status === "available"
          ? `${formatUsd(c.amount)} off their first ads plan${c.from ? ` (from ${c.from})` : ""}`
          : c.status === "refunded"
            ? `The $15${c.from ? ` (${c.from})` : ""} was refunded, so there's no credit`
            : c.status === "expired"
              ? `Not used within ${c.days} days of paying${c.from ? ` for ${c.from}` : ""}`
              : "No credit to use";

const VideoStatus = ({ status }) => {
    const meta = STATUS_META[status] || STATUS_META.queued;
    return (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-stone-700 whitespace-nowrap">
            <span aria-hidden="true" className={`size-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
        </span>
    );
};

function TestEditBlock({ u, now, onTab }) {
    const t = u.testEdit;
    const c = u.credit || { status: "none" };
    const refundOpen = t?.video?.refundUntil && new Date(t.video.refundUntil) > now;
    const refundRow = t?.refund ? (
        <span key="r" className="inline-flex flex-wrap items-center gap-2">
            <RefundChip refund={t.refund} />
            <span className="text-[13px] text-stone-600">
                {t.refund.method ? `${t.refund.method} · ` : ""}
                {t.refund.status === "refunded" ? (t.refund.refundedAt ? `refunded ${formatDate(t.refund.refundedAt)}` : "refunded") : t.refund.requestedAt ? `asked ${formatDate(t.refund.requestedAt)}` : "asked"}
            </span>
        </span>
    ) : t?.video?.refundUntil ? (
        <span key="r" className="text-[13px]">{refundOpen ? `Can ask until ${formatDate(t.video.refundUntil)}` : <Muted>3-day window closed {formatDate(t.video.refundUntil)}</Muted>}</span>
    ) : (
        <Muted key="r">Opens when the video is delivered</Muted>
    );
    return (
        <Block title="$15 test edit & credit" action={t && <RequestChip status={t.status} />}>
            <Rows
                rows={[
                    [
                        "Order",
                        t ? (
                            <Link key="o" href={requestHref(t._id)} className="inline-flex items-center gap-1 font-medium hover:underline">
                                {t.invoiceNumber || "View order"} <ChevronRight size={13} aria-hidden="true" />
                            </Link>
                        ) : (
                            <Muted key="o">No $15 test edit</Muted>
                        ),
                    ],
                    t && ["Paid", t.paidAt ? formatDate(t.paidAt) : <Muted key="p">Not paid yet</Muted>],
                    t && [
                        "Video",
                        t.video ? (
                            <button key="v" type="button" onClick={() => onTab("videos")} className="inline-flex flex-wrap items-center gap-2 cursor-pointer hover:underline rounded">
                                <VideoStatus status={t.video.status} />
                                {t.video.dueAt && !["delivered", "cancelled"].includes(t.video.status) && <span className="text-[13px] text-stone-500">due {localDateTime(t.video.dueAt)}</span>}
                            </button>
                        ) : t.waiting ? (
                            <span key="v" className="text-[13px] text-amber-700">{WAITING_TEXT[t.waiting]}</span>
                        ) : (
                            <Muted key="v">Starts when the order is paid</Muted>
                        ),
                    ],
                    t && ["Refund", refundRow],
                    [
                        "$15 credit",
                        <span key="c" className="inline-flex flex-wrap items-center gap-2">
                            <Chip dot={CREDIT_META[c.status]?.dot || CREDIT_META.none.dot}>{CREDIT_META[c.status]?.label || "None"}</Chip>
                            <span className="text-[13px] text-stone-600">{creditText(c)}</span>
                        </span>,
                    ],
                ]}
            />
        </Block>
    );
}

/* ---------- Videos ---------- */

function VideoRow({ v, now, onOpen }) {
    const open = !["delivered", "cancelled"].includes(v.status);
    const late = isLate(v, now);
    return (
        <li className="grid grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_110px_140px_130px_84px_76px] items-center gap-x-4 gap-y-1.5 px-4 py-3 text-sm">
            <div className="min-w-0">
                <button type="button" onClick={() => onOpen(v.id)} className="text-left font-medium text-stone-900 hover:underline cursor-pointer break-words rounded">
                    {v.title}
                </button>
                <p className="mt-0.5 text-xs text-stone-500 truncate">
                    {v.formatLabel}
                    {v.planRef?.name ? ` · ${v.planRef.name}` : ""}
                    {v.test ? ` · $15 test${v.refund ? ` · ${v.refund === "refunded" ? "refunded" : "refund requested"}` : ""}` : ""}
                </p>
            </div>
            <span className="justify-self-end lg:justify-self-start">
                <VideoStatus status={v.status} />
            </span>
            <span className={`truncate text-[13px] ${v.editorName ? "text-stone-700" : "text-amber-700"}`}>
                <span className="lg:hidden text-stone-400">Editor </span>
                {v.editorName || "Unassigned"}
            </span>
            <span className={`text-[13px] tabular-nums whitespace-nowrap justify-self-end lg:justify-self-start ${late ? "text-red-600 font-medium" : "text-stone-600"}`} title={`Due ${localDateTime(v.dueAt)}`}>
                {open ? (v.status === "review" ? "Delivered, in review" : dueText(v, now)) : v.status === "delivered" ? localDate(v.deliveredAt) : localDate(v.cancelledAt)}
            </span>
            <span className="text-[13px] text-stone-600 tabular-nums" title={`${v.versions.length} version(s), ${v.changeRequests.length} change request(s)`}>
                <span className="lg:hidden text-stone-400">Versions </span>
                {v.versions.length} · {v.changeRequests.length} rev
            </span>
            <span className="flex items-center gap-1 justify-self-end">
                {v.footageLink && (
                    <a href={v.footageLink} target="_blank" rel="noopener noreferrer" className={iconBtn} title="Open footage" aria-label={`Open footage for ${v.title}`}>
                        <FileText size={16} />
                    </a>
                )}
                {v.deliveryLink && (
                    <a href={v.deliveryLink} target="_blank" rel="noopener noreferrer" className={iconBtn} title="Open delivered video" aria-label={`Open delivered video for ${v.title}`}>
                        <ExternalLink size={16} />
                    </a>
                )}
            </span>
        </li>
    );
}

function VideosTab({ u, now, onOpen }) {
    const open = u.videos.filter((v) => !["delivered", "cancelled"].includes(v.status));
    const done = u.videos.filter((v) => ["delivered", "cancelled"].includes(v.status));
    if (!u.videos.length) return <p className="text-sm text-stone-500">No video requests yet. They show here once the customer asks for one from their dashboard.</p>;
    const list = (items) => (
        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
            <li aria-hidden="true" className="hidden lg:grid grid-cols-[minmax(0,1fr)_110px_140px_130px_84px_76px] gap-4 px-4 py-2.5 text-xs font-medium text-stone-500 bg-stone-50/70 rounded-t-xl">
                <span>Video</span>
                <span>Status</span>
                <span>Editor</span>
                <span>Due / done</span>
                <span>Versions</span>
                <span />
            </li>
            {items.map((v) => (
                <VideoRow key={v.id} v={v} now={now} onOpen={onOpen} />
            ))}
        </ul>
    );
    return (
        <div className="space-y-6">
            <section>
                <SectionTitle>Open ({open.length})</SectionTitle>
                {open.length ? list(open) : <p className="text-sm text-stone-500">Nothing in production right now.</p>}
            </section>
            {done.length > 0 && (
                <section>
                    <SectionTitle>Delivered & cancelled ({done.length})</SectionTitle>
                    {list(done)}
                </section>
            )}
        </div>
    );
}

/* ---------- Page ---------- */

const MiniStat = ({ label, value, note, className = "" }) => (
    <div className={`min-w-0 bg-white px-4 py-3.5 ${className}`}>
        <p className="text-xs text-stone-500 truncate">{label}</p>
        <p className="mt-1 text-xl font-semibold tracking-tight text-stone-900 tabular-nums truncate">{value}</p>
        {note && <p className="mt-0.5 text-xs text-stone-500 truncate">{note}</p>}
    </div>
);

function Header({ u, now, loginOrder, onDialog, onSendLogin, onAssignEditor }) {
    const plan = u.kpis.activePlan;
    return (
        <div>
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex items-center gap-4 min-w-0">
                    <span className="relative shrink-0">
                        <Avatar text={displayName(u)} src={u.image} className="size-14 sm:size-16 text-lg" />
                        {u.activeSessions > 0 && <span title="Signed in" className="absolute bottom-0.5 right-0.5 size-3.5 rounded-full bg-emerald-500 ring-2 ring-white" />}
                    </span>
                    <div className="min-w-0">
                        <h1 className="flex items-center gap-2 min-w-0 text-2xl sm:text-[28px] font-semibold tracking-tight text-stone-900">
                            <span className="truncate">{displayName(u)}</span>
                            <ActivePlanBadge subscriptions={u.subscriptions} now={now} size={22} />
                        </h1>
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-stone-500">
                            <span className="break-all">{u.email}</span>
                            {u.emailVerified ? <Chip dot="bg-emerald-500">Email verified</Chip> : <Chip dot="bg-amber-500">Email not verified</Chip>}
                            {u.blocked && <Chip dot="bg-red-500">Login paused</Chip>}
                        </p>
                        <p className="mt-1 text-[13px] text-stone-500">
                            Joined <time dateTime={u.createdAt}>{formatDate(u.createdAt)}</time> · {u.lastSeen ? `active ${formatRelative(u.lastSeen)}` : "hasn't logged in yet"}
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
                    <button type="button" onClick={onAssignEditor} className={`${secondaryBtn} !h-10`}>
                        <UserCog size={15} aria-hidden="true" />
                        <span className="truncate">{u.editorName ? `Editor: ${u.editorName}` : "Assign editor"}</span>
                    </button>
                    <button
                        type="button"
                        onClick={onSendLogin}
                        disabled={!loginOrder}
                        title={loginOrder ? `Uses ${loginOrder.invoiceNumber || "their latest paid order"}` : "Needs a paid order first"}
                        className={`${secondaryBtn} !h-10 disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                        <KeyRound size={15} aria-hidden="true" />
                        Send login
                    </button>
                    <button type="button" onClick={() => onDialog({ type: "block", user: u })} className={`${u.blocked ? secondaryBtn : dangerBtn} !h-10`}>
                        {u.blocked ? <UnlockKeyhole size={15} aria-hidden="true" /> : <LockKeyhole size={15} aria-hidden="true" />}
                        {u.blocked ? "Restore login" : "Pause login"}
                    </button>
                </div>
            </div>
            {u.blocked && (
                <p className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <LockKeyhole size={14} className="mt-px shrink-0" aria-hidden="true" />
                    Login paused. This customer is signed out and can&apos;t log in until you restore access.
                </p>
            )}
            <div className="mt-6 grid grid-cols-2 md:grid-cols-5 gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200">
                <MiniStat label="Lifetime paid" value={formatUsd(u.kpis.lifetimeTotal)} note="Excludes refunded $15" />
                <MiniStat label="Active plan" value={plan ? plan.planName.replace(/ Plan$/, "") : "None"} note={plan ? `${plan.periodLabel} · ${STATE_META[plan.state].label}` : "No live subscription"} />
                <MiniStat label="Pack videos left" value={num(u.kpis.packsRemaining)} note={plural(u.packages.length, "pack")} />
                <MiniStat label="Videos delivered" value={num(u.kpis.videosDelivered)} />
                <MiniStat label="Open videos" value={num(u.kpis.videosOpen)} note="In production" className="col-span-2 md:col-span-1" />
            </div>
        </div>
    );
}

const TAB_IDS = ["overview", "subscriptions", "orders", "videos", "files"];
// Links made before this page had its own URL
const TAB_ALIASES = { invoices: "orders", edits: "files", activity: "files" };

const NotFound = () => (
    <div className="py-20 flex flex-col items-center text-center">
        <span className="size-12 grid place-items-center rounded-full bg-stone-100 text-stone-500">
            <SearchX size={20} strokeWidth={1.75} />
        </span>
        <p className="mt-4 text-sm font-semibold text-stone-900">Customer not found</p>
        <p className="mt-1 max-w-xs text-sm text-stone-500">This account may have been removed, or it isn&apos;t a customer account.</p>
        <Link href="/admin/users" className={`${secondaryBtn} mt-4`}>
            Back to Clients
        </Link>
    </div>
);

const DetailSkeleton = () => (
    <div aria-hidden="true">
        <div className="flex items-center gap-4">
            <Skeleton className="size-16 rounded-full" />
            <div className="flex-1 space-y-2">
                <Skeleton className="h-7 w-56" />
                <Skeleton className="h-4 w-72 max-w-full" />
            </div>
        </div>
        <Skeleton className="mt-6 h-[88px] w-full rounded-xl" />
        <Skeleton className="mt-6 h-10 w-full max-w-lg" />
        <Skeleton className="mt-5 h-64 w-full rounded-xl" />
    </div>
);

export default function UserDetailPage({ id }) {
    const { data, error, isLoading, isValidating, mutate } = useCustomer(id);
    const { data: editorsData } = useEditors();
    const { mutate: mutateKey } = useSWRConfig();
    const refreshBilling = useRefreshBilling();
    const u = data?.user || null;
    // One clock for the whole render, refreshed whenever the data refreshes
    const now = useMemo(() => (data ? new Date() : new Date(0)), [data]);

    // Tab and highlighted plan live in the URL (?tab=…&sub=…), so Renewals can link straight to a plan
    const [params, setParams] = useUrlState();
    const rawTab = params.get("tab");
    const tab = TAB_IDS.includes(rawTab) ? rawTab : TAB_ALIASES[rawTab] || "overview";
    const highlightSub = params.get("sub");
    const setTab = useCallback((t) => setParams({ tab: t === "overview" ? null : t, sub: null }), [setParams]);

    const [dialog, setDialog] = useState(null);
    const [toast, setToast] = useState(null);
    const [accessFor, setAccessFor] = useState(null);
    const [openVideoId, setOpenVideoId] = useState(null);
    const [focusEditor, setFocusEditor] = useState(false);
    const editorSelect = useRef(null);
    const closeToast = useCallback(() => setToast(null), []);
    const closeDialog = useCallback(() => setDialog(null), []);

    // "Assign editor": open Overview and put focus on its editor picker
    useEffect(() => {
        if (!focusEditor || tab !== "overview" || !editorSelect.current) return;
        editorSelect.current.scrollIntoView({ block: "center", behavior: "smooth" });
        editorSelect.current.focus({ preventScroll: true });
        setFocusEditor(false);
    }, [focusEditor, tab, u]);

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
            setToast(res ? { type: "success", title: "Up to date", message: "Customer reloaded." } : { type: "error", title: "Refresh failed", message: "Couldn't reach the server." });
        } catch (err) {
            setToast({ type: "error", title: "Refresh failed", message: friendlyError(err) });
        }
    };

    // Send login uses their latest paid order (not a renewal), the same email the Payment requests page sends
    const loginOrder = u?.invoices.find((r) => r.status === "paid" && r.kind !== "renewal") || null;
    const onAccessSent = (updated, to, created, mode) => {
        setAccessFor(null);
        refreshBilling();
        setToast(
            created
                ? { type: "success", title: "Account created", message: `Login details sent to ${to}. They can sign in now.` }
                : mode === "instructions"
                  ? { type: "success", title: "Login instructions sent", message: `Emailed to ${to}. Their password didn't change.` }
                  : { type: "success", title: "Password reset", message: `New login details emailed to ${to}. Their other sessions were signed out.` }
        );
    };

    const onVideoSaved = async (message) => {
        await Promise.all([mutate(), mutateKey("/api/admin/production"), mutateKey("/api/admin/production/overview"), mutateKey("/api/admin/editors")]);
        setToast({ type: "success", message });
    };

    const openVideo = u?.videos.find((v) => v.id === openVideoId) || null;
    const dialogProps = { onClose: closeDialog, onToast: setToast };
    const tabs = u
        ? [
              { id: "overview", label: "Overview" },
              { id: "subscriptions", label: "Subscriptions & packs", count: u.subscriptions.length + u.packages.length },
              { id: "orders", label: "Orders & invoices", count: u.invoices.length },
              { id: "videos", label: "Videos", count: u.videos.length },
              { id: "files", label: "Shared files & activity", count: u.editItems.length },
          ]
        : [];
    const idPrefix = `customer-${id}`;

    return (
        <div>
            <div className="mb-5 flex items-center justify-between gap-3">
                <Link href="/admin/users" className="inline-flex items-center gap-1.5 h-9 -ml-1 px-1 rounded-md text-sm font-medium text-stone-500 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20">
                    <ArrowLeft size={16} aria-hidden="true" />
                    Clients
                </Link>
                {u && <RefreshButton onClick={refresh} spinning={isValidating} />}
            </div>

            <Panel className="p-5 sm:p-6 lg:p-8 min-w-0">
                {isLoading && !u ? (
                    <DetailSkeleton />
                ) : error?.status === 404 ? (
                    <NotFound />
                ) : error && !u ? (
                    <EmptyState icon={AlertCircle} title="Couldn't load this customer" description={friendlyError(error)} action={<RefreshButton onClick={refresh} spinning={isValidating} label="Try again" />} />
                ) : u ? (
                    <>
                        <Header u={u} now={now} loginOrder={loginOrder} onDialog={setDialog} onSendLogin={() => loginOrder && setAccessFor(loginOrder)} onAssignEditor={() => { setTab("overview"); setFocusEditor(true); }} />
                        <div className="mt-7">
                            <Tabs tabs={tabs} active={tab} onChange={setTab} label="Customer sections" idPrefix={idPrefix} />
                        </div>
                        <div key={tab} id={`${idPrefix}-panel-${tab}`} role="tabpanel" aria-labelledby={`${idPrefix}-tab-${tab}`} className="motion-enter pt-6 focus:outline-none" tabIndex={-1}>
                            {tab === "overview" && <OverviewTab u={u} now={now} onCopy={onCopy} onTab={setTab} editorSelect={editorSelect} />}
                            {tab === "subscriptions" && <SubscriptionsTab u={u} now={now} highlightSub={highlightSub} onDialog={setDialog} onToast={setToast} />}
                            {tab === "orders" && <OrdersTab key={u.id} u={u} />}
                            {tab === "videos" && <VideosTab u={u} now={now} onOpen={setOpenVideoId} />}
                            {tab === "files" && (
                                <div className="space-y-8">
                                    <EditsTab u={u} onDialog={setDialog} />
                                    <section>
                                        <SectionTitle>Activity</SectionTitle>
                                        <ActivityTab u={u} />
                                    </section>
                                </div>
                            )}
                        </div>
                    </>
                ) : null}
            </Panel>

            {dialog?.type === "renewal" && <RenewalInvoiceFlow sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "extend" && <ExtendDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "change" && <ChangePlanDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "cancel" && <CancelDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "resume" && <ResumeDialog sub={dialog.sub} {...dialogProps} />}
            {dialog?.type === "addItem" && <AddEditItemDialog user={dialog.user} {...dialogProps} />}
            {dialog?.type === "removeItem" && <RemoveEditDialog user={dialog.user} item={dialog.item} {...dialogProps} />}
            {dialog?.type === "block" && <BlockDialog user={dialog.user} {...dialogProps} />}
            {accessFor && <SendAccessModal request={accessFor} onClose={() => setAccessFor(null)} onSent={onAccessSent} />}
            {openVideo && <VideoDetail key={openVideo.id} video={openVideo} editors={editorsData?.editors || []} plan={u?.kpis.activePlan} onClose={() => setOpenVideoId(null)} onSaved={onVideoSaved} />}

            <Snackbar toast={toast} onClose={closeToast} />
        </div>
    );
}
