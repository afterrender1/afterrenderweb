"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSWRConfig } from "swr";
import { Clapperboard, Clock, AlertTriangle, Eye, Inbox, ExternalLink, Loader2, RotateCcw, Ban } from "lucide-react";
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
    Block,
    Snackbar,
    api,
    friendlyError,
    selectClass,
    inputClass,
    labelClass,
    secondaryBtn,
    primaryBtn,
    dangerBtn,
} from "./ui";
import { useActivePlans, useProduction } from "./hooks";
import { ActivePill, usePillGroup } from "@/components/ui/motion";
import { customerHref } from "./shared";
import PlanBadge from "@/components/PlanBadge";
import { BOARD_COLUMNS, STATUS_META, dueText, isLate, localDate, localDateTime, toLocalInput } from "@/app/lib/videoStatus";
import { useHistory, recentMonths } from "@/components/video/useHistory";

const KEY = "/api/admin/production";
const MONTHS = recentMonths(12);
const MODES = [
    ["board", "Board"],
    ["history", "Delivered history"],
];

const Status = ({ status }) => {
    const meta = STATUS_META[status] || STATUS_META.queued;
    return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600">
            <span aria-hidden="true" className={`size-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
        </span>
    );
};

// The client's name (or email) with the Active plan badge; a link to their customer page where it isn't inside a button
const ClientLabel = ({ v, plan, link = false, className = "" }) => {
    const name = v.clientName || v.clientEmail || "—";
    return (
        <span className={`inline-flex max-w-full items-center gap-1.5 min-w-0 ${className}`}>
            {link && v.clientId ? (
                <Link href={customerHref(v.clientId)} className="truncate hover:underline underline-offset-2">
                    {name}
                </Link>
            ) : (
                <span className="truncate">{name}</span>
            )}
            {plan && <PlanBadge planName={plan.planName} size={13} />}
        </span>
    );
};

// $15 test edit (one short video, 1 revision): the admin picks its editor
const TestBadge = () => <span className="rounded-md bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">TEST $15</span>;

function VideoCard({ v, now, onOpen, plan }) {
    const late = isLate(v, now);
    return (
        <button
            type="button"
            onClick={() => onOpen(v.id)}
            className="w-full text-left rounded-xl border border-stone-200 bg-white p-3 transition-colors hover:border-stone-300 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 cursor-pointer"
        >
            <p className="text-sm font-semibold text-stone-900 line-clamp-2 break-words">{v.title}</p>
            <ClientLabel v={v} plan={plan} className="mt-1 flex text-xs text-stone-500" />
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                <span className="rounded-md bg-stone-100 px-1.5 py-0.5 font-medium text-stone-600">{v.formatLabel}</span>
                {v.test && <TestBadge />}
                {!["delivered", "cancelled"].includes(v.status) && (
                    <span className={`inline-flex items-center gap-1 font-medium ${late ? "text-red-600" : "text-stone-500"}`} title={`Due ${localDateTime(v.dueAt)}`}>
                        <Clock size={11} aria-hidden="true" />
                        {v.status === "review" ? "Delivered" : dueText(v, now)}
                    </span>
                )}
                <span className={`ml-auto truncate font-medium ${v.editorName ? "text-stone-500" : "text-amber-700"}`}>{v.editorName || "Unassigned"}</span>
            </div>
        </button>
    );
}

function Column({ status, videos, now, onOpen, planOf }) {
    const meta = STATUS_META[status];
    return (
        <section aria-label={meta.label} className="flex w-[78vw] max-w-[300px] sm:w-[280px] shrink-0 flex-col rounded-2xl border border-stone-200 bg-stone-50 snap-start">
            <header className="flex items-center gap-2 px-3.5 h-11 border-b border-stone-200">
                <span aria-hidden="true" className={`size-2 rounded-full ${meta.dot}`} />
                <h2 className="text-sm font-semibold text-stone-900">{meta.label}</h2>
                {status === "delivered" && <span className="text-[11px] text-stone-400">last 14 days</span>}
                <span className="ml-auto text-xs tabular-nums text-stone-500">{videos.length}</span>
            </header>
            <div className="flex-1 space-y-2 p-2.5 max-h-[calc(100dvh-22rem)] min-h-[120px] overflow-y-auto">
                {videos.length ? videos.map((v) => <VideoCard key={v.id} v={v} now={now} onOpen={onOpen} plan={planOf(v.clientId, v.clientEmail)} />) : <p className="px-1 py-6 text-center text-xs text-stone-400">Nothing here</p>}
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
                        <tr className="border-b border-stone-200 text-left text-xs font-medium text-stone-500">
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
                            <tr key={v.id} className="hover:bg-stone-50">
                                <td className="px-4 py-2.5 whitespace-nowrap text-stone-600">{localDate(v.deliveredAt)}</td>
                                <td className="px-3 py-2.5">
                                    <button type="button" onClick={() => onOpen(v.id)} className="text-left font-semibold text-stone-900 hover:underline cursor-pointer break-words">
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
                                <td className={`px-3 py-2.5 ${v.editorName ? "text-stone-700" : "text-amber-700"}`}>{v.editorName || "Unassigned"}</td>
                                <td className="px-3 py-2.5 text-right tabular-nums text-stone-600">{v.versions.length}</td>
                                <td className="px-4 py-2.5 text-right">
                                    {v.deliveryLink && (
                                        <a href={v.deliveryLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-stone-700 hover:text-stone-900 hover:underline">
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

const LinkRow = ({ label, href }) =>
    href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 px-3 h-10 text-sm text-stone-700 hover:bg-stone-50">
            <span className="font-medium">{label}</span>
            <ExternalLink size={14} className="shrink-0 text-stone-400" aria-hidden="true" />
        </a>
    ) : null;

// Also used on admin → Clients → customer page (Videos tab)
export function VideoDetail({ video, editors, onClose, onSaved, plan = null }) {
    const [editorId, setEditorId] = useState(video.editorId || "");
    const [due, setDue] = useState(toLocalInput(video.dueAt));
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");
    const open = ["queued", "editing", "review", "changes"].includes(video.status);
    const changed = (editorId || "") !== (video.editorId || "") || due !== toLocalInput(video.dueAt);

    const send = async (body, kind) => {
        setBusy(kind);
        setError("");
        try {
            await api(`/api/admin/videos/${video.id}`, { method: "PATCH", body: JSON.stringify(body) });
            await onSaved(kind === "save" ? "Video updated." : kind === "cancel" ? "Video cancelled." : "Video restored.");
            if (kind !== "save") onClose();
        } catch (err) {
            setError(friendlyError(err, "Couldn't update the video."));
        } finally {
            setBusy("");
        }
    };

    const save = () => {
        const body = {};
        if ((editorId || "") !== (video.editorId || "")) body.editorId = editorId || null;
        if (due !== toLocalInput(video.dueAt)) body.dueAt = new Date(due).toISOString();
        return send(body, "save");
    };

    return (
        <Modal onClose={() => !busy && onClose()} className="sm:max-w-2xl">
            <div className={modalPanel}>
                <ModalHeader title={video.title} onClose={onClose} disabled={Boolean(busy)}>
                    <Status status={video.status} />
                </ModalHeader>
                <ModalBody className="space-y-4">
                    <div className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                        <p className="text-stone-500">
                            Client <ClientLabel v={{ ...video, clientEmail: video.clientName ? video.clientEmail : "" }} plan={plan} link className="flex font-medium text-stone-900 break-words" />
                            <span className="block text-stone-500 break-all">{video.clientEmail}</span>
                        </p>
                        <p className="text-stone-500">
                            Plan <span className="block font-medium text-stone-900">{video.planRef?.name || "—"}</span>
                            <span className="block">
                                {video.formatLabel}
                                {video.planRef?.kind === "package" ? (video.counted ? " · counted on the package" : " · not counted yet") : ""}
                                {video.test ? ` · 1 revision${video.refund ? ` · ${video.refund === "refunded" ? "refunded" : "refund requested"}` : ""}` : ""}
                            </span>
                        </p>
                        <p className="text-stone-500">
                            Requested <span className="block font-medium text-stone-900">{localDateTime(video.createdAt)}</span>
                        </p>
                        <p className="text-stone-500">
                            Due <span className={`block font-medium ${isLate(video) ? "text-red-600" : "text-stone-900"}`}>{localDateTime(video.dueAt)}</span>
                        </p>
                    </div>

                    {video.brief && (
                        <Block title="Brief">
                            <p className="text-sm text-stone-700 whitespace-pre-line break-words">{video.brief}</p>
                        </Block>
                    )}

                    <div className="grid gap-2 sm:grid-cols-2">
                        <LinkRow label="Footage" href={video.footageLink} />
                        <LinkRow label="Reference" href={video.referenceLink} />
                        {video.versions.map((x, i) => (
                            <LinkRow key={i} label={`Version ${i + 1} · ${localDateTime(x.at)}`} href={x.link} />
                        ))}
                    </div>

                    {video.changeRequests.length > 0 && (
                        <Block title={`Change requests (${video.changeRequests.length})`}>
                            <ul className="space-y-2.5">
                                {video.changeRequests.map((c, i) => (
                                    <li key={i} className="text-sm">
                                        <p className="text-xs text-stone-400">{localDateTime(c.at)}</p>
                                        <p className="text-stone-700 whitespace-pre-line break-words">{c.note}</p>
                                    </li>
                                ))}
                            </ul>
                        </Block>
                    )}

                    {open && (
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
                    )}

                    <Block title="History">
                        <ol className="space-y-1.5">
                            {[...video.events].reverse().map((e, i) => (
                                <li key={i} className="flex gap-3 text-sm">
                                    <span className="w-32 shrink-0 text-xs text-stone-400 tabular-nums pt-0.5">{localDateTime(e.at)}</span>
                                    <span className="text-stone-700">{e.text}</span>
                                </li>
                            ))}
                        </ol>
                    </Block>

                    {error && (
                        <p role="alert" className="text-sm text-red-600">
                            {error}
                        </p>
                    )}
                </ModalBody>
                <ModalFooter>
                    {open && (
                        <button type="button" onClick={() => send({ status: "cancelled" }, "cancel")} disabled={Boolean(busy)} className={`${dangerBtn} sm:mr-auto`}>
                            {busy === "cancel" ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Ban size={15} aria-hidden="true" />}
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
        </Modal>
    );
}

// Admin → Production: every video across clients, by status, with an editor filter and a detail panel
export default function ProductionBoard() {
    const { data, error, isLoading, isValidating, mutate } = useProduction();
    const { mutate: mutateKey } = useSWRConfig();
    const [query, setQuery] = useState("");
    const [editor, setEditor] = useState("all");
    const [lateOnly, setLateOnly] = useState(false);
    const [mode, setMode] = useState("board");
    const [month, setMonth] = useState("");
    const [openId, setOpenId] = useState(null);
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
            open: videos.filter((v) => ["queued", "editing", "review", "changes"].includes(v.status)).length,
            review: videos.filter((v) => v.status === "review").length,
            soon: working.filter((v) => new Date(v.dueAt) - now <= 86400000 && new Date(v.dueAt) >= now).length,
            late: working.filter((v) => isLate(v, now)).length,
            unassigned: working.filter((v) => !v.editorId).length,
        };
    }, [videos, now]);

    const cancelled = videos.filter((v) => v.status === "cancelled");
    const current = videos.find((v) => v.id === openId) || history.videos.find((v) => v.id === openId) || null;

    const onSaved = async (message) => {
        await Promise.all([mutate(), mode === "history" && history.refresh(), mutateKey("/api/admin/production/overview"), mutateKey("/api/admin/editors")]);
        setToast({ type: "success", message });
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
                    <div className="flex gap-3 overflow-hidden">
                        {BOARD_COLUMNS.map((s) => (
                            <Skeleton key={s} className="h-80 w-[280px] shrink-0 rounded-2xl" />
                        ))}
                    </div>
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

                    <div className="mb-3 inline-flex rounded-lg border border-stone-200 bg-white p-0.5" role="group" aria-label="View">
                        {MODES.map(([id, label]) => (
                            <button
                                key={id}
                                type="button"
                                aria-pressed={mode === id}
                                onClick={() => setMode(id)}
                                className={`relative isolate h-8 px-3 rounded-md text-sm font-semibold cursor-pointer transition-colors duration-200 ${mode === id ? "text-stone-900" : "text-stone-500 hover:text-stone-900"}`}
                            >
                                {mode === id && <ActivePill layoutId={modeGroup} className="absolute inset-0 -z-10 rounded-md bg-stone-100" />}
                                {label}
                            </button>
                        ))}
                    </div>

                    {videos.length === 0 && mode === "board" ? (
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
                                <HistoryTable history={history} rows={historyRows} onOpen={setOpenId} month={month} planOf={planOf} />
                            ) : filtered.length ? (
                                <div className="-mx-4 sm:-mx-6 lg:-mx-10 px-4 sm:px-6 lg:px-10 flex gap-3 overflow-x-auto pb-3 snap-x [scrollbar-width:thin]">
                                    {BOARD_COLUMNS.map((s) => (
                                        <Column key={s} status={s} videos={byStatus[s]} now={now} onOpen={setOpenId} planOf={planOf} />
                                    ))}
                                </div>
                            ) : (
                                <NoMatches
                                    hint="Try another search or editor."
                                    onClear={() => {
                                        setQuery("");
                                        setEditor("all");
                                        setLateOnly(false);
                                    }}
                                />
                            )}

                            {mode === "board" && cancelled.length > 0 && (
                                <details className="mt-6 rounded-2xl border border-stone-200 bg-white">
                                    <summary className="cursor-pointer px-4 h-11 flex items-center text-sm font-semibold text-stone-700">Cancelled in the last 30 days ({cancelled.length})</summary>
                                    <ul className="divide-y divide-stone-100 border-t border-stone-100">
                                        {cancelled.map((v) => (
                                            <li key={v.id}>
                                                <button type="button" onClick={() => setOpenId(v.id)} className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-stone-50 cursor-pointer">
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

            {current && <VideoDetail key={current.id} video={current} editors={editors} plan={planOf(current.clientId, current.clientEmail)} onClose={() => setOpenId(null)} onSaved={onSaved} />}
            <Snackbar toast={toast} onClose={() => setToast(null)} />
        </>
    );
}
