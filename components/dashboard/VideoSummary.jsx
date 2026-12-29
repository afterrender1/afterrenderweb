"use client";
import React from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { localDate, localDateTime } from "@/app/lib/videoStatus";
import { useVideos } from "./swr";
import { NewRequestLink, VideoStatus, btnSm } from "./videoUi";
import { VIDEO_DOT } from "./status";

const OPEN = new Set(["queued", "editing", "review", "changes"]);
const RECENT_MAX = 5;

// One cell of the stat strip; `dot`: a small status dot when there's something waiting
const Tile = ({ label, value, href, dot }) => (
    <Link href={href} className="group flex flex-col justify-between px-3.5 py-3.5 sm:px-5 sm:py-4 transition-colors duration-150 hover:bg-gray-50/80 focus-visible:outline-none focus-visible:bg-gray-50">
        <p className="flex items-start gap-1.5 text-[11.5px] sm:text-[12px] font-medium leading-4 text-gray-500">
            {dot && <span aria-hidden="true" className="mt-[5px] size-1.5 shrink-0 rounded-full" style={{ backgroundColor: dot }} />}
            {label}
        </p>
        <p className="mt-2.5 flex items-center justify-between text-[22px] sm:text-[26px] font-semibold leading-none tracking-[-0.02em] text-gray-950 tabular-nums">
            {value}
            <ArrowRight className="hidden sm:block w-4 h-4 text-gray-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-gray-700" aria-hidden="true" />
        </p>
    </Link>
);

// Where a video stands in one line: due time while it's open, delivery or cancel day after
const whenText = (v) =>
    v.status === "delivered" ? `Delivered ${localDate(v.deliveredAt)}` : v.status === "cancelled" ? `Cancelled ${localDate(v.cancelledAt)}` : `Due ${localDateTime(v.dueAt)}`;

// The newest work first: open videos by due date (review first), then the latest deliveries
function recentVideos(videos) {
    const open = videos
        .filter((v) => OPEN.has(v.status))
        .sort((a, b) => (b.status === "review") - (a.status === "review") || new Date(a.dueAt) - new Date(b.dueAt));
    const done = videos.filter((v) => v.status === "delivered").sort((a, b) => new Date(b.deliveredAt) - new Date(a.deliveredAt));
    return [...open, ...done].slice(0, RECENT_MAX);
}

// Dashboard home: "My videos", where the videos stand (one click from each list) and the latest requests
export default function VideoSummary() {
    const { data } = useVideos();
    if (!data?.onboarded) return null;
    const videos = data.videos || [];
    const review = videos.filter((v) => v.status === "review").length;
    const working = videos.filter((v) => ["queued", "editing", "changes"].includes(v.status)).length;
    const recent = recentVideos(videos);
    return (
        <section aria-labelledby="videos-heading" className="mb-8">
            <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="videos-heading" className="text-[15px] font-semibold tracking-tight text-gray-950">
                    My videos
                </h2>
                {data.access?.canRequest && <NewRequestLink label="Request new video" className={btnSm} />}
            </div>
            <div className="grid grid-cols-3 overflow-hidden rounded-2xl border border-gray-200 bg-white divide-x divide-gray-200/70">
                <Tile label="Ready for your review" value={review} href="/dashboard/edits" dot={review > 0 ? VIDEO_DOT.review : null} />
                <Tile label="In progress" value={working} href="/dashboard/edits" />
                <Tile label="Delivered this month" value={data.deliveredThisMonth || 0} href="/dashboard/edits" />
            </div>

            {recent.length > 0 && (
                <div className="mt-3 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                    <div className="flex items-center justify-between gap-3 border-b border-gray-200/70 px-5 h-11">
                        <p className="text-[12.5px] font-medium text-gray-500">Latest requests</p>
                        <Link href="/dashboard/edits" className="group inline-flex items-center gap-1 text-[12.5px] font-medium text-gray-600 hover:text-gray-950 transition-colors">
                            View all
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                    </div>
                    <ul className="divide-y divide-gray-200/70">
                        {recent.map((v) => (
                            <li key={v.id}>
                                <Link
                                    href="/dashboard/edits"
                                    className="group flex items-center gap-3 px-5 py-3.5 transition-colors duration-150 hover:bg-gray-50/80 focus-visible:outline-none focus-visible:bg-gray-50"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-[14px] font-medium text-gray-950">{v.title}</p>
                                        <p className="mt-0.5 truncate text-[12.5px] text-gray-500 tabular-nums">
                                            {v.formatLabel ? `${v.formatLabel} · ` : ""}
                                            {whenText(v)}
                                        </p>
                                    </div>
                                    <VideoStatus status={v.status} />
                                    <ChevronRight className="hidden sm:block w-4 h-4 shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    );
}
