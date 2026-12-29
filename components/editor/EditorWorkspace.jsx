"use client";
import React, { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Play, Send, Undo2, Loader2, Search, X, Rows3, Columns3, RefreshCw, AlertTriangle, Check } from "lucide-react";
import { authClient } from "@/app/lib/authClient";
import EditorShell from "./EditorShell";
import { useHistory, recentMonths } from "@/components/video/useHistory";
import { ActivePill, usePillGroup } from "@/components/ui/motion";
import { BOARD_COLUMNS, STATUS_META, dueText, isLate, localDate, localDateTime } from "@/app/lib/videoStatus";

const KEY = "/api/editor/work";
const NOTE_MAX = 2000;

const fetcher = async (url) => {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
        const err = new Error(data?.error || `Request failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
};

async function act(id, body) {
    const res = await fetch(`/api/editor/videos/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) throw new Error(data?.error || "Something went wrong. Please try again.");
    return data.video;
}

const FILTERS = [
    { id: "todo", label: "To do", match: (v) => ["queued", "editing", "changes"].includes(v.status) },
    { id: "review", label: "In review", match: (v) => v.status === "review" },
    // Delivered: from the history list (all months, newest first, a page at a time)
    { id: "delivered", label: "Delivered", match: (v) => v.status === "delivered" },
];
const MONTHS = recentMonths(12);

const btn =
    "inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400/40";
const primary = `${btn} bg-[#1747A6] text-white hover:bg-[#123C8F]`;
const secondary = `${btn} border border-gray-200 bg-white text-gray-900 hover:bg-gray-50`;
const fieldCls =
    "w-full rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-[14px] text-gray-950 placeholder:text-gray-400 outline-none hover:border-gray-400 focus:border-[#1747A6] focus:ring-[3px] focus:ring-[#1747A6]/15";

const Status = ({ status }) => (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-gray-700 whitespace-nowrap">
        <span aria-hidden="true" className={`size-1.5 rounded-full ${STATUS_META[status]?.dot}`} />
        {STATUS_META[status]?.label}
    </span>
);

const Due = ({ v, now }) => {
    if (v.status === "delivered") {
        return (
            <span className="text-gray-700">
                {localDate(v.deliveredAt)}
                <span className="block text-[11.5px] text-gray-500">Delivered</span>
            </span>
        );
    }
    if (v.status === "review") return <span className="text-gray-500">Sent</span>;
    const late = isLate(v, now);
    return (
        <span className={late ? "font-semibold text-red-600" : "text-gray-700"} title={localDateTime(v.dueAt)}>
            {localDateTime(v.dueAt)}
            <span className={`block text-[11.5px] ${late ? "text-red-600" : "text-gray-500"}`}>{dueText(v, now)}</span>
        </span>
    );
};

const ExtLink = ({ href, children }) =>
    href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-[#1747A6] hover:underline whitespace-nowrap">
            {children}
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
    ) : null;

// The client's latest change request, while it's still open (asked after the last version was sent)
const openChange = (v) => {
    const last = v.changeRequests[v.changeRequests.length - 1];
    const sent = v.versions[v.versions.length - 1];
    return last && !["delivered", "cancelled", "review"].includes(v.status) && (!sent || new Date(last.at) >= new Date(sent.at)) ? last : null;
};

function ChangeNote({ v, onOpen, clamp = true }) {
    const change = openChange(v);
    if (!change) return null;
    const more = v.changeRequests.length > 1;
    return (
        <div className="mt-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-[13px]">
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-orange-700">Client asked for changes · {localDateTime(change.at)}</p>
            <p className={`mt-0.5 whitespace-pre-line break-words text-gray-900 ${clamp ? "line-clamp-4" : ""}`}>{change.note}</p>
            {onOpen && (more || change.note.length > 220) && (
                <button type="button" onClick={() => onOpen(v)} className="mt-1 text-[12.5px] font-semibold text-[#1747A6] hover:underline cursor-pointer">
                    {more ? `See all ${v.changeRequests.length} requests` : "Read full note"}
                </button>
            )}
        </div>
    );
}

