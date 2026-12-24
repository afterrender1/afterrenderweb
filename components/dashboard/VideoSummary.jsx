"use client";
import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useVideos } from "./swr";
import { NewRequestLink } from "./videoUi";

const Tile = ({ label, value, href, highlight }) => (
    <Link href={href} className={`group rounded-xl border bg-white p-4 transition-colors hover:border-gray-300 ${highlight ? "border-amber-200" : "border-gray-200"}`}>
        <p className="text-[12.5px] font-medium text-gray-500">{label}</p>
        <p className="mt-1.5 flex items-center justify-between text-[24px] font-bold leading-none tracking-tight text-gray-950 tabular-nums">
            {value}
            <ArrowRight className="w-4 h-4 text-gray-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </p>
    </Link>
);

// Dashboard home: where the videos stand, one click from each list
export default function VideoSummary() {
    const { data } = useVideos();
    if (!data?.onboarded) return null;
    const videos = data.videos || [];
    const review = videos.filter((v) => v.status === "review").length;
    const working = videos.filter((v) => ["queued", "editing", "changes"].includes(v.status)).length;
    return (
        <section aria-labelledby="videos-heading" className="mb-7">
            <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="videos-heading" className="text-[13px] font-semibold text-gray-700">
                    Your videos
                </h2>
                {data.access?.canRequest && <NewRequestLink className="!h-9 !px-3.5 !text-[13px]" />}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Tile label="Ready for your review" value={review} href="/dashboard/edits" highlight={review > 0} />
                <Tile label="In progress" value={working} href="/dashboard/edits" />
                <Tile label="Delivered this month" value={data.deliveredThisMonth || 0} href="/dashboard/edits" />
            </div>
        </section>
    );
}
