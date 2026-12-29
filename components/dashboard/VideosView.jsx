"use client";
import React, { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import { useRouter } from "next/navigation";
import { Clapperboard, Lock, ArrowUpRight, Check, MessageSquareText, Loader2, X, Rows3, Columns3 } from "lucide-react";
import { formatDay } from "@/app/lib/subscriptions";
import { BOARD_COLUMNS, STATUS_META, localDateTime, localDate } from "@/app/lib/videoStatus";
import { Panel, EmptyState } from "./ui";
import OnboardingForm from "./OnboardingForm";
import BriefCard from "./BriefCard";
import EditsTable from "./EditsTable";
import { useToast } from "./Toaster";
import { VideosSkeleton } from "./skeletons";
import { ActivePill, usePillGroup } from "@/components/ui/motion";
import { useEditsData, useVideos, KEYS } from "./swr";
import { useHistory } from "@/components/video/useHistory";
import { PlanAccessCard, VideoStatus, NewRequestLink, primaryCls, secondaryCls } from "./videoUi";
import { MoreMenu, TestEditUpgradeNote, useActiveTestEdit } from "./TestEdit";
import { refundOpen } from "@/app/lib/testEdit";

// $15 test edit label, and its refund once the client asked for one
const TestTag = ({ v }) =>
    v.test ? (
        <span className="inline-flex items-center h-6 px-2 rounded-md bg-amber-50 text-[12px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20 whitespace-nowrap">
            {v.refund === "refunded" ? "$15 test · Refunded" : v.refund === "requested" ? "$15 test · Refund requested" : "$15 test"}
        </span>
    ) : null;

const NOTE_MAX = 2000;

async function post(id, body) {
    const res = await fetch(`/api/dashboard/videos/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) throw new Error(data?.error || "Something went wrong. Please try again.");
    return data;
}

function VideoCard({ v, onChanged, stacked = false }) {
    const toast = useToast();
    const router = useRouter();
    const [mode, setMode] = useState(null); // "changes" | "cancel"
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");

    const run = async (action, body, message) => {
        setBusy(action);
        setError("");
        try {
            await post(v.id, { action, ...body });
            await onChanged();
            toast.success(message);
            setMode(null);
            setNote("");
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy("");
        }
    };

    const lastChange = v.changeRequests[v.changeRequests.length - 1];
    const noteId = `changes-${v.id}`;

    return (
        <li className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
            <div className={`flex flex-col gap-3 ${stacked ? "" : "sm:flex-row sm:items-start sm:justify-between"}`}>
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold text-gray-950 break-words">{v.title}</h3>
                        <VideoStatus status={v.status} />
                        <TestTag v={v} />
                    </div>
                    <p className="mt-1 text-[13px] text-gray-500">
                        {v.formatLabel}
                        {v.status === "delivered" ? ` · Delivered ${localDate(v.deliveredAt)}` : v.status === "cancelled" ? ` · Cancelled ${localDate(v.cancelledAt)}` : ` · Due ${localDateTime(v.dueAt)}`}
                        {v.editorName && v.status !== "cancelled" ? ` · ${v.editorName}` : ""}
                        {v.versions.length > 1 ? ` · Version ${v.versions.length}` : ""}
                    </p>
                </div>
                <div className={`flex flex-wrap gap-2 ${stacked ? "" : "sm:shrink-0"}`}>
                    {v.deliveryLink && (
                        <a href={v.deliveryLink} target="_blank" rel="noopener noreferrer" className={v.status === "review" ? secondaryCls : primaryCls}>
                            Open video
                            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                        </a>
                    )}
                    {v.status === "review" && !mode && (
                        <>
                            {/* A test edit has 1 revision; once used it's approve or refund */}
                            {(!v.test || v.revisionsLeft > 0) && (
                                <button type="button" onClick={() => setMode("changes")} className={secondaryCls}>
                                    <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                                    {v.test ? "Ask for 1 revision" : "Request changes"}
                                </button>
                            )}
                            <button type="button" onClick={() => run("approve", {}, "Approved. Thanks!")} disabled={Boolean(busy)} className={primaryCls}>
                                {busy === "approve" ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Check className="w-4 h-4" aria-hidden="true" />}
                                Approve
                            </button>
                            {refundOpen(v) && <MoreMenu compact onRefund={() => router.push("/dashboard/test-edit?refund=1")} />}
                        </>
                    )}
                    {v.status === "queued" && !v.test && !mode && (
                        <button type="button" onClick={() => setMode("cancel")} className={secondaryCls}>
                            Cancel
                        </button>
                    )}
                </div>
            </div>

            {v.status === "review" && v.autoDeliverAt && !mode && (
                <p className="mt-3 text-[12.5px] text-gray-500">Approve it or ask for changes. If we don&apos;t hear back, it&apos;s marked delivered on {localDate(v.autoDeliverAt)}.</p>
            )}
            {v.status === "changes" && lastChange && (
                <p className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-[13px] text-gray-700 whitespace-pre-line break-words">
                    <span className="font-semibold">Your note:</span> {lastChange.note}
                </p>
            )}

            {mode === "changes" && (
                <form
                    className="mt-4 space-y-2.5"
                    onSubmit={(e) => {
                        e.preventDefault();
                        run("changes", { note: note.trim() }, "Sent to your editor.");
                    }}
                >
                    <label htmlFor={noteId} className="block text-[13px] font-medium text-gray-700">
                        What should your editor change?
                    </label>
                    <textarea
                        id={noteId}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={NOTE_MAX}
                        rows={4}
                        autoFocus
                        placeholder="e.g. Trim the intro to 3 seconds, use the second hook, brighter captions"
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base sm:text-[14px] text-gray-950 placeholder:text-gray-400 outline-none hover:border-gray-400 focus:border-[#1747A6] focus:ring-[3px] focus:ring-[#1747A6]/15 resize-y"
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" onClick={() => setMode(null)} disabled={Boolean(busy)} className={secondaryCls}>
                            Back
                        </button>
                        <button type="submit" disabled={Boolean(busy) || !note.trim()} className={primaryCls}>
                            {busy === "changes" && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                            Send changes
                        </button>
                    </div>
                </form>
            )}

            {mode === "cancel" && (
                <div className="mt-4 flex flex-col gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-[13.5px] text-gray-700">Cancel this video? Your editor hasn&apos;t started it yet.</p>
                    <div className="flex gap-2">
                        <button type="button" onClick={() => setMode(null)} disabled={Boolean(busy)} className={secondaryCls}>
                            Keep it
                        </button>
                        <button type="button" onClick={() => run("cancel", {}, "Video cancelled.")} disabled={Boolean(busy)} className={primaryCls}>
                            {busy === "cancel" ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <X className="w-4 h-4" aria-hidden="true" />}
                            Cancel video
                        </button>
                    </div>
                </div>
            )}

            {error && (
                <p role="alert" className="mt-3 text-[13px] text-red-600">
                    {error}
                </p>
            )}
        </li>
    );
}

function Group({ title, videos, onChanged, limit }) {
    const [all, setAll] = useState(false);
    if (!videos.length) return null;
    const shown = limit && !all ? videos.slice(0, limit) : videos;
    return (
        <section aria-label={title}>
            <h2 className="mb-2.5 text-[13px] font-semibold text-gray-700">
                {title} <span className="font-normal text-gray-400">({videos.length})</span>
            </h2>
            <ul className="space-y-2.5">
                {shown.map((v) => (
                    <VideoCard key={v.id} v={v} onChanged={onChanged} />
                ))}
            </ul>
            {shown.length < videos.length && (
                <button type="button" onClick={() => setAll(true)} className="mt-2.5 text-[13px] font-semibold text-[#1747A6] hover:underline cursor-pointer">
                    Show all {videos.length}
                </button>
            )}
        </section>
    );
}

// Delivered videos come from the history list, 10 at a time
function DeliveredGroup({ history, onChanged }) {
    if (history.loading) return <div className="h-28 rounded-xl border border-gray-200 bg-white animate-pulse" aria-hidden="true" />;
    if (history.error && !history.videos.length) {
        return (
            <p className="text-[13.5px] text-gray-600">
                We couldn&apos;t load your delivered videos.{" "}
                <button type="button" onClick={history.refresh} className="font-semibold text-[#1747A6] hover:underline cursor-pointer">
                    Try again
                </button>
            </p>
        );
    }
    if (!history.videos.length) return null;
    return (
        <section aria-label="Delivered">
            <h2 className="mb-2.5 text-[13px] font-semibold text-gray-700">Delivered</h2>
            <ul className="space-y-2.5">
                {history.videos.map((v) => (
                    <VideoCard key={v.id} v={v} onChanged={onChanged} />
                ))}
            </ul>
            {history.hasMore && (
                <button
                    type="button"
                    onClick={history.loadMore}
                    disabled={history.loadingMore}
                    className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1747A6] hover:underline disabled:opacity-60 cursor-pointer"
                >
                    {history.loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                    {history.loadingMore ? "Loading…" : "Load older videos"}
                </button>
            )}
            {history.error && history.videos.length > 0 && (
                <p role="alert" className="mt-2 text-[13px] text-red-600">
                    Couldn&apos;t load more. Try again.
                </p>
            )}
        </section>
    );
}

// ---------- board view ----------

function BoardCard({ v, onOpen }) {
    const review = v.status === "review";
    return (
        <button
            type="button"
            onClick={() => onOpen(v.id)}
            className={`w-full text-left rounded-lg border bg-white p-3 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1747A6]/30 cursor-pointer ${
                review ? "border-amber-300" : "border-gray-200 hover:border-gray-300"
            }`}
        >
            <p className="text-[13.5px] font-semibold text-gray-950 line-clamp-2 break-words">{v.title}</p>
            <p className="mt-0.5 text-[12px] text-gray-500 truncate">
                {v.test ? "$15 test · " : ""}
                {v.formatLabel}
                {v.versions.length > 1 ? ` · Version ${v.versions.length}` : ""}
                {v.refund ? ` · ${v.refund === "refunded" ? "Refunded" : "Refund requested"}` : ""}
            </p>
            <p className={`mt-2 text-[12px] font-medium ${review ? "text-amber-700" : "text-gray-600"}`}>
                {review ? (v.test && !v.revisionsLeft ? "Open to approve" : "Open to approve or ask for changes") : v.status === "delivered" ? `Delivered ${localDate(v.deliveredAt)}` : `Due ${localDateTime(v.dueAt)}`}
            </p>
        </button>
    );
}

// The client's videos by stage. Delivered shows the history loaded so far, with "Load older" at the bottom.
function Board({ videos, history, onOpen }) {
    return (
        <div className="flex items-start gap-3 overflow-x-auto pb-3 snap-x [scrollbar-width:thin] xl:grid xl:grid-cols-5 xl:overflow-visible xl:pb-0">
            {BOARD_COLUMNS.map((s) => {
                const list = s === "delivered" ? history.videos : videos.filter((v) => v.status === s).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
                return (
                    <section key={s} aria-label={STATUS_META[s].client} className="flex w-[78vw] max-w-[290px] sm:w-[250px] xl:w-auto xl:max-w-none min-w-0 shrink-0 snap-start flex-col rounded-xl border border-gray-200 bg-gray-50">
                        <header className="flex items-center gap-2 px-3.5 h-11 border-b border-gray-200">
                            <span aria-hidden="true" className={`size-2 rounded-full ${STATUS_META[s].dot}`} />
                            <h2 className="text-[13.5px] font-semibold text-gray-950 truncate">{STATUS_META[s].client}</h2>
                            {s !== "delivered" && <span className="ml-auto text-[12px] tabular-nums text-gray-500">{list.length}</span>}
                        </header>
                        <div className="space-y-2 p-2.5 max-h-[calc(100dvh-16rem)] min-h-[96px] overflow-y-auto">
                            {s === "delivered" && history.loading ? (
                                <div className="h-20 rounded-lg bg-gray-100 animate-pulse" aria-hidden="true" />
                            ) : list.length ? (
                                list.map((v) => <BoardCard key={v.id} v={v} onOpen={onOpen} />)
                            ) : (
                                <p className="px-1 py-6 text-center text-[12px] text-gray-400">Nothing here</p>
                            )}
                            {s === "delivered" && history.hasMore && (
                                <button
                                    type="button"
                                    onClick={history.loadMore}
                                    disabled={history.loadingMore}
                                    className="w-full inline-flex items-center justify-center gap-1.5 h-9 rounded-lg text-[13px] font-semibold text-[#1747A6] hover:bg-white disabled:opacity-60 cursor-pointer"
                                >
                                    {history.loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                                    {history.loadingMore ? "Loading…" : "Load older"}
                                </button>
                            )}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}

// A board card opened: the same card as the list view, with Approve / Request changes / Cancel
function VideoDialog({ v, onClose, onChanged }) {
    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-label={v.title}>
            <div className="motion-fade absolute inset-0 bg-gray-950/45" onClick={onClose} />
            <div className="motion-pop relative w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-xl bg-[#F6F7F9] p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <div className="flex justify-end pb-2">
                    <button type="button" onClick={onClose} autoFocus className="p-1.5 rounded-md text-gray-400 hover:text-gray-900 hover:bg-gray-100 cursor-pointer" aria-label="Close">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <ul>
                    <VideoCard v={v} onChanged={onChanged} stacked />
                </ul>
            </div>
        </div>
    );
}

const VIEWS = [
    ["list", "List", Rows3],
    ["board", "Board", Columns3],
];

const Skeleton = () => (
    <div aria-busy="true">
        <span className="sr-only" role="status">
            Loading your videos
        </span>
        <div aria-hidden="true">
            <VideosSkeleton />
        </div>
    </div>
);

// "My videos": plan card, the videos by stage, files the team shared and the onboarding brief
export default function VideosView() {
    const pillGroup = usePillGroup();
    const videosRes = useVideos();
    const editsRes = useEditsData();
    const { mutate } = useSWRConfig();
    const data = videosRes.data;
    const edits = editsRes.data;
    // Onboarding only gates a client who can request videos; one without a plan sees their (test edit) videos as they are
    const gated = !edits?.onboarding && Boolean(data?.access?.canRequest);
    const history = useHistory(edits && data && !gated ? KEYS.videoHistory : null);
    const [view, setView] = useState("board");
    const [openId, setOpenId] = useState(null);
    const activeTest = useActiveTestEdit();

    if ((videosRes.isLoading && !data) || (editsRes.isLoading && !edits)) return <Skeleton />;
    if ((videosRes.error && !data) || (editsRes.error && !edits)) {
        return (
            <div className="rounded-xl bg-white border border-gray-200 p-6 text-[14px] text-gray-600">
                We couldn&apos;t load your videos.{" "}
                <button
                    type="button"
                    onClick={() => {
                        videosRes.mutate();
                        editsRes.mutate();
                    }}
                    className="font-semibold text-[#1747A6] hover:underline cursor-pointer"
                >
                    Try again
                </button>
            </div>
        );
    }

    const { onboarding, items = [], defaultInstagram = "" } = edits || {};

    if (gated) {
        return (
            <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5">
                    <Lock className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                    <div>
                        <p className="text-[14px] font-semibold text-amber-900">Your videos unlock after onboarding</p>
                        <p className="mt-0.5 text-[13px] text-amber-900/80">Answer a few questions so your editor knows your style. It takes about two minutes, and you only do it once.</p>
                    </div>
                </div>
                <Panel title="Onboarding" description="Tell us what you need and where your footage is.">
                    <OnboardingForm defaultInstagram={defaultInstagram} />
                </Panel>
            </div>
        );
    }

    const videos = data?.videos || [];
    const refresh = () => Promise.all([videosRes.mutate(), history.refresh(), mutate(KEYS.billing)]);
    const review = videos.filter((v) => v.status === "review");
    const working = videos.filter((v) => ["queued", "editing", "changes"].includes(v.status)).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
    const cancelled = videos.filter((v) => v.status === "cancelled");
    const openVideo = openId ? videos.find((v) => v.id === openId) || history.videos.find((v) => v.id === openId) : null;

    return (
        <div className="motion-enter space-y-6">
            {activeTest && data?.access?.status === "none" ? (
                <TestEditUpgradeNote href="/dashboard/subscriptions" />
            ) : (
                <PlanAccessCard access={data?.access} deliveredThisMonth={data?.deliveredThisMonth || 0} editorName={data?.editorName || ""} />
            )}

            {videos.length || history.videos.length || history.loading ? (
                <>
                    <div className="flex justify-end">
                        <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5" role="group" aria-label="View">
                            {VIEWS.map(([id, label, Icon]) => (
                                <button
                                    key={id}
                                    type="button"
                                    aria-pressed={view === id}
                                    onClick={() => setView(id)}
                                    className={`relative isolate inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-[13px] font-semibold cursor-pointer transition-colors duration-200 ${view === id ? "text-gray-950" : "text-gray-500 hover:text-gray-900"}`}
                                >
                                    {view === id && <ActivePill layoutId={pillGroup} className="absolute inset-0 -z-10 rounded-md bg-gray-100" />}
                                    <Icon className="w-4 h-4" aria-hidden="true" />
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                    {view === "board" ? (
                        <Board videos={videos} history={history} onOpen={setOpenId} />
                    ) : (
                        <>
                            <Group title="Ready for your review" videos={review} onChanged={refresh} />
                            <Group title="In progress" videos={working} onChanged={refresh} />
                            <DeliveredGroup history={history} onChanged={refresh} />
                        </>
                    )}
                    {cancelled.length > 0 && (
                        <details className="group">
                            <summary className="cursor-pointer text-[13px] font-semibold text-gray-500 hover:text-gray-800">Cancelled ({cancelled.length})</summary>
                            <ul className="mt-2.5 space-y-2.5">
                                {cancelled.map((v) => (
                                    <VideoCard key={v.id} v={v} onChanged={refresh} />
                                ))}
                            </ul>
                        </details>
                    )}
                </>
            ) : (
                <EmptyState
                    icon={Clapperboard}
                    title="No videos yet"
                    text={data?.access?.canRequest ? "Send your first request with a link to your footage. Each video gets its own card here." : "Once you have a plan, your requests and finished videos show up here."}
                >
                    {data?.access?.canRequest && <NewRequestLink />}
                </EmptyState>
            )}

            {openVideo && <VideoDialog key={openVideo.id} v={openVideo} onClose={() => setOpenId(null)} onChanged={refresh} />}

            {items.length > 0 && <EditsTable items={items} />}

            {/* The onboarding brief (a client without a plan may not have one yet) */}
            {onboarding && (
            <BriefCard
                submitted={formatDay(onboarding.createdAt)}
                wantsShorts={onboarding.wantsShorts}
                wantsLongForm={onboarding.wantsLongForm}
                wantsShortsFromLong={onboarding.wantsShortsFromLong}
                driveLink={onboarding.driveLink}
                inspirationLink={onboarding.inspirationLink}
                colorTheme={onboarding.colorTheme}
                instagram={onboarding.instagram}
            />
            )}
        </div>
    );
}