function Actions({ v, busy, onStart, onDeliver, onUndo }) {
    const working = busy === v.id;
    return (
        <div className="flex flex-wrap justify-end gap-1.5">
            {(v.status === "queued" || v.status === "changes") && (
                <button type="button" onClick={() => onStart(v)} disabled={working} className={secondary}>
                    {working ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
                    Start
                </button>
            )}
            {["queued", "editing", "changes"].includes(v.status) && (
                <button type="button" onClick={() => onDeliver(v)} disabled={working} className={primary} title="Send the finished link to the client">
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    +1 delivered
                </button>
            )}
            {v.canUndo && (
                <button type="button" onClick={() => onUndo(v)} disabled={working} className={secondary} title="Take back the last delivery (only until the client responds)">
                    {working ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />}
                    Undo
                </button>
            )}
        </div>
    );
}

function Dialog({ title, onClose, children, busy }) {
    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && !busy && onClose();
        window.addEventListener("keydown", onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = prev;
        };
    }, [onClose, busy]);
    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
            <div className="motion-fade absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && onClose()} />
            <div className="motion-pop relative flex max-h-[92dvh] w-full sm:max-w-xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-gray-200 bg-white">
                <div className="flex items-center gap-3 px-5 h-14 border-b border-gray-100 shrink-0">
                    <h2 className="flex-1 min-w-0 truncate text-[16px] font-semibold text-gray-950">{title}</h2>
                    <button type="button" onClick={onClose} disabled={busy} className="grid place-items-center size-9 -mr-2 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 cursor-pointer" aria-label="Close">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">{children}</div>
            </div>
        </div>
    );
}

