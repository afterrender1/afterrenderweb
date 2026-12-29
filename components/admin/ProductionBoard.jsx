"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSWRConfig } from "swr";
import { Clapperboard, Clock, AlertTriangle, Eye, Inbox, ExternalLink, Loader2, RotateCcw, Ban, Play, Send, Undo2, CheckCheck, ChevronRight } from "lucide-react";
import {
    PageTitle,
    RefreshButton,
    StatCard,
    StatGrid,
    StatGridSkeleton,
    SearchField,
    Skeleton,
    EmptyState,
    NoMatches,
    Modal,
    ModalHeader,
    ModalBody,
    ModalFooter,
    modalPanel,
    Snackbar,
    ConfirmDialog,
    api,
    friendlyError,
    selectClass,
    inputClass,
    textareaClass,
    labelClass,
    secondaryBtn,
    primaryBtn,
    dangerBtn,
    ghostBtn,
} from "./ui";
import { isCustomerKey, useActivePlans, useProduction } from "./hooks";
import { ActivePill, Collapse, usePillGroup } from "@/components/ui/motion";
import { customerHref } from "./shared";
import PlanBadge from "@/components/PlanBadge";
import { VIDEO_DOT } from "@/components/dashboard/status";
import { BOARD_COLUMNS, STATUS_META, dueText, isLate, localDate, localDateTime, toLocalInput } from "@/app/lib/videoStatus";
import { useHistory, recentMonths } from "@/components/video/useHistory";

const MONTHS = recentMonths(12);
const MODES = [
    ["sheet", "Sheet"],
    ["board", "Board"],
    ["history", "Delivered history"],
];
const OPEN = ["queued", "editing", "review", "changes"];
const SHEET_ORDER = { changes: 0, editing: 1, queued: 2, review: 3, delivered: 4 };
const sm = "!h-8 !px-3 !text-[13px]";

// Neutral bordered pill; the only color is a small muted dot (shared with the customer dashboard)
export const VideoStatus = ({ status, className = "" }) => {
    const meta = STATUS_META[status] || STATUS_META.queued;
    return (
        <span className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-full border border-stone-200 text-xs font-medium text-stone-700 whitespace-nowrap ${className}`}>
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: VIDEO_DOT[status] || VIDEO_DOT.queued }} />
            {meta.label}
        </span>
    );
};

const Tag = ({ children }) => <span className="inline-flex items-center h-5 px-1.5 rounded-md border border-stone-200 text-[11px] font-medium text-stone-600 whitespace-nowrap">{children}</span>;

// The client's name (or email) with the Active plan badge; a link to their customer page where it isn't inside a button
const ClientLabel = ({ v, plan, link = false, className = "" }) => {
    const name = v.clientName || v.clientEmail || "—";
    return (
        <span className={`inline-flex max-w-full items-center gap-1.5 min-w-0 ${className}`}>
            {link && v.clientId ? (
                <Link href={customerHref(v.clientId)} className="truncate hover:underline underline-offset-4 decoration-stone-300">
                    {name}
                </Link>
            ) : (
                <span className="truncate">{name}</span>
            )}
            {plan && <PlanBadge planName={plan.planName} size={13} />}
        </span>
    );
};

const Due = ({ v, now }) => {
    if (!OPEN.includes(v.status) || v.status === "review") return <span className="text-stone-400">{v.status === "review" ? "Delivered" : "—"}</span>;
    const late = isLate(v, now);
    return (
        <span className={`inline-flex items-center gap-1 tabular-nums ${late ? "text-red-600 font-medium" : "text-stone-600"}`} title={`Due ${localDateTime(v.dueAt)}`}>
            <Clock size={12} aria-hidden="true" />
            {dueText(v, now)}
        </span>
    );
};

/* ---------- Admin workflow (same steps as the editor's, plus "unstart" and "mark delivered") ---------- */

const runAction = (id, body) => api(`/api/admin/videos/${encodeURIComponent(id)}/action`, { method: "POST", body: JSON.stringify(body) });
const patchVideo = (id, body) => api(`/api/admin/videos/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) });
const canUndo = (v) => (v.status === "review" && v.events?.at(-1)?.type === "review") || (v.status === "editing" && !v.versions.length);

/* ---------- Sheet ---------- */

