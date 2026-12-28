"use client";
// Video pieces shared by the customer's "My videos", "New request" and home pages
import React from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Sparkles, AlertTriangle, Package } from "lucide-react";
import { STATUS_META } from "@/app/lib/videoStatus";
import { formatLabel } from "@/app/lib/videoPlans";
import { ADS_PAGE, ADS_SOURCE } from "@/app/lib/adsPlans";
import { useBilling } from "./swr";

const STATUS_TONE = {
    queued: "bg-gray-100 text-gray-700 ring-gray-500/15",
    editing: "bg-blue-50 text-blue-700 ring-blue-600/15",
    review: "bg-amber-50 text-amber-800 ring-amber-600/20",
    changes: "bg-orange-50 text-orange-700 ring-orange-600/20",
    delivered: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
    cancelled: "bg-gray-100 text-gray-500 ring-gray-500/15",
};

export const VideoStatus = ({ status }) => (
    <span className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-md text-[12px] font-semibold ring-1 ring-inset whitespace-nowrap ${STATUS_TONE[status] || STATUS_TONE.queued}`}>
        <span aria-hidden="true" className={`size-1.5 rounded-full ${STATUS_META[status]?.dot || "bg-gray-400"}`} />
        {STATUS_META[status]?.client || "In queue"}
    </span>
);

export const primaryCls =
    "inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-[#1747A6] text-white text-[14px] font-semibold hover:bg-[#123C8F] transition-colors disabled:opacity-60 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1747A6]/30 whitespace-nowrap";
export const secondaryCls =
    "inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg border border-gray-200 bg-white text-gray-900 text-[14px] font-semibold hover:bg-gray-50 transition-colors disabled:opacity-60 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-gray-400/30 whitespace-nowrap";

export const NewRequestLink = ({ className = "" }) => (
    <Link href="/dashboard/edits/new" className={`${primaryCls} ${className}`}>
        <Plus className="w-4 h-4" aria-hidden="true" />
        New request
    </Link>
);

const formatsText = (formats) => formats.map(formatLabel).join(", ");

// What the plan allows right now, with the one next step: request, renew, or choose a plan
export function PlanAccessCard({ access, deliveredThisMonth = 0, editorName = "", hideAction = false }) {
    const { status, subscriptions = [], packages = [] } = access || {};
    const live = packages.filter((p) => p.remaining > 0);
    // Ads page customers buy again from that page (its plans and packs), not the website's pricing
    const { data: billing } = useBilling();
    const ads = billing?.family === ADS_SOURCE;
    const plansUrl = ads ? `${ADS_PAGE}#pricing` : "/pricing";
    const packsUrl = ads ? `${ADS_PAGE}#pricing` : "/pricing/on-demand";

    if (status === "ended" || status === "none" || status === "package_used") {
        const used = status === "package_used";
        return (
            <section className="rounded-xl border border-gray-200 bg-white p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                        <span className="grid place-items-center size-10 shrink-0 rounded-full bg-amber-50 text-amber-700">
                            {used ? <Package className="w-[18px] h-[18px]" aria-hidden="true" /> : <AlertTriangle className="w-[18px] h-[18px]" aria-hidden="true" />}
                        </span>
                        <div className="min-w-0">
                            <p className="text-[15px] font-semibold text-gray-950">{used ? "Your package is used up" : status === "ended" ? "Your plan has ended" : "Choose a plan to start"}</p>
                            <p className="mt-0.5 text-[13.5px] text-gray-500">
                                {used
                                    ? "Every video in your pack has been delivered. Buy another pack to keep going."
                                    : status === "ended"
                                      ? "New requests are paused. Videos already in progress still get finished."
                                      : "Pick a subscription or an On Demand pack, then send your first request here."}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2 sm:shrink-0">
                        {used && (
                            <Link href={packsUrl} className={primaryCls}>
                                Buy another pack
                                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                            </Link>
                        )}
                        <Link href={plansUrl} className={used ? secondaryCls : primaryCls}>
                            Choose a plan
                            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section className="rounded-xl border border-gray-200 bg-white p-5">
            {/* hideAction = the narrow side column on New request: always stacked */}
            <div className={`flex flex-col gap-4 ${hideAction ? "" : "sm:flex-row sm:items-start sm:justify-between"}`}>
                <div className="min-w-0 space-y-3">
                    {subscriptions.map((s) => (
                        <div key={s.id} className="flex items-start gap-3">
                            <span className="grid place-items-center size-10 shrink-0 rounded-full bg-blue-50 text-[#1747A6]">
                                <Sparkles className="w-[18px] h-[18px]" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-[15px] font-semibold text-gray-950">
                                    {s.name}
                                    {s.state === "renewal_due" && <span className="ml-2 align-middle text-[12px] font-semibold text-amber-700">Renew to keep requesting</span>}
                                </p>
                                <p className="mt-0.5 text-[13.5px] text-gray-500">Unlimited requests · {formatsText(s.formats)}</p>
                            </div>
                        </div>
                    ))}
                    {live.map((p) => (
                        <div key={p.id} className="flex items-start gap-3">
                            <span className="grid place-items-center size-10 shrink-0 rounded-full bg-blue-50 text-[#1747A6]">
                                <Package className="w-[18px] h-[18px]" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-[15px] font-semibold text-gray-950">{p.name}</p>
                                <p className="mt-0.5 text-[13.5px] text-gray-500">
                                    {p.remaining} of {p.videos} left · {formatsText(p.formats)}
                                </p>
                                <div className="mt-2 h-1.5 w-full max-w-60 overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
                                    <div className="h-full rounded-full bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF]" style={{ width: `${Math.round(((p.videos - p.remaining) / Math.max(1, p.videos)) * 100)}%` }} />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                <div className={`flex flex-col items-start gap-2 ${hideAction ? "border-t border-gray-100 pt-3" : "sm:items-end sm:shrink-0"}`}>
                    {!hideAction && <NewRequestLink />}
                    <p className="text-[12.5px] text-gray-500">
                        {deliveredThisMonth} delivered this month{editorName ? ` · Editor: ${editorName}` : ""}
                    </p>
                </div>
            </div>
        </section>
    );
}
