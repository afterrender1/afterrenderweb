"use client";
import React, { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import { useRouter } from "next/navigation";
import { Clapperboard, Lock, ArrowUpRight, Check, ChevronDown, MessageSquareText, Loader2, X, Rows3, Columns3 } from "lucide-react";
import { formatDay } from "@/app/lib/subscriptions";
import { BOARD_COLUMNS, STATUS_META, localDateTime, localDate } from "@/app/lib/videoStatus";
import { Panel, EmptyState } from "./ui";
import OnboardingForm from "./OnboardingForm";
import BriefCard from "./BriefCard";
import EditsTable from "./EditsTable";
import { useToast } from "./Toaster";
import { VideosSkeleton } from "./skeletons";
import Segmented from "./Segmented";
import { Tag, VIDEO_DOT } from "./status";
import { useEditsData, useVideos, KEYS } from "./swr";
import { useHistory } from "@/components/video/useHistory";
import { PlanAccessCard, VideoStatus, NewRequestLink, primaryCls as primaryBase, secondaryCls as secondaryBase, btnSm, inputCls, linkCls } from "./videoUi";
import { MoreMenu, TestEditUpgradeNote, useActiveTestEdit } from "./TestEdit";
import { refundOpen } from "@/app/lib/testEdit";

// $15 test edit label, and its refund once the client asked for one
const TestTag = ({ v }) => (v.test ? <Tag>{v.refund === "refunded" ? "$15 test · Refunded" : v.refund === "requested" ? "$15 test · Refund requested" : "$15 test"}</Tag> : null);

// Row-sized buttons (h-9) inside the video list
const primaryCls = `${primaryBase} ${btnSm}`;
const secondaryCls = `${secondaryBase} ${btnSm}`;

// The list's frame: one hairline card, rows divided inside it (no card in a card)
const listCls = "overflow-hidden rounded-2xl border border-gray-200 bg-white divide-y divide-gray-200/70";
const groupTitle = "mb-2.5 flex items-baseline gap-2 text-[13px] font-medium text-gray-500";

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
        <li className={stacked ? "p-5" : "px-4 py-4 sm:px-5 transition-colors duration-150 hover:bg-gray-50/80"}>
            <div className={`flex flex-col gap-3 ${stacked ? "" : "sm:flex-row sm:items-center sm:justify-between sm:gap-6"}`}>
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                        <h3 className="text-[14.5px] font-semibold tracking-tight text-gray-950 break-words">{v.title}</h3>
                        <VideoStatus status={v.status} />
                        <TestTag v={v} />
                    </div>
                    <p className="mt-1 text-[12.5px] text-gray-500 tabular-nums">
                        {v.formatLabel}
                        {v.status === "delivered" ? ` · Delivered ${localDate(v.deliveredAt)}` : v.status === "cancelled" ? ` · Cancelled ${localDate(v.cancelledAt)}` : ` · Due ${localDateTime(v.dueAt)}`}
                        {v.editorName && v.status !== "cancelled" ? ` · ${v.editorName}` : ""}
                        {v.versions.length > 1 ? ` · Version ${v.versions.length}` : ""}
                    </p>
                </div>
                {/* Phones: the actions share the row evenly */}
                <div className={`flex flex-wrap gap-2 max-sm:[&>*]:flex-1 ${stacked ? "" : "sm:shrink-0"}`}>
                    {v.deliveryLink && (
                        <a href={v.deliveryLink} target="_blank" rel="noopener noreferrer" className={secondaryCls}>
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
                <p className="mt-2.5 text-[12.5px] text-gray-500 tabular-nums">Approve it or ask for changes. If we don&apos;t hear back, it&apos;s marked delivered on {localDate(v.autoDeliverAt)}.</p>
            )}
            {v.status === "changes" && lastChange && (
                <p className="mt-3 border-l-2 border-gray-200 pl-3 text-[13px] text-gray-600 whitespace-pre-line break-words">
                    <span className="font-medium text-gray-900">Your note:</span> {lastChange.note}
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
                        className={`${inputCls} resize-y`}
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
                <div className="mt-4 flex flex-col gap-3 rounded-xl bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between">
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
            <h2 className={groupTitle}>
                {title} <span className="text-gray-400 tabular-nums">{videos.length}</span>
            </h2>
            <ul className={listCls}>
                {shown.map((v) => (
                    <VideoCard key={v.id} v={v} onChanged={onChanged} />
                ))}
            </ul>
            {shown.length < videos.length && (
                <button type="button" onClick={() => setAll(true)} className={`mt-3 text-[13px] ${linkCls}`}>
                    Show all {videos.length}
                </button>
            )}
        </section>
    );
}

// Delivered videos come from the history list, 10 at a time
function DeliveredGroup({ history, onChanged }) {
    if (history.loading) return <div className="skeleton h-28 rounded-2xl border border-gray-200 bg-white" aria-hidden="true" />;
    if (history.error && !history.videos.length) {
        return (
            <p className="text-[13.5px] text-gray-600">
                We couldn&apos;t load your delivered videos.{" "}
                <button type="button" onClick={history.refresh} className={linkCls}>
                    Try again
                </button>
            </p>
        );
    }
    if (!history.videos.length) return null;
    return (
        <section aria-label="Delivered">
            <h2 className={groupTitle}>Delivered</h2>
            <ul className={listCls}>
                {history.videos.map((v) => (
                    <VideoCard key={v.id} v={v} onChanged={onChanged} />
                ))}
            </ul>
            {history.hasMore && (
                <button
                    type="button"
                    onClick={history.loadMore}
                    disabled={history.loadingMore}
                    className={`mt-3 inline-flex items-center gap-1.5 text-[13px] disabled:opacity-60 ${linkCls}`}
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
            className="w-full text-left rounded-xl border border-gray-200 bg-white p-3 transition-[border-color,background-color,transform] duration-150 hover:border-gray-300 hover:bg-gray-50 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 cursor-pointer"
        >
            <p className="text-[13.5px] font-semibold tracking-tight text-gray-950 line-clamp-2 break-words">{v.title}</p>
            <p className="mt-0.5 text-[12px] text-gray-500 truncate">
                {v.test ? "$15 test · " : ""}
                {v.formatLabel}
                {v.versions.length > 1 ? ` · Version ${v.versions.length}` : ""}
                {v.refund ? ` · ${v.refund === "refunded" ? "Refunded" : "Refund requested"}` : ""}
            </p>
            <p className={`mt-2.5 text-[12px] tabular-nums ${review ? "font-medium text-gray-900" : "text-gray-500"}`}>
                {review ? (v.test && !v.revisionsLeft ? "Open to approve" : "Open to approve or ask for changes") : v.status === "delivered" ? `Delivered ${localDate(v.deliveredAt)}` : `Due ${localDateTime(v.dueAt)}`}
            </p>
        </button>
    );
}

// The client's videos by stage. Delivered shows the history loaded so far, with "Load older" at the bottom.
function Board({ videos, history, onOpen }) {
    return (
        <div className="flex items-start gap-3 overflow-x-auto pb-1 snap-x no-scrollbar xl:grid xl:grid-cols-5 xl:overflow-visible xl:pb-0">
            {BOARD_COLUMNS.map((s) => {
                const list = s === "delivered" ? history.videos : videos.filter((v) => v.status === s).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
                return (
                    <section key={s} aria-label={STATUS_META[s].client} className="flex w-[78vw] max-w-[290px] sm:w-[250px] xl:w-auto xl:max-w-none min-w-0 shrink-0 snap-start flex-col rounded-2xl bg-gray-50">
                        <header className="flex items-center gap-2 px-3.5 h-11">
                            <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: VIDEO_DOT[s] }} />
                            <h2 className="text-[13px] font-medium text-gray-700 truncate">{STATUS_META[s].client}</h2>
                            {s !== "delivered" && <span className="ml-auto text-[12px] tabular-nums text-gray-400">{list.length}</span>}
                        </header>
                        <div className="space-y-2 px-2 pb-2 max-h-[calc(100dvh-16rem)] min-h-[96px] overflow-y-auto no-scrollbar">
                            {s === "delivered" && history.loading ? (
                                <div className="skeleton h-20 rounded-xl bg-gray-100" aria-hidden="true" />
                            ) : list.length ? (
                                list.map((v) => <BoardCard key={v.id} v={v} onOpen={onOpen} />)
                            ) : (
                                <p className="rounded-xl border border-dashed border-gray-200 px-1 py-6 text-center text-[12px] text-gray-400">Nothing here</p>
                            )}
                            {s === "delivered" && history.hasMore && (
                                <button
                                    type="button"
                                    onClick={history.loadMore}
                                    disabled={history.loadingMore}
                                    className="w-full inline-flex items-center justify-center gap-1.5 h-9 rounded-lg text-[13px] font-medium text-gray-600 hover:bg-white hover:text-gray-950 transition-colors disabled:opacity-60 cursor-pointer"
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
            <div className="motion-fade absolute inset-0 bg-black/60" onClick={onClose} />
            <div className="motion-pop relative w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-gray-200 bg-white shadow-[0_24px_64px_-24px_rgba(0,0,0,0.8)] pb-[env(safe-area-inset-bottom)]">
                <div className="flex items-center justify-between gap-3 border-b border-gray-200/70 px-5 h-12">
                    <p className="text-[13px] font-medium text-gray-500">Video</p>
                    <button type="button" onClick={onClose} autoFocus className="grid place-items-center size-8 -mr-1.5 rounded-lg text-gray-500 hover:text-gray-950 hover:bg-gray-100 transition-colors cursor-pointer" aria-label="Close">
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
            <div className="rounded-2xl bg-white border border-gray-200 p-6 text-[14px] text-gray-600">
                We couldn&apos;t load your videos.{" "}
                <button
                    type="button"
                    onClick={() => {
                        videosRes.mutate();
                        editsRes.mutate();
                    }}
                    className={linkCls}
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
                <div className="flex items-start gap-3 rounded-2xl border border-gray-200 bg-white px-5 py-4">
                    <Lock className="w-4 h-4 mt-0.5 shrink-0 text-gray-500" strokeWidth={1.75} aria-hidden="true" />
                    <div>
                        <p className="text-[14px] font-semibold text-gray-950">Your videos unlock after onboarding</p>
                        <p className="mt-0.5 text-[13px] text-gray-500">Answer a few questions so your editor knows your style. It takes about two minutes, and you only do it once.</p>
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
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-[15px] font-semibold tracking-tight text-gray-950">Videos</h2>
                        <Segmented role="group" label="View" value={view} onChange={setView} options={VIEWS.map(([id, label, icon]) => ({ id, label, icon }))} />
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
                            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-[13px] font-medium text-gray-500 hover:text-gray-900 transition-colors [&::-webkit-details-marker]:hidden">
                                <ChevronDown className="w-3.5 h-3.5 transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
                                Cancelled <span className="tabular-nums text-gray-400">{cancelled.length}</span>
                            </summary>
                            <ul className={`mt-2.5 ${listCls}`}>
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
