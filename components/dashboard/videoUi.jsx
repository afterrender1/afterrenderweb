"use client";
// Video pieces shared by the customer's "My videos", "New request" and home pages
import React from "react";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { STATUS_META } from "@/app/lib/videoStatus";
import { formatLabel } from "@/app/lib/videoPlans";
import { StatusPill, VIDEO_DOT } from "./status";
import { useVideos } from "./swr";

export const VideoStatus = ({ status }) => (
    <StatusPill dot={VIDEO_DOT[status] || VIDEO_DOT.queued} muted={status === "cancelled"}>
        {STATUS_META[status]?.client || "In queue"}
    </StatusPill>
);

// Buttons: one height (h-10, or h-9 with btnSm), one radius. Primary is the inverted (white on the dark dashboard) button.
export const primaryCls =
    "inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-[#1747A6] text-white text-[14px] font-semibold hover:bg-[#123C8F] transition-[color,background-color,transform] duration-200 ease-out active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1747A6]/30 whitespace-nowrap";
export const secondaryCls =
    "inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg border border-gray-200 bg-white text-gray-900 text-[14px] font-medium hover:bg-gray-50 hover:border-gray-300 transition-[color,background-color,border-color,transform] duration-200 ease-out active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-gray-400/30 whitespace-nowrap";
export const ghostCls =
    "inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg text-gray-600 text-[14px] font-medium hover:bg-gray-100 hover:text-gray-950 transition-[color,background-color,transform] duration-200 ease-out active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-gray-400/30 whitespace-nowrap";
// Smaller size for rows and toolbars
export const btnSm = "!h-9 !px-3 !text-[13px]";
// A quiet text link inside sentences and lists
export const linkCls = "font-medium text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-900 transition-colors cursor-pointer";
// Text areas and inputs not built with the auth form kit
export const inputCls =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-base sm:text-[14px] text-gray-950 placeholder:text-gray-400 outline-none transition-[border-color,box-shadow] duration-150 hover:border-gray-300 focus:border-gray-400 focus:ring-[3px] focus:ring-white/[0.06]";

export const NewRequestLink = ({ className = "", label = "New request" }) => (
    <Link href="/dashboard/edits/new" className={`${primaryCls} ${className}`}>
        <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
        {label}
    </Link>
);

// The page header's "Request new video": only once the plan allows a request (nothing while that's unknown)
export function RequestVideoCta() {
    const { data } = useVideos();
    if (!data?.access?.canRequest) return null;
    return <NewRequestLink label="Request new video" className="w-full sm:w-auto" />;
}

const formatsText = (formats) => formats.map(formatLabel).join(", ");

// Side by side from sm (up to 3 cells) or lg (4 or more); stacked with hairlines below that
const ROW = { 1: "", 2: "sm:divide-y-0 sm:divide-x sm:grid-cols-2", 3: "sm:divide-y-0 sm:divide-x sm:grid-cols-3", 4: "lg:divide-y-0 lg:divide-x lg:grid-cols-4" };

// One cell of the plan strip: small label, the figure, a line of meta
const Stat = ({ label, value, meta, children }) => (
    <div className="min-w-0 px-5 py-3.5 sm:py-4">
        <dt className="text-[12px] font-medium text-gray-500">{label}</dt>
        <dd className="mt-1.5 truncate text-[17px] font-semibold tracking-tight text-gray-950 tabular-nums">{value}</dd>
        {meta && <dd className="mt-0.5 truncate text-[12.5px] text-gray-500">{meta}</dd>}
        {children}
    </div>
);

// What the plan allows right now, as a hairline-separated strip (plan or pack, delivered this month, editor), or the one
// next step when nothing can be requested: renew, or choose a plan.
// hideAction: the narrow side column on New request (always stacked).
export function PlanAccessCard({ access, deliveredThisMonth = 0, editorName = "", hideAction = false }) {
    const { status, subscriptions = [], packages = [] } = access || {};
    const live = packages.filter((p) => p.remaining > 0);
    // The dashboard's own plans and packs (the ads page plans), never the website's /pricing
    const plansUrl = "/dashboard/subscriptions";

    if (status === "ended" || status === "none" || status === "package_used") {
        const used = status === "package_used";
        return (
            <section className="rounded-2xl border border-gray-200 bg-white px-5 py-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-gray-950">{used ? "Your pack is used up" : status === "ended" ? "Your plan has ended" : "Choose a plan to start"}</p>
                        <p className="mt-0.5 text-[13.5px] text-gray-500">
                            {used
                                ? "Every video in your pack has been delivered. Buy another pack to keep going."
                                : status === "ended"
                                  ? "New requests are paused. Videos already in progress still get finished."
                                  : "Pick a plan or a video pack, then send your first request here."}
                        </p>
                    </div>
                    <Link href={plansUrl} className={`${primaryCls} ${btnSm} sm:shrink-0`}>
                        {used ? "Buy another pack" : "Choose a plan"}
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                </div>
            </section>
        );
    }

    const cells = [
        ...subscriptions.map((s) => (
            <Stat key={s.id} label={s.state === "renewal_due" ? "Plan · renewal due" : "Plan"} value={s.name} meta={`Unlimited requests · ${formatsText(s.formats)}`} />
        )),
        ...live.map((p) => (
            <Stat key={p.id} label="Video pack" value={`${p.remaining} of ${p.videos} left`} meta={p.name}>
                <div className="mt-2.5 h-1 w-full max-w-48 overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
                    <div className="h-full rounded-full bg-gray-700" style={{ width: `${Math.round(((p.videos - p.remaining) / Math.max(1, p.videos)) * 100)}%` }} />
                </div>
            </Stat>
        )),
        <Stat key="delivered" label="Delivered this month" value={deliveredThisMonth} />,
        <Stat key="editor" label="Your editor" value={editorName || "Being assigned"} meta={editorName ? undefined : "We pick one for you"} />,
    ];

    return (
        <section aria-label="Your plan" className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
            <dl className={`grid divide-y divide-gray-200/70 ${hideAction ? "" : ROW[Math.min(cells.length, 4)]}`}>{cells}</dl>
        </section>
    );
}