function QuickAction({ v, onOpen, onRun, busy }) {
    if (v.status === "queued" || v.status === "changes") {
        return (
            <button type="button" onClick={() => onRun(v, "start")} disabled={busy} className={`${secondaryBtn} ${sm}`}>
                {busy ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                Start
            </button>
        );
    }
    if (v.status === "editing") {
        return (
            <button type="button" onClick={() => onOpen(v.id, "deliver")} className={`${secondaryBtn} ${sm}`}>
                <Send size={13} aria-hidden="true" />
                Deliver
            </button>
        );
    }
    return (
        <button type="button" onClick={() => onOpen(v.id)} className={`${ghostBtn} ${sm}`}>
            Open
            <ChevronRight size={13} aria-hidden="true" />
        </button>
    );
}

function EditorPicker({ v, editors, onAssign, busy, className = "" }) {
    return (
        <select
            aria-label={`Editor for ${v.title}`}
            value={v.editorId || ""}
            disabled={busy || !OPEN.includes(v.status)}
            onChange={(e) => onAssign(v, e.target.value)}
            className={`${selectClass} !h-8 !text-[13px] !pl-2.5 ${v.editorId ? "" : "!text-stone-500"} ${className}`}
        >
            <option value="">Unassigned</option>
            {editors
                .filter((e) => e.active || e.id === v.editorId)
                .map((e) => (
                    <option key={e.id} value={e.id} disabled={!e.active}>
                        {e.name || e.email}
                    </option>
                ))}
        </select>
    );
}

function Sheet({ rows, now, editors, planOf, onOpen, onRun, onAssign, busyId }) {
    return (
        <>
            {/* md+: a dense table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-stone-200 bg-white">
                <table className="w-full min-w-[920px] text-sm">
                    <thead>
                        <tr className="border-b border-stone-200 text-left text-xs text-stone-500">
                            <th scope="col" className="pl-4 pr-3 h-10 font-medium">Video</th>
                            <th scope="col" className="px-3 font-medium">Client</th>
                            <th scope="col" className="px-3 font-medium w-[180px]">Editor</th>
                            <th scope="col" className="px-3 font-medium">Status</th>
                            <th scope="col" className="px-3 font-medium">Due</th>
                            <th scope="col" className="pl-3 pr-4 font-medium text-right">
                                <span className="sr-only">Action</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                        {rows.map((v) => (
                            <tr key={v.id} className="group hover:bg-stone-50/70 transition-colors">
                                <td className="pl-4 pr-3 py-2.5 max-w-[300px]">
                                    <button type="button" onClick={() => onOpen(v.id)} className="block max-w-full truncate text-left font-medium text-stone-900 hover:underline underline-offset-4 decoration-stone-300 cursor-pointer">
                                        {v.title}
                                    </button>
                                    <div className="mt-1 flex items-center gap-1.5">
                                        <Tag>{v.formatLabel}</Tag>
                                        {v.test && <Tag>$15 test</Tag>}
                                        {v.versions.length > 0 && <span className="text-[11px] text-stone-400 tabular-nums">v{v.versions.length}</span>}
                                    </div>
                                </td>
                                <td className="px-3 py-2.5 max-w-[220px]">
                                    <ClientLabel v={v} plan={planOf(v.clientId, v.clientEmail)} link className="flex text-stone-900" />
                                    <p className="truncate text-xs text-stone-500">{v.planRef?.name || "—"}</p>
                                </td>
                                <td className="px-3 py-2.5">
                                    <EditorPicker v={v} editors={editors} onAssign={onAssign} busy={busyId === v.id} />
                                </td>
                                <td className="px-3 py-2.5">
                                    <VideoStatus status={v.status} />
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap text-[13px]">
                                    <Due v={v} now={now} />
                                </td>
                                <td className="pl-3 pr-4 py-2.5 text-right">
                                    <QuickAction v={v} onOpen={onOpen} onRun={onRun} busy={busyId === v.id} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Phones: one row per video, no sideways scrolling */}
            <ul className="md:hidden divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
                {rows.map((v) => (
                    <li key={v.id} className="p-4">
                        <div className="flex items-start justify-between gap-3">
                            <button type="button" onClick={() => onOpen(v.id)} className="min-w-0 text-left cursor-pointer">
                                <p className="font-medium text-stone-900 break-words">{v.title}</p>
                                <ClientLabel v={v} plan={planOf(v.clientId, v.clientEmail)} className="mt-0.5 flex text-xs text-stone-500" />
                            </button>
                            <VideoStatus status={v.status} className="shrink-0" />
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs">
                            <Tag>{v.formatLabel}</Tag>
                            {v.test && <Tag>$15 test</Tag>}
                            <Due v={v} now={now} />
                        </div>
                        <div className="mt-3 flex items-center gap-2">
                            <EditorPicker v={v} editors={editors} onAssign={onAssign} busy={busyId === v.id} className="flex-1 min-w-0" />
                            <QuickAction v={v} onOpen={onOpen} onRun={onRun} busy={busyId === v.id} />
                        </div>
                    </li>
                ))}
            </ul>
        </>
    );
}

/* ---------- Board ---------- */

function VideoCard({ v, now, onOpen, plan }) {
    return (
        <button
            type="button"
            onClick={() => onOpen(v.id)}
            className="w-full text-left rounded-xl border border-stone-200 bg-white p-3 transition-colors duration-200 hover:border-stone-300 hover:bg-stone-50/70 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 cursor-pointer"
        >
            <p className="text-sm font-medium text-stone-900 line-clamp-2 break-words">{v.title}</p>
            <ClientLabel v={v} plan={plan} className="mt-1 flex text-xs text-stone-500" />
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                <Tag>{v.formatLabel}</Tag>
                {v.test && <Tag>$15 test</Tag>}
                {!["delivered", "cancelled"].includes(v.status) && <Due v={v} now={now} />}
                <span className={`ml-auto truncate ${v.editorName ? "text-stone-500" : "text-stone-400 italic"}`}>{v.editorName || "Unassigned"}</span>
            </div>
        </button>
    );
}

function Column({ status, videos, now, onOpen, planOf }) {
    const meta = STATUS_META[status];
    return (
        <section aria-label={meta.label} className="flex w-[78vw] max-w-[300px] sm:w-[272px] shrink-0 flex-col rounded-2xl bg-stone-50 snap-start">
            <header className="flex items-center gap-2 px-3.5 h-11">
                <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: VIDEO_DOT[status] }} />
                <h2 className="text-[13px] font-medium text-stone-700">{meta.label}</h2>
                {status === "delivered" && <span className="text-[11px] text-stone-400">last 14 days</span>}
                <span className="ml-auto text-xs tabular-nums text-stone-400">{videos.length}</span>
            </header>
            <div className="flex-1 space-y-2 px-2 pb-2 max-h-[calc(100dvh-22rem)] min-h-[120px] overflow-y-auto">
                {videos.length ? (
                    videos.map((v) => <VideoCard key={v.id} v={v} now={now} onOpen={onOpen} plan={planOf(v.clientId, v.clientEmail)} />)
                ) : (
                    <p className="rounded-xl border border-dashed border-stone-200 px-1 py-6 text-center text-xs text-stone-400">Nothing here</p>
                )}
            </div>
        </section>
    );
}

