"use client";
import React from "react";
import Link from "next/link";
import { DollarSign, Users, Clock, AlertTriangle, ArrowRight, Activity as ActivityIcon } from "lucide-react";
import { Panel, Skeleton, StatCard, StatGrid } from "./ui";
import { useProductionOverview } from "./hooks";
import { formatRelative } from "./shared";
import { formatUsd } from "@/app/lib/checkout";

const ACTIVITY_DOT = {
    request: "bg-blue-500",
    editing: "bg-blue-400",
    delivered: "bg-amber-500",
    approved: "bg-emerald-500",
    changes: "bg-orange-500",
    refund: "bg-red-500",
    cancelled: "bg-stone-400",
    restored: "bg-stone-400",
    undo: "bg-stone-400",
    assign: "bg-violet-500",
    editor: "bg-violet-500",
};

// One bar of the test edit funnel (width relative to the orders)
const FunnelRow = ({ label, value, of, tone = "bg-stone-900" }) => (
    <li>
        <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-stone-600">{label}</span>
            <span className="font-semibold tabular-nums text-stone-900">{value}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100" aria-hidden="true">
            <div className={`h-full rounded-full ${tone}`} style={{ width: `${of ? Math.min(100, Math.round((value / of) * 100)) : 0}%` }} />
        </div>
    </li>
);

function TestEditsPanel({ t }) {
    return (
        <Panel className="mt-4 p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold text-stone-900">$15 test edits</h2>
                <span className="text-xs font-medium uppercase tracking-wider text-stone-400">Last 30 days</span>
            </div>
            {t.ordered ? (
                <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_220px]">
                    <ul className="space-y-3.5">
                        <FunnelRow label="Ordered" value={t.ordered} of={t.ordered} />
                        <FunnelRow label="Paid" value={t.paid} of={t.ordered} />
                        <FunnelRow label="Approved" value={t.delivered} of={t.ordered} />
                        <FunnelRow label="Became clients" value={t.converted} of={t.ordered} tone="bg-emerald-500" />
                    </ul>
                    <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                        <p className="text-2xl font-bold tracking-tight text-stone-900 tabular-nums">{t.conversionPct}%</p>
                        <p className="mt-0.5 text-sm text-stone-600">of paid test edits became clients</p>
                        <p className="mt-3 text-sm text-stone-600">
                            Revenue from them: <span className="font-semibold text-stone-900 tabular-nums">{formatUsd(t.revenue)}</span>
                        </p>
                        <p className="mt-1 text-sm text-stone-600">
                            Refunds: <span className="font-semibold text-stone-900 tabular-nums">{t.refunded}</span>
                        </p>
                    </div>
                </div>
            ) : (
                <p className="text-sm text-stone-500">No test edits in the last 30 days. New clients order them from their dashboard.</p>
            )}
        </Panel>
    );
}

const turnaround = (hours) => (hours === null ? "—" : hours < 48 ? `${hours}h` : `${Math.round(hours / 24)}d`);

// Top of admin → Dashboard: money, production health, editor load and the live activity feed
export default function ProductionOverview() {
    const { data, error, isLoading } = useProductionOverview();
    const o = data?.overview;

    if (isLoading && !o) {
        return (
            <div className="mb-8 space-y-4" aria-hidden="true">
                <StatGrid>
                    {[0, 1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-[112px] sm:h-[126px] rounded-2xl" />
                    ))}
                </StatGrid>
            </div>
        );
    }
    if (!o) {
        return error ? <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">Production numbers couldn&apos;t load right now.</p> : null;
    }

    return (
        <section aria-label="Production overview" className="mb-8">
            <StatGrid>
                <StatCard icon={DollarSign} label="MRR" value={formatUsd(o.mrr)} note={`${o.liveSubscriptions} paid subscription${o.liveSubscriptions === 1 ? "" : "s"}`} />
                <StatCard icon={Users} label="Active clients" value={o.activeClients} note="Live plan or package videos left" />
                <StatCard icon={Clock} label="Due in 24h" value={o.dueToday} note={`${o.open} in progress · ${o.inReview} in review`} />
                <StatCard icon={AlertTriangle} label="Running late" value={o.late} note={`Avg turnaround ${turnaround(o.avgTurnaroundHours)} · ${o.deliveredLast30} delivered in 30d`} />
            </StatGrid>

            <div className="grid gap-4 lg:grid-cols-5">
                <Panel className="lg:col-span-2 p-4 sm:p-5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <h2 className="text-[15px] font-semibold text-stone-900">Editor load</h2>
                        <Link href="/admin/editors" className="inline-flex items-center gap-1 text-sm font-semibold text-stone-600 hover:text-stone-900">
                            Editors <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                    </div>
                    {o.editors.length ? (
                        <ul className="space-y-3.5">
                            {o.editors.map((e) => {
                                const pct = Math.min(100, Math.round((e.inProgress / e.capacity) * 100));
                                const over = e.inProgress > e.capacity;
                                return (
                                    <li key={e.id}>
                                        <div className="flex items-baseline justify-between gap-3 text-sm">
                                            <span className="truncate font-medium text-stone-900">{e.name || e.email}</span>
                                            <span className={`shrink-0 tabular-nums text-xs ${over ? "text-red-600" : "text-stone-500"}`}>
                                                {e.inProgress}/{e.capacity} · {e.dueSoon} due 24h{e.late ? ` · ${e.late} late` : ""}
                                            </span>
                                        </div>
                                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100" role="meter" aria-valuemin={0} aria-valuemax={e.capacity} aria-valuenow={e.inProgress} aria-label={`${e.name} load`}>
                                            <div className={`h-full rounded-full ${over ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="text-sm text-stone-500">
                            No active editors.{" "}
                            <Link href="/admin/editors" className="font-semibold text-stone-900 hover:underline">
                                Add one
                            </Link>
                        </p>
                    )}
                </Panel>

                <Panel className="lg:col-span-3 p-4 sm:p-5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-stone-900">
                            <span className="relative flex size-2" aria-hidden="true">
                                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 motion-safe:animate-ping" />
                                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                            </span>
                            Live activity
                        </h2>
                        <Link href="/admin/production" className="inline-flex items-center gap-1 text-sm font-semibold text-stone-600 hover:text-stone-900">
                            Production <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                    </div>
                    {o.activity.length ? (
                        <ul className="max-h-72 overflow-y-auto divide-y divide-stone-100 -mx-1 px-1">
                            {o.activity.map((a) => (
                                <li key={a.id} className="flex items-start gap-3 py-2.5 text-sm">
                                    <span aria-hidden="true" className={`mt-1.5 size-1.5 shrink-0 rounded-full ${ACTIVITY_DOT[a.type] || "bg-stone-400"}`} />
                                    <span className="min-w-0 flex-1 text-stone-700 break-words">{a.text}</span>
                                    <time dateTime={a.at} className="shrink-0 text-xs text-stone-400 tabular-nums">
                                        {formatRelative(a.at)}
                                    </time>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="flex items-center gap-2 text-sm text-stone-500">
                            <ActivityIcon size={15} aria-hidden="true" /> Requests, deliveries and approvals show up here as they happen.
                        </p>
                    )}
                </Panel>
            </div>

            {o.testEdits && <TestEditsPanel t={o.testEdits} />}
        </section>
    );
}