function Details({ v }) {
    return (
        <div className="space-y-4 text-[14px]">
            <div className="grid grid-cols-2 gap-3">
                <p className="text-gray-500">
                    Client <span className="block font-medium text-gray-950 break-words">{v.clientName || "—"}</span>
                    <span className="block text-[12.5px] break-all">{v.clientEmail}</span>
                </p>
                <p className="text-gray-500">
                    Type <span className="block font-medium text-gray-950">{v.formatLabel}{v.test ? " · Test edit (1 revision)" : ""}</span>
                    <span className="block text-[12.5px]">Due {localDateTime(v.dueAt)}</span>
                </p>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                <ExtLink href={v.footageLink}>Footage</ExtLink>
                <ExtLink href={v.referenceLink}>Reference</ExtLink>
                {v.versions.map((x, i) => (
                    <ExtLink key={i} href={x.link}>
                        Version {i + 1}
                    </ExtLink>
                ))}
            </div>
            {v.scope && (
                <div>
                    <p className="mb-1 text-[12px] font-semibold uppercase tracking-wider text-gray-400">Plan · {v.scope.tier}</p>
                    <ul className="list-disc space-y-0.5 pl-4 text-gray-800">
                        {v.scope.notes.map((n) => (
                            <li key={n}>{n}</li>
                        ))}
                    </ul>
                </div>
            )}
            {v.brief && (
                <div>
                    <p className="mb-1 text-[12px] font-semibold uppercase tracking-wider text-gray-400">Brief</p>
                    <p className="whitespace-pre-line break-words text-gray-800">{v.brief}</p>
                </div>
            )}
            {v.changeRequests.length > 0 && (
                <div>
                    <p className="mb-1 text-[12px] font-semibold uppercase tracking-wider text-gray-400">Change requests</p>
                    <ul className="space-y-2">
                        {[...v.changeRequests].reverse().map((c, i) => (
                            <li key={i} className="rounded-lg bg-gray-50 px-3 py-2">
                                <p className="text-[11.5px] text-gray-500">{localDateTime(c.at)}</p>
                                <p className="whitespace-pre-line break-words text-gray-800">{c.note}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}

function DeliverForm({ v, onDone, onClose }) {
    const [link, setLink] = useState("");
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const submit = async (e) => {
        e.preventDefault();
        if (!/^https?:\/\/\S+\.\S+/i.test(link.trim())) return setError("Paste the full link to the finished video (Drive, Dropbox, Frame.io…).");
        setBusy(true);
        setError("");
        try {
            await act(v.id, { action: "deliver", link: link.trim(), note: note.trim() });
            await onDone(`“${v.title}” sent to ${v.clientName || v.clientEmail}.`);
            onClose();
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };
    return (
        <Dialog title={`Deliver “${v.title}”`} onClose={onClose} busy={busy}>
            <form onSubmit={submit} className="space-y-4" noValidate>
                <p className="text-[13.5px] text-gray-600">
                    The client gets an email with this link and can approve it or ask for changes.
                    {v.versions.length ? ` This will be version ${v.versions.length + 1}.` : ""}
                </p>
                <ChangeNote v={v} clamp={false} />
                <div>
                    <label htmlFor="deliver-link" className="mb-1.5 block text-[13px] font-medium text-gray-700">
                        Video link
                    </label>
                    <input id="deliver-link" type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://drive.google.com/…" className={`${fieldCls} h-10`} autoFocus disabled={busy} />
                </div>
                <div>
                    <label htmlFor="deliver-note" className="mb-1.5 block text-[13px] font-medium text-gray-700">
                        Note for the client (optional)
                    </label>
                    <textarea id="deliver-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} rows={3} className={`${fieldCls} py-2 resize-y`} disabled={busy} />
                </div>
                {error && (
                    <p role="alert" className="text-[13px] text-red-600">
                        {error}
                    </p>
                )}
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button type="button" onClick={onClose} disabled={busy} className={`${secondary} h-10`}>
                        Cancel
                    </button>
                    <button type="submit" disabled={busy || !link.trim()} className={`${primary} h-10`}>
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
                        +1 delivered
                    </button>
                </div>
            </form>
        </Dialog>
    );
}

function Sheet({ videos, now, busy, handlers, onOpen }) {
    return (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            {/* Table from md up */}
            <table className="hidden md:table w-full text-left text-[13.5px]">
                <thead className="border-b border-gray-200 bg-gray-50 text-[12px] font-semibold uppercase tracking-wider text-gray-500">
                    <tr>
                        <th scope="col" className="px-4 py-3 w-44">Due</th>
                        <th scope="col" className="px-4 py-3">Video</th>
                        <th scope="col" className="px-4 py-3">Client</th>
                        <th scope="col" className="px-4 py-3 w-32">Status</th>
                        <th scope="col" className="px-4 py-3 w-40">Links</th>
                        <th scope="col" className="px-4 py-3 text-right">
                            <span className="sr-only">Actions</span>
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {videos.map((v) => (
                        <tr key={v.id} className="align-top hover:bg-gray-50/60">
                            <td className="px-4 py-3">
                                <Due v={v} now={now} />
                            </td>
                            <td className="px-4 py-3 min-w-0">
                                <button type="button" onClick={() => onOpen(v)} className="text-left font-semibold text-gray-950 hover:underline cursor-pointer break-words">
                                    {v.title}
                                </button>
                                <p className="text-[12.5px] text-gray-500">
                                    {v.test && <TestTag />}
                                    {v.formatLabel}
                                    {v.changeRequests.length ? ` · ${v.changeRequests.length} change request${v.changeRequests.length === 1 ? "" : "s"}` : ""}
                                </p>
                                <ChangeNote v={v} onOpen={onOpen} />
                            </td>
                            <td className="px-4 py-3">
                                <p className="font-medium text-gray-900 break-words">{v.clientName || "—"}</p>
                                <p className="text-[12.5px] text-gray-500 break-all">{v.clientEmail}</p>
                            </td>
                            <td className="px-4 py-3">
                                <Status status={v.status} />
                            </td>
                            <td className="px-4 py-3">
                                <div className="flex flex-col gap-1">
                                    <ExtLink href={v.footageLink}>Footage</ExtLink>
                                    <ExtLink href={v.deliveryLink}>Delivered</ExtLink>
                                </div>
                            </td>
                            <td className="px-4 py-3">
                                <Actions v={v} busy={busy} {...handlers} />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {/* Cards on phones */}
            <ul className="md:hidden divide-y divide-gray-100">
                {videos.map((v) => (
                    <li key={v.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                            <button type="button" onClick={() => onOpen(v)} className="min-w-0 text-left cursor-pointer">
                                <p className="font-semibold text-gray-950 break-words">{v.title}</p>
                                <p className="text-[12.5px] text-gray-500 break-words">
                                    {v.test && <TestTag />}
                                    {v.clientName || v.clientEmail} · {v.formatLabel}
                                </p>
                            </button>
                            <Status status={v.status} />
                        </div>
                        <ChangeNote v={v} onOpen={onOpen} />
                        <div className="flex items-center justify-between gap-3 text-[13px]">
                            <Due v={v} now={now} />
                            <ExtLink href={v.footageLink}>Footage</ExtLink>
                        </div>
                        <Actions v={v} busy={busy} {...handlers} />
                    </li>
                ))}
            </ul>
        </div>
    );
}

// Test edit: one short video with 1 revision (editors don't see what the client paid)
const TestTag = () => <span className="mr-1.5 inline-flex rounded bg-amber-100 px-1 py-px text-[11px] font-semibold text-amber-800 align-[1px]">Test edit</span>;

function Board({ videos, now, busy, handlers, onOpen }) {
    return (
        <div className="-mx-4 sm:-mx-6 px-4 sm:px-6 flex gap-3 overflow-x-auto pb-3 snap-x">
            {BOARD_COLUMNS.map((s) => {
                const list = videos.filter((v) => v.status === s);
                return (
                    <section key={s} aria-label={STATUS_META[s].label} className="w-[80vw] max-w-[300px] sm:w-[280px] shrink-0 snap-start rounded-xl border border-gray-200 bg-gray-50">
                        <header className="flex items-center gap-2 px-3.5 h-11 border-b border-gray-200">
                            <span aria-hidden="true" className={`size-2 rounded-full ${STATUS_META[s].dot}`} />
                            <h2 className="text-[13.5px] font-semibold text-gray-950">{STATUS_META[s].label}</h2>
                            {s === "delivered" && <span className="text-[11.5px] text-gray-400">last 14 days</span>}
                            <span className="ml-auto text-[12px] tabular-nums text-gray-500">{list.length}</span>
                        </header>
                        <ul className="space-y-2 p-2.5 max-h-[calc(100dvh-20rem)] min-h-[120px] overflow-y-auto">
                            {list.map((v) => (
                                <li key={v.id} className="rounded-lg border border-gray-200 bg-white p-3 space-y-2">
                                    <button type="button" onClick={() => onOpen(v)} className="block w-full text-left cursor-pointer">
                                        <p className="text-[13.5px] font-semibold text-gray-950 break-words">{v.title}</p>
                                        <p className="text-[12px] text-gray-500 truncate">
                                            {v.test && <TestTag />}
                                            {v.clientName || v.clientEmail}
                                        </p>
                                    </button>
                                    <ChangeNote v={v} onOpen={onOpen} />
                                    <div className="text-[12px]">
                                        <Due v={v} now={now} />
                                    </div>
                                    <Actions v={v} busy={busy} {...handlers} />
                                </li>
                            ))}
                            {!list.length && <li className="py-6 text-center text-[12px] text-gray-400">Nothing here</li>}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}

// The editor's sheet: every video assigned to them, oldest due first, with Start, "+1 delivered" and Undo
export default function EditorWorkspace({ name, email }) {
    const filterGroup = usePillGroup();
    const viewGroup = usePillGroup();
    const router = useRouter();
    const { data, error, isLoading, isValidating, mutate } = useSWR(KEY, fetcher, {
        refreshInterval: 60_000,
        revalidateOnFocus: true,
        onError: (err) => err?.status === 401 && router.replace("/login"),
    });
    const [view, setView] = useState("sheet");
    const [filter, setFilter] = useState("todo");
    const [client, setClient] = useState("all");
    const [query, setQuery] = useState("");
    const [month, setMonth] = useState("");
    const [busy, setBusy] = useState(null);
    const [dialog, setDialog] = useState(null);
    const [message, setMessage] = useState(null);
    const [now, setNow] = useState(() => Date.now());
    const [signingOut, setSigningOut] = useState(false);

    // Keeps "due in" / "late" current without a reload
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 60_000);
        return () => clearInterval(t);
    }, []);

    const videos = useMemo(() => data?.videos || [], [data]);

    // Delivered tab: the server pages through the history (month and client filters run there too)
    const historyOn = view === "sheet" && filter === "delivered";
    const historyParams = new URLSearchParams();
    if (month) historyParams.set("month", month);
    if (client !== "all") historyParams.set("client", client);
    const history = useHistory(historyOn ? `/api/editor/work/history${historyParams.size ? `?${historyParams}` : ""}` : null, fetcher);

    const clients = useMemo(() => {
        const map = new Map();
        for (const v of [...videos, ...history.videos]) map.set(v.clientEmail, v.clientName || v.clientEmail);
        return [...map].sort((a, b) => a[1].localeCompare(b[1]));
    }, [videos, history.videos]);

    const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, videos.filter(f.match).length])), [videos]);
    const lateCount = videos.filter((v) => isLate(v, now)).length;
    const deliveredMonth = data?.deliveredThisMonth || 0;

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        const matchQuery = (v) => !q || [v.title, v.clientName, v.clientEmail].some((s) => String(s || "").toLowerCase().includes(q));
        if (historyOn) return history.videos.filter(matchQuery);
        const match = FILTERS.find((f) => f.id === filter).match;
        return videos
            .filter((v) => (view === "board" || match(v)) && (client === "all" || v.clientEmail === client) && matchQuery(v))
            .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
    }, [videos, history.videos, historyOn, filter, client, query, view]);

    const done = async (text) => {
        await mutate();
        setMessage({ type: "ok", text });
    };
    const run = async (v, action, text) => {
        setBusy(v.id);
        setMessage(null);
        try {
            await act(v.id, { action });
            await done(text);
        } catch (err) {
            setMessage({ type: "error", text: err.message });
            mutate();
        } finally {
            setBusy(null);
        }
    };
    const handlers = {
        onStart: (v) => run(v, "start", `Started “${v.title}”.`),
        onDeliver: (v) => setDialog({ type: "deliver", v }),
        onUndo: (v) => run(v, "undo", `Delivery of “${v.title}” undone.`),
    };

    const signOut = async () => {
        setSigningOut(true);
        try {
            await authClient.signOut();
        } finally {
            router.replace("/login");
            router.refresh();
        }
    };

    return (
        <EditorShell name={name} email={email} onSignOut={signOut} signingOut={signingOut}>
            <div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 mb-5 border-b border-stone-200">
                    <div className="min-w-0">
                        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-stone-900">Your sheet</h1>
                        <p className="mt-1 text-sm text-stone-500">Videos from the clients assigned to you. Times are in your local time zone.</p>
                    </div>
                    <button type="button" onClick={() => Promise.all([mutate(), historyOn && history.refresh()])} disabled={isValidating} className={`${secondary} h-10`}>
                        <RefreshCw className={`w-4 h-4 ${isValidating ? "animate-spin" : ""}`} aria-hidden="true" />
                        Refresh
                    </button>
                </div>

                {isLoading && !data ? (
                    <div className="space-y-4" aria-hidden="true">
                        <div className="h-24 rounded-xl bg-gray-100 animate-pulse" />
                        <div className="h-80 rounded-xl bg-gray-100 animate-pulse" />
                    </div>
                ) : error && !data ? (
                    <div className="rounded-xl border border-gray-200 bg-white p-6 text-[14px] text-gray-600">
                        We couldn&apos;t load your videos.{" "}
                        <button type="button" onClick={() => mutate()} className="font-semibold text-[#1747A6] hover:underline cursor-pointer">
                            Try again
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {[
                                ["To do", counts.todo],
                                ["In review", counts.review],
                                ["Delivered this month", deliveredMonth],
                                ["Running late", lateCount],
                            ].map(([label, value]) => (
                                <div key={label} className={`rounded-xl border bg-white p-4 ${label === "Running late" && value ? "border-red-200" : "border-gray-200"}`}>
                                    <p className="text-[12.5px] font-medium text-gray-500">{label}</p>
                                    <p className={`mt-1.5 text-[24px] font-bold leading-none tabular-nums ${label === "Running late" && value ? "text-red-600" : "text-gray-950"}`}>{value}</p>
                                </div>
                            ))}
                        </div>

                        <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
                            <div className="flex shrink-0 gap-1.5" role="tablist" aria-label="Filter videos">
                                {view === "sheet" &&
                                    FILTERS.map((f) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={filter === f.id}
                                            onClick={() => setFilter(f.id)}
                                            className={`relative isolate inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[13px] font-semibold cursor-pointer transition-colors duration-200 bg-gray-100 ${filter === f.id ? "pill-inverse text-white" : "text-gray-600 hover:text-gray-900"}`}
                                        >
                                            {filter === f.id && <ActivePill layoutId={filterGroup} className="absolute inset-0 -z-10 rounded-lg bg-gray-900" />}
                                            {f.label}
                                            {f.id !== "delivered" && <span className={`text-[12px] tabular-nums ${filter === f.id ? "opacity-60" : "text-gray-400"}`}>{counts[f.id]}</span>}
                                        </button>
                                    ))}
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row lg:justify-end">
                                <div className="relative min-w-0 sm:flex-1 lg:max-w-64">
                                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
                                    <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search video or client" aria-label="Search videos" className={`${fieldCls} h-9 pl-9`} />
                                </div>
                                <label htmlFor="client-filter" className="sr-only">
                                    Filter by client
                                </label>
                                <select id="client-filter" value={client} onChange={(e) => setClient(e.target.value)} className={`${fieldCls} h-9 sm:w-44 sm:shrink-0 cursor-pointer`}>
                                    <option value="all">All clients</option>
                                    {clients.map(([value, label]) => (
                                        <option key={value} value={value}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                                {historyOn && (
                                    <>
                                        <label htmlFor="month-filter" className="sr-only">
                                            Delivered in
                                        </label>
                                        <select id="month-filter" value={month} onChange={(e) => setMonth(e.target.value)} className={`${fieldCls} h-9 sm:w-40 sm:shrink-0 cursor-pointer`}>
                                            <option value="">All months</option>
                                            {MONTHS.map((m) => (
                                                <option key={m.value} value={m.value}>
                                                    {m.label}
                                                </option>
                                            ))}
                                        </select>
                                    </>
                                )}
                                <div className="inline-flex shrink-0 rounded-lg border border-gray-200 bg-white p-0.5" role="group" aria-label="View">
                                    {[
                                        ["sheet", "Sheet", Rows3],
                                        ["board", "Board", Columns3],
                                    ].map(([id, label, Icon]) => (
                                        <button
                                            key={id}
                                            type="button"
                                            aria-pressed={view === id}
                                            onClick={() => setView(id)}
                                            className={`relative isolate inline-flex flex-1 items-center justify-center gap-1.5 h-8 px-3 rounded-md text-[13px] font-semibold cursor-pointer transition-colors duration-200 ${view === id ? "text-gray-950" : "text-gray-500 hover:text-gray-900"}`}
                                        >
                                            {view === id && <ActivePill layoutId={viewGroup} className="absolute inset-0 -z-10 rounded-md bg-gray-100" />}
                                            <Icon className="w-4 h-4" aria-hidden="true" />
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div aria-live="polite" className="min-h-0">
                            {message && (
                                <p
                                    role={message.type === "error" ? "alert" : "status"}
                                    className={`mb-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-[13.5px] ${
                                        message.type === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"
                                    }`}
                                >
                                    {message.type === "error" ? <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" /> : <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                                    {message.text}
                                </p>
                            )}
                        </div>

                        {historyOn ? (
                            history.loading ? (
                                <div className="h-64 rounded-xl bg-gray-100 animate-pulse" aria-hidden="true" />
                            ) : history.error && !history.videos.length ? (
                                <div className="rounded-xl border border-gray-200 bg-white p-6 text-[14px] text-gray-600">
                                    We couldn&apos;t load your delivered videos.{" "}
                                    <button type="button" onClick={history.refresh} className="font-semibold text-[#1747A6] hover:underline cursor-pointer">
                                        Try again
                                    </button>
                                </div>
                            ) : shown.length ? (
                                <>
                                    <Sheet videos={shown} now={now} busy={busy} handlers={handlers} onOpen={(v) => setDialog({ type: "details", v })} />
                                    {(history.hasMore || history.error) && (
                                        <div className="mt-4 flex flex-col items-center gap-2">
                                            {history.error && <p role="alert" className="text-[13px] text-red-600">Couldn&apos;t load more. Try again.</p>}
                                            {history.hasMore && (
                                                <button type="button" onClick={history.loadMore} disabled={history.loadingMore} className={`${secondary} h-10`}>
                                                    {history.loadingMore && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                                                    {history.loadingMore ? "Loading…" : "Load more"}
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="rounded-xl border border-gray-200 bg-white px-6 py-12 text-center text-[14px] text-gray-500">
                                    {history.hasMore ? "No matches on this page." : `No delivered videos${month ? ` in ${MONTHS.find((m) => m.value === month)?.label || month}` : " yet"}.`}
                                    {history.hasMore && (
                                        <button type="button" onClick={history.loadMore} className="ml-1 font-semibold text-[#1747A6] hover:underline cursor-pointer">
                                            Load more
                                        </button>
                                    )}
                                </div>
                            )
                        ) : !videos.length ? (
                            <div className="rounded-xl border border-gray-200 bg-white px-6 py-14 text-center">
                                <p className="text-[15px] font-semibold text-gray-950">Nothing to work on right now</p>
                                <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-gray-500">When a client of yours sends a request, it shows up here and you get an email. Past work is under Delivered.</p>
                            </div>
                        ) : view === "board" ? (
                            <Board videos={shown} now={now} busy={busy} handlers={handlers} onOpen={(v) => setDialog({ type: "details", v })} />
                        ) : shown.length ? (
                            <Sheet videos={shown} now={now} busy={busy} handlers={handlers} onOpen={(v) => setDialog({ type: "details", v })} />
                        ) : (
                            <div className="rounded-xl border border-gray-200 bg-white px-6 py-12 text-center text-[14px] text-gray-500">Nothing here right now.</div>
                        )}
                    </>
                )}
            </div>

            {dialog?.type === "deliver" && <DeliverForm v={dialog.v} onDone={done} onClose={() => setDialog(null)} />}
            {dialog?.type === "details" && (
                <Dialog title={dialog.v.title} onClose={() => setDialog(null)}>
                    <Details v={videos.find((x) => x.id === dialog.v.id) || dialog.v} />
                </Dialog>
            )}
        </EditorShell>
    );
}