// Delivered videos, newest first, a page at a time (month and editor filters run on the server)
function HistoryTable({ history, rows, onOpen, month, planOf }) {
    if (history.loading) return <Skeleton className="h-72 w-full rounded-2xl" />;
    if (history.error && !history.videos.length) {
        return <EmptyState icon={AlertTriangle} title="Couldn't load the history" description={friendlyError(history.error)} action={<RefreshButton onClick={history.refresh} label="Try again" />} />;
    }
    if (!rows.length && !history.hasMore) {
        return <EmptyState icon={Inbox} title="No delivered videos" description={month ? "Nothing was delivered in this month for this filter." : "Approved videos (and ones left in review for 7 days) show up here."} />;
    }
    return (
        <>
            <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
                <table className="w-full min-w-[760px] text-sm">
                    <thead>
                        <tr className="border-b border-stone-200 text-left text-xs text-stone-500">
                            <th scope="col" className="px-4 h-10 font-medium">Delivered</th>
                            <th scope="col" className="px-3 font-medium">Video</th>
                            <th scope="col" className="px-3 font-medium">Client</th>
                            <th scope="col" className="px-3 font-medium">Editor</th>
                            <th scope="col" className="px-3 font-medium text-right">Versions</th>
                            <th scope="col" className="px-4 font-medium text-right">
                                <span className="sr-only">Link</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                        {rows.map((v) => (
                            <tr key={v.id} className="hover:bg-stone-50/70 transition-colors">
                                <td className="px-4 py-2.5 whitespace-nowrap text-stone-600 tabular-nums">{localDate(v.deliveredAt)}</td>
                                <td className="px-3 py-2.5">
                                    <button type="button" onClick={() => onOpen(v.id)} className="text-left font-medium text-stone-900 hover:underline underline-offset-4 decoration-stone-300 cursor-pointer break-words">
                                        {v.title}
                                    </button>
                                    <p className="text-xs text-stone-500">
                                        {v.formatLabel}
                                        {v.test ? ` · $15 test${v.refund ? ` · ${v.refund === "refunded" ? "refunded" : "refund requested"}` : ""}` : ""}
                                    </p>
                                </td>
                                <td className="px-3 py-2.5">
                                    <ClientLabel v={v} plan={planOf(v.clientId, v.clientEmail)} link className="flex text-stone-900" />
                                    {v.clientName && <p className="text-xs text-stone-500">{v.clientEmail}</p>}
                                </td>
                                <td className={`px-3 py-2.5 ${v.editorName ? "text-stone-700" : "text-stone-400 italic"}`}>{v.editorName || "Unassigned"}</td>
                                <td className="px-3 py-2.5 text-right tabular-nums text-stone-600">{v.versions.length}</td>
                                <td className="px-4 py-2.5 text-right">
                                    {v.deliveryLink && (
                                        <a href={v.deliveryLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-stone-700 hover:text-stone-900 hover:underline underline-offset-4">
                                            Open <ExternalLink size={13} aria-hidden="true" />
                                        </a>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {!rows.length && <p className="px-4 py-6 text-center text-sm text-stone-500">No matches on the pages loaded so far.</p>}
            </div>
            {(history.hasMore || history.error) && (
                <div className="mt-4 flex flex-col items-center gap-2">
                    {history.error && (
                        <p role="alert" className="text-sm text-red-600">
                            Couldn&apos;t load more. Try again.
                        </p>
                    )}
                    {history.hasMore && (
                        <button type="button" onClick={history.loadMore} disabled={history.loadingMore} className={secondaryBtn}>
                            {history.loadingMore && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                            {history.loadingMore ? "Loading…" : "Load more"}
                        </button>
                    )}
                </div>
            )}
        </>
    );
}

/* ---------- Video detail (also on admin → Clients → customer page) ---------- */

const LinkRow = ({ label, href }) =>
    href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 px-3 h-10 text-sm text-stone-700 transition-colors hover:bg-stone-50 hover:border-stone-300 min-w-0">
            <span className="min-w-0 truncate font-medium">
                {label}
            </span>
            <ExternalLink size={14} className="shrink-0 text-stone-400" aria-hidden="true" />
        </a>
    ) : null;

const SectionTitle = ({ children, action }) => (
    <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="text-xs font-medium text-stone-500">{children}</h3>
        {action}
    </div>
);

const Fact = ({ label, children }) => (
    <div className="min-w-0">
        <p className="text-xs text-stone-500">{label}</p>
        <div className="mt-0.5 text-sm text-stone-900 break-words">{children}</div>
    </div>
);

// Start, deliver (link + note), undo and mark delivered: the editor's own steps, run by the admin
function WorkPanel({ video, startDeliver, onDone, onError }) {
    const [showDeliver, setShowDeliver] = useState(startDeliver && ["queued", "editing", "changes"].includes(video.status));
    const [link, setLink] = useState("");
    const [note, setNote] = useState("");
    const [linkError, setLinkError] = useState("");
    const [busy, setBusy] = useState("");
    const status = video.status;
    const canStart = status === "queued" || status === "changes";
    const canDeliver = ["queued", "editing", "changes"].includes(status);

    const run = async (action, extra = {}, message) => {
        setBusy(action);
        onError("");
        try {
            await runAction(video.id, { action, ...extra });
            if (action === "deliver") {
                setLink("");
                setNote("");
                setShowDeliver(false);
            }
            await onDone(message);
        } catch (err) {
            if (action === "deliver" && err.status === 400) setLinkError(friendlyError(err));
            else onError(friendlyError(err, "Couldn't update the video."));
        } finally {
            setBusy("");
        }
    };

    const deliver = (e) => {
        e.preventDefault();
        const value = link.trim();
        if (!/^https?:\/\/\S+$/i.test(value)) return setLinkError("Paste a full link starting with https://");
        setLinkError("");
        run("deliver", { link: value, note }, `Version ${video.versions.length + 1} sent to the client for review.`);
    };

    if (!OPEN.includes(status)) return null;
    return (
        <section aria-label="Work on this video">
            <SectionTitle>Work on this video{video.editorName ? "" : " · no editor assigned"}</SectionTitle>
            <div className="flex flex-wrap gap-2 [&>button]:flex-1 sm:[&>button]:flex-none">
                {canStart && (
                    <button type="button" onClick={() => run("start", {}, "Editing started.")} disabled={Boolean(busy)} className={primaryBtn}>
                        {busy === "start" ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
                        {status === "changes" ? "Start changes" : "Start editing"}
                    </button>
                )}
                {canDeliver && (
                    <button type="button" onClick={() => setShowDeliver((x) => !x)} disabled={Boolean(busy)} aria-expanded={showDeliver} className={canStart ? secondaryBtn : primaryBtn}>
                        <Send size={15} aria-hidden="true" />
                        Deliver video
                    </button>
                )}
                {status === "review" && (
                    <button type="button" onClick={() => run("complete", {}, "Marked as delivered.")} disabled={Boolean(busy)} className={primaryBtn}>
                        {busy === "complete" ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <CheckCheck size={15} aria-hidden="true" />}
                        Mark delivered
                    </button>
                )}
                {canUndo(video) && (
                    <button
                        type="button"
                        onClick={() => run("undo", {}, status === "review" ? "Delivery undone. The client no longer sees it." : "Moved back to the queue.")}
                        disabled={Boolean(busy)}
                        className={secondaryBtn}
                    >
                        {busy === "undo" ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Undo2 size={15} aria-hidden="true" />}
                        {status === "review" ? "Undo delivery" : "Undo start"}
                    </button>
                )}
            </div>
            {status === "review" && <p className="mt-2 text-xs text-stone-500">Waiting on the client. Undo works until they approve or ask for changes.</p>}

            <Collapse open={showDeliver && canDeliver}>
                <form onSubmit={deliver} noValidate className="mt-3 space-y-3 rounded-xl bg-stone-50 p-3.5">
                    <div>
                        <label htmlFor={`deliver-link-${video.id}`} className={labelClass}>
                            Video link
                        </label>
                        <input
                            id={`deliver-link-${video.id}`}
                            type="url"
                            inputMode="url"
                            value={link}
                            onChange={(e) => {
                                setLink(e.target.value);
                                if (linkError) setLinkError("");
                            }}
                            placeholder="https://"
                            className={inputClass}
                            aria-invalid={Boolean(linkError) || undefined}
                            aria-describedby={linkError ? `deliver-link-error-${video.id}` : undefined}
                            disabled={Boolean(busy)}
                        />
                        {linkError && (
                            <p id={`deliver-link-error-${video.id}`} className="mt-1.5 text-xs text-red-600">
                                {linkError}
                            </p>
                        )}
                    </div>
                    <div>
                        <label htmlFor={`deliver-note-${video.id}`} className={labelClass}>
                            Note for the client <span className="font-normal text-stone-400">(optional)</span>
                        </label>
                        <textarea id={`deliver-note-${video.id}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} rows={2} className={`${textareaClass} !min-h-[64px]`} disabled={Boolean(busy)} />
                    </div>
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <button type="button" onClick={() => setShowDeliver(false)} disabled={Boolean(busy)} className={ghostBtn}>
                            Cancel
                        </button>
                        <button type="submit" disabled={Boolean(busy) || !link.trim()} className={primaryBtn}>
                            {busy === "deliver" ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
                            Send for review
                        </button>
                    </div>
                    <p className="text-[11px] text-stone-500">The client gets an email with the link. {video.test ? "A $15 test edit's 3-day refund window starts at its first delivery." : ""}</p>
                </form>
            </Collapse>
        </section>
    );
}

export function VideoDetail({ video, editors, onClose, onSaved, plan = null, startDeliver = false }) {
    const [editorId, setEditorId] = useState(video.editorId || "");
    const [due, setDue] = useState(toLocalInput(video.dueAt));
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");
    const [confirmCancel, setConfirmCancel] = useState(false);
    const open = OPEN.includes(video.status);
    const changed = (editorId || "") !== (video.editorId || "") || due !== toLocalInput(video.dueAt);

    const send = async (body, kind) => {
        setBusy(kind);
        setError("");
        try {
            await patchVideo(video.id, body);
            await onSaved(kind === "save" ? "Video updated." : kind === "cancel" ? "Video cancelled." : "Video restored.");
            if (kind !== "save") onClose();
        } catch (err) {
            setError(friendlyError(err, "Couldn't update the video."));
        } finally {
            setBusy("");
            setConfirmCancel(false);
        }
    };

    const save = () => {
        const body = {};
        if ((editorId || "") !== (video.editorId || "")) body.editorId = editorId || null;
        if (due !== toLocalInput(video.dueAt)) body.dueAt = new Date(due).toISOString();
        return send(body, "save");
    };

    const packNote = video.planRef?.kind === "package" ? (video.counted ? "Counted on the pack" : "Not counted yet") : "";

    return (
        <Modal onClose={() => !busy && onClose()} className="sm:max-w-2xl">
            <div className={modalPanel}>
                <ModalHeader title={video.title} onClose={onClose} disabled={Boolean(busy)}>
                    <span className="hidden sm:block">
                        <VideoStatus status={video.status} />
                    </span>
                </ModalHeader>
                <ModalBody className="space-y-6">
                    <VideoStatus status={video.status} className="sm:hidden" />

                    <section aria-label="Client and plan" className="grid grid-cols-2 gap-x-6 gap-y-4">
                        <Fact label="Client">
                            <ClientLabel v={{ ...video, clientEmail: video.clientName ? video.clientEmail : "" }} plan={plan} link className="flex font-medium" />
                            <span className="block truncate text-xs text-stone-500">{video.clientEmail}</span>
                        </Fact>
                        <Fact label="Plan">
                            <span className="font-medium">{video.planRef?.name || "—"}</span>
                            <span className="block text-xs text-stone-500">
                                {[video.formatLabel, packNote, video.test ? `1 revision${video.refund ? ` · ${video.refund === "refunded" ? "refunded" : "refund requested"}` : ""}` : ""].filter(Boolean).join(" · ")}
                            </span>
                        </Fact>
                        <Fact label="Requested">
                            <span className="tabular-nums">{localDateTime(video.createdAt)}</span>
                        </Fact>
                        <Fact label="Due">
                            <span className={`tabular-nums ${isLate(video) ? "text-red-600 font-medium" : ""}`}>{localDateTime(video.dueAt)}</span>
                            {video.test && video.refundUntil && <span className="block text-xs text-stone-500 tabular-nums">Refund window until {localDateTime(video.refundUntil)}</span>}
                        </Fact>
                    </section>

                    {video.brief && (
                        <section aria-label="Brief">
                            <SectionTitle>Brief</SectionTitle>
                            <p className="text-sm leading-relaxed text-stone-700 whitespace-pre-line break-words">{video.brief}</p>
                        </section>
                    )}

                    <section aria-label="Links">
                        <SectionTitle>Footage &amp; versions</SectionTitle>
                        <div className="grid gap-2 sm:grid-cols-2">
                            <LinkRow label="Footage" href={video.footageLink} />
                            <LinkRow label="Reference" href={video.referenceLink} />
                        </div>
                        {video.versions.length > 0 && (
                            <ol className="mt-2 divide-y divide-stone-100 rounded-xl border border-stone-200">
                                {[...video.versions].reverse().map((x, i, all) => (
                                    <li key={all.length - i} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                                        <span className="mt-px inline-flex h-5 min-w-7 shrink-0 items-center justify-center rounded-md border border-stone-200 px-1 text-[11px] font-medium tabular-nums text-stone-600">v{all.length - i}</span>
                                        <div className="min-w-0 flex-1">
                                            <a href={x.link} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 font-medium text-stone-800 hover:underline underline-offset-4 decoration-stone-300">
                                                <span className="truncate">{x.link}</span>
                                                <ExternalLink size={12} className="shrink-0 text-stone-400" aria-hidden="true" />
                                            </a>
                                            {x.note && <p className="mt-0.5 text-xs text-stone-500 whitespace-pre-line break-words">{x.note}</p>}
                                        </div>
                                        <span className="shrink-0 text-xs text-stone-400 tabular-nums">{localDateTime(x.at)}</span>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </section>

                    {video.changeRequests.length > 0 && (
                        <section aria-label="Change requests">
                            <SectionTitle>Change requests ({video.changeRequests.length})</SectionTitle>
                            <ul className="space-y-2.5">
                                {video.changeRequests.map((c, i) => (
                                    <li key={i} className="border-l-2 border-stone-200 pl-3 text-sm">
                                        <p className="text-xs text-stone-400 tabular-nums">{localDateTime(c.at)}</p>
                                        <p className="text-stone-700 whitespace-pre-line break-words">{c.note}</p>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    <WorkPanel video={video} startDeliver={startDeliver} onDone={(m) => onSaved(m)} onError={setError} />

                    {open && (
                        <section aria-label="Editor and due date">
                            <SectionTitle>Editor &amp; due date</SectionTitle>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label htmlFor="video-editor" className={labelClass}>
                                        Editor
                                    </label>
                                    <select id="video-editor" value={editorId} onChange={(e) => setEditorId(e.target.value)} className={selectClass} disabled={Boolean(busy)}>
                                        <option value="">Unassigned</option>
                                        {editors
                                            .filter((e) => e.active || e.id === video.editorId)
                                            .map((e) => (
                                                <option key={e.id} value={e.id} disabled={!e.active}>
                                                    {e.name || e.email}
                                                </option>
                                            ))}
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="video-due" className={labelClass}>
                                        Due (your time)
                                    </label>
                                    <input id="video-due" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className={inputClass} disabled={Boolean(busy)} />
                                </div>
                            </div>
                        </section>
                    )}

                    <section aria-label="History">
                        <SectionTitle>History</SectionTitle>
                        <ol className="space-y-1.5">
                            {[...video.events].reverse().map((e, i) => (
                                <li key={i} className="flex gap-3 text-sm">
                                    <span className="w-28 sm:w-32 shrink-0 text-xs text-stone-400 tabular-nums pt-0.5">{localDateTime(e.at)}</span>
                                    <span className="min-w-0 text-stone-700 break-words">{e.text}</span>
                                </li>
                            ))}
                        </ol>
                    </section>

                    {error && (
                        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                            {error}
                        </p>
                    )}
                </ModalBody>
                <ModalFooter>
                    {open && (
                        <button type="button" onClick={() => setConfirmCancel(true)} disabled={Boolean(busy)} className={`${dangerBtn} sm:mr-auto`}>
                            <Ban size={15} aria-hidden="true" />
                            Cancel video
                        </button>
                    )}
                    {video.status === "cancelled" && (
                        <button type="button" onClick={() => send({ status: "queued" }, "restore")} disabled={Boolean(busy)} className={`${secondaryBtn} sm:mr-auto`}>
                            {busy === "restore" ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <RotateCcw size={15} aria-hidden="true" />}
                            Restore
                        </button>
                    )}
                    <button type="button" onClick={onClose} disabled={Boolean(busy)} className={secondaryBtn}>
                        Close
                    </button>
                    {open && (
                        <button type="button" onClick={save} disabled={!changed || Boolean(busy) || !due} className={primaryBtn}>
                            {busy === "save" && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                            Save changes
                        </button>
                    )}
                </ModalFooter>
            </div>
            {confirmCancel && (
                <ConfirmDialog
                    title="Cancel this video?"
                    tone="danger"
                    icon={Ban}
                    confirmLabel="Cancel video"
                    busyLabel="Cancelling…"
                    busy={busy === "cancel"}
                    onConfirm={() => send({ status: "cancelled" }, "cancel")}
                    onClose={() => setConfirmCancel(false)}
                >
                    <p>
                        &ldquo;{video.title}&rdquo; leaves the board and the editor&apos;s sheet.{video.counted ? " Its slot on the pack is given back." : ""} You can restore it from the cancelled list.
                    </p>
                </ConfirmDialog>
            )}
        </Modal>
    );
}

// Admin → Production: every video across clients as a sheet or a board, with the same steps an editor has
export default function ProductionBoard() {
    const { data, error, isLoading, isValidating, mutate } = useProduction();
    const { mutate: mutateKey } = useSWRConfig();
    const [query, setQuery] = useState("");
    const [editor, setEditor] = useState("all");
    const [lateOnly, setLateOnly] = useState(false);
    const [mode, setMode] = useState("sheet");
    const [month, setMonth] = useState("");
    const [openId, setOpenId] = useState(null);
    const [startDeliver, setStartDeliver] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const [toast, setToast] = useState(null);
    const [now] = useState(() => Date.now());

    const videos = useMemo(() => data?.videos || [], [data]);
    const editors = data?.editors || [];
    const planOf = useActivePlans();
    const modeGroup = usePillGroup();

    // Delivered history: month and editor filters run on the server, the search runs on the rows loaded so far
    const historyParams = new URLSearchParams();
    if (month) historyParams.set("month", month);
    if (editor !== "all") historyParams.set("editor", editor);
    const history = useHistory(mode === "history" ? `/api/admin/production/history${historyParams.size ? `?${historyParams}` : ""}` : null);
    const historyRows = useMemo(() => {
        const q = query.trim().toLowerCase();
        return history.videos.filter((v) => !q || [v.title, v.clientName, v.clientEmail, v.editorName].some((s) => String(s || "").toLowerCase().includes(q)));
    }, [history.videos, query]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return videos.filter((v) => {
            if (v.status === "cancelled") return false;
            if (editor === "none" ? v.editorId : editor !== "all" && v.editorId !== editor) return false;
            if (lateOnly && !isLate(v, now)) return false;
            return !q || [v.title, v.clientName, v.clientEmail, v.editorName].some((s) => String(s || "").toLowerCase().includes(q));
        });
    }, [videos, query, editor, lateOnly, now]);

    // Sheet: open work only, what needs hands first (changes, editing, queued, review), soonest due first
    const sheetRows = useMemo(
        () => filtered.filter((v) => OPEN.includes(v.status)).sort((a, b) => SHEET_ORDER[a.status] - SHEET_ORDER[b.status] || new Date(a.dueAt) - new Date(b.dueAt)),
        [filtered]
    );

    const byStatus = useMemo(() => {
        const map = Object.fromEntries(BOARD_COLUMNS.map((s) => [s, []]));
        for (const v of filtered) map[v.status]?.push(v);
        // Working columns: soonest due first; review / delivered: newest first
        for (const s of ["queued", "editing", "changes"]) map[s].sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
        map.review.sort((a, b) => new Date(b.reviewAt || 0) - new Date(a.reviewAt || 0));
        map.delivered = map.delivered.sort((a, b) => new Date(b.deliveredAt || 0) - new Date(a.deliveredAt || 0)).slice(0, 60);
        return map;
    }, [filtered]);

    const stats = useMemo(() => {
        const working = videos.filter((v) => ["queued", "editing", "changes"].includes(v.status));
        return {
            open: videos.filter((v) => OPEN.includes(v.status)).length,
            review: videos.filter((v) => v.status === "review").length,
            soon: working.filter((v) => new Date(v.dueAt) - now <= 86400000 && new Date(v.dueAt) >= now).length,
            late: working.filter((v) => isLate(v, now)).length,
            unassigned: working.filter((v) => !v.editorId).length,
        };
    }, [videos, now]);

    const cancelled = videos.filter((v) => v.status === "cancelled");
    const current = videos.find((v) => v.id === openId) || history.videos.find((v) => v.id === openId) || null;

    // Production, history, KPIs, editors' loads and any open customer page all refresh after a change
    const refreshAll = () =>
        Promise.all([mutate(), mode === "history" && history.refresh(), mutateKey("/api/admin/production/overview"), mutateKey("/api/admin/editors"), mutateKey((key) => isCustomerKey(key))]);
    const onSaved = async (message) => {
        await refreshAll();
        setToast({ type: "success", message });
    };

    const openVideo = (id, action) => {
        setStartDeliver(action === "deliver");
        setOpenId(id);
    };

    const quickRun = async (v, action) => {
        setBusyId(v.id);
        try {
            await runAction(v.id, { action });
            await onSaved(`Editing started on “${v.title}”.`);
        } catch (err) {
            setToast({ type: "error", message: friendlyError(err) });
            mutate();
        } finally {
            setBusyId(null);
        }
    };

    const assign = async (v, editorId) => {
        setBusyId(v.id);
        // Instant: the row shows the new editor while the change saves
        const name = editors.find((e) => e.id === editorId)?.name || "";
        mutate((d) => d && { ...d, videos: d.videos.map((x) => (x.id === v.id ? { ...x, editorId: editorId || null, editorName: name } : x)) }, { revalidate: false });
        try {
            await patchVideo(v.id, { editorId: editorId || null });
            await onSaved(editorId ? `Assigned to ${name || "the editor"}.` : "Editor removed.");
        } catch (err) {
            setToast({ type: "error", message: friendlyError(err) });
            mutate();
        } finally {
            setBusyId(null);
        }
    };

    return (
        <>
            <PageTitle
                title="Production"
                description="Every video across clients. Times are in your local time zone."
                actions={<RefreshButton onClick={() => Promise.all([mutate(), mode === "history" && history.refresh()])} spinning={isValidating} />}
            />

            {isLoading && !data ? (
                <>
                    <StatGridSkeleton />
                    <Skeleton className="mb-4 h-9 w-72 rounded-xl" />
                    <Skeleton className="h-96 w-full rounded-2xl" />
                </>
            ) : error && !data ? (
                <EmptyState icon={AlertTriangle} title="Couldn't load production" description={friendlyError(error)} action={<RefreshButton onClick={() => mutate()} spinning={isValidating} label="Try again" />} />
            ) : (
                <>
                    <StatGrid>
                        <StatCard icon={Clapperboard} label="In progress" value={stats.open} note={stats.unassigned ? `${stats.unassigned} waiting for an editor` : "All assigned"} />
                        <StatCard icon={Eye} label="In review" value={stats.review} note="Waiting on the client" />
                        <StatCard icon={Clock} label="Due in 24h" value={stats.soon} />
                        <StatCard icon={AlertTriangle} label="Running late" value={stats.late} active={lateOnly} onClick={() => setLateOnly((x) => !x)} note={lateOnly ? "Showing late only" : "Click to filter"} />
                    </StatGrid>

                    <div className="mb-3 inline-flex max-w-full overflow-x-auto no-scrollbar rounded-xl bg-stone-100 p-1" role="group" aria-label="View">
                        {MODES.map(([id, label]) => (
                            <button
                                key={id}
                                type="button"
                                aria-pressed={mode === id}
                                onClick={() => setMode(id)}
                                className={`relative isolate shrink-0 h-7 px-3 rounded-lg text-[13px] font-medium cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 ${
                                    mode === id ? "text-stone-900" : "text-stone-500 hover:text-stone-900"
                                }`}
                            >
                                {mode === id && <ActivePill layoutId={modeGroup} className="absolute inset-0 -z-10 rounded-lg bg-stone-200 ring-1 ring-inset ring-white/[0.06]" />}
                                {label}
                            </button>
                        ))}
                    </div>

                    {videos.length === 0 && mode !== "history" ? (
                        <EmptyState icon={Inbox} title="No open video requests" description="When a client sends a request from their dashboard, it lands here and with their editor. Older delivered videos are under Delivered history." />
                    ) : (
                        <>
                            <div className="mb-4 flex flex-col gap-2 sm:flex-row">
                                <div className="flex-1 sm:max-w-sm">
                                    <SearchField value={query} onChange={setQuery} placeholder="Search video, client or editor" label="Search videos" />
                                </div>
                                <label htmlFor="board-editor" className="sr-only">
                                    Filter by editor
                                </label>
                                <select id="board-editor" value={editor} onChange={(e) => setEditor(e.target.value)} className={`${selectClass} sm:w-56`}>
                                    <option value="all">All editors</option>
                                    <option value="none">Unassigned</option>
                                    {editors.map((e) => (
                                        <option key={e.id} value={e.id}>
                                            {e.name || e.email}
                                            {e.active ? "" : " (deactivated)"}
                                        </option>
                                    ))}
                                </select>
                                {mode === "history" && (
                                    <>
                                        <label htmlFor="history-month" className="sr-only">
                                            Delivered in
                                        </label>
                                        <select id="history-month" value={month} onChange={(e) => setMonth(e.target.value)} className={`${selectClass} sm:w-48`}>
                                            <option value="">All months</option>
                                            {MONTHS.map((m) => (
                                                <option key={m.value} value={m.value}>
                                                    {m.label}
                                                </option>
                                            ))}
                                        </select>
                                    </>
                                )}
                            </div>

                            {mode === "history" ? (
                                <HistoryTable history={history} rows={historyRows} onOpen={openVideo} month={month} planOf={planOf} />
                            ) : (mode === "sheet" ? sheetRows : filtered).length ? (
                                mode === "sheet" ? (
                                    <Sheet rows={sheetRows} now={now} editors={editors} planOf={planOf} onOpen={openVideo} onRun={quickRun} onAssign={assign} busyId={busyId} />
                                ) : (
                                    <div className="-mx-4 sm:-mx-6 lg:-mx-10 px-4 sm:px-6 lg:px-10 flex gap-3 overflow-x-auto pb-3 snap-x [scrollbar-width:thin]">
                                        {BOARD_COLUMNS.map((s) => (
                                            <Column key={s} status={s} videos={byStatus[s]} now={now} onOpen={openVideo} planOf={planOf} />
                                        ))}
                                    </div>
                                )
                            ) : (
                                <NoMatches
                                    hint={mode === "sheet" && filtered.length ? "No open work for this filter. Delivered videos are on the Board and in history." : "Try another search or editor."}
                                    onClear={() => {
                                        setQuery("");
                                        setEditor("all");
                                        setLateOnly(false);
                                    }}
                                />
                            )}

                            {mode !== "history" && cancelled.length > 0 && (
                                <details className="group mt-6 rounded-2xl border border-stone-200 bg-white">
                                    <summary className="cursor-pointer list-none px-4 h-11 flex items-center gap-2 text-sm font-medium text-stone-700 [&::-webkit-details-marker]:hidden">
                                        <ChevronRight size={15} className="text-stone-400 transition-transform duration-200 group-open:rotate-90" aria-hidden="true" />
                                        Cancelled in the last 30 days <span className="tabular-nums text-stone-400">{cancelled.length}</span>
                                    </summary>
                                    <ul className="divide-y divide-stone-100 border-t border-stone-100">
                                        {cancelled.map((v) => (
                                            <li key={v.id}>
                                                <button type="button" onClick={() => openVideo(v.id)} className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-stone-50/70 cursor-pointer">
                                                    <span className="min-w-0 truncate text-stone-900">{v.title}</span>
                                                    <ClientLabel v={v} plan={planOf(v.clientId, v.clientEmail)} className="shrink-0 text-xs text-stone-500" />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </details>
                            )}
                        </>
                    )}
                </>
            )}

            {current && (
                <VideoDetail
                    key={current.id}
                    video={current}
                    editors={editors}
                    plan={planOf(current.clientId, current.clientEmail)}
                    startDeliver={startDeliver}
                    onClose={() => {
                        setOpenId(null);
                        setStartDeliver(false);
                    }}
                    onSaved={onSaved}
                />
            )}
            <Snackbar toast={toast} onClose={() => setToast(null)} />
        </>
    );
}
