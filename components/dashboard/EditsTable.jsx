"use client";
import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { formatDayTime } from "@/app/lib/subscriptions";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

const TABS = [
    { id: "all", label: "All edits", match: () => true },
    { id: "link", label: "With link", match: (i) => Boolean(i.link) },
    { id: "notes", label: "With notes", match: (i) => Boolean(i.note) },
];
const RANGES = [
    { id: "all", label: "All time", days: 0 },
    { id: "7", label: "Last 7 days", days: 7 },
    { id: "30", label: "Last 30 days", days: 30 },
];
const PAGE_SIZE = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

const OpenLink = ({ href }) =>
    href ? (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[12.5px] font-bold text-[#0A2540] hover:brightness-105 whitespace-nowrap"
        >
            Open
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
    ) : (
        <span className="text-gray-400">—</span>
    );

const pageBtn = "grid place-items-center size-8 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer";

// What the team shared: tabs with counts, search, date range, sort and pagination.
// Table on larger screens, cards on phones. Times are US Eastern.
export default function EditsTable({ items }) {
    const pillGroup = usePillGroup();
    const [now] = useState(() => Date.now());
    const [tab, setTab] = useState("all");
    const [range, setRange] = useState("all");
    const [query, setQuery] = useState("");
    const [newestFirst, setNewestFirst] = useState(true);
    const [page, setPage] = useState(1);

    const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.id, items.filter(t.match).length])), [items]);

    const rows = useMemo(() => {
        const q = query.trim().toLowerCase();
        const match = TABS.find((t) => t.id === tab).match;
        const days = RANGES.find((r) => r.id === range).days;
        const list = items.filter(
            (i) =>
                match(i) &&
                (!days || now - new Date(i.createdAt).getTime() <= days * DAY_MS) &&
                (!q || [i.title, i.note, i.link].some((v) => String(v || "").toLowerCase().includes(q)))
        );
        return list.sort((a, b) => (newestFirst ? -1 : 1) * (new Date(a.createdAt) - new Date(b.createdAt)));
    }, [items, tab, range, query, newestFirst, now]);

    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const current = Math.min(page, pages);
    const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

    // Any filter change goes back to page 1
    const apply = (set) => (value) => {
        set(value);
        setPage(1);
    };
    const SortIcon = newestFirst ? ArrowDown : ArrowUp;

    return (
        <div className="rounded-xl bg-white border border-gray-200 overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 h-[52px] border-b border-gray-100 bg-gray-50/40">
                <h2 className="text-[15px] font-semibold text-gray-950">Shared files</h2>
                <span className="text-[12.5px] text-gray-500">
                    {rows.length} of {items.length}
                </span>
            </div>

            {/* Tabs */}
            <div role="tablist" aria-label="Filter edits" className="flex gap-1 overflow-x-auto md:overflow-visible px-3 pt-1 border-b border-gray-200 no-scrollbar">
                {TABS.map((t) => {
                    const active = tab === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => apply(setTab)(t.id)}
                            className={`relative shrink-0 inline-flex items-center gap-2 px-3 py-2.5 text-[13.5px] transition-colors duration-200 cursor-pointer ${
                                active ? "text-gray-950 font-semibold" : "text-gray-500 hover:text-gray-900"
                            }`}
                        >
                            {active && <ActivePill layoutId={pillGroup} className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#48A2FF]" />}
                            {t.label}
                            <span className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] leading-5 text-center tabular-nums ${active ? "bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[#0A2540] font-bold" : "bg-gray-100 text-gray-600"}`}>
                                {counts[t.id]}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Search, date range, sort */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center p-3 sm:p-4">
                <div className="relative sm:flex-1 sm:max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => apply(setQuery)(e.target.value)}
                        placeholder="Search title or notes"
                        aria-label="Search edits"
                        className="w-full h-10 rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-9 text-base sm:text-[14px] outline-none transition-colors placeholder:text-gray-400 hover:border-gray-300 focus:border-[#48A2FF] focus:bg-white focus:ring-[3px] focus:ring-[#48A2FF]/25"
                    />
                    {query && (
                        <button type="button" onClick={() => apply(setQuery)("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-gray-400 hover:text-gray-700 cursor-pointer" aria-label="Clear search">
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
                <div className="flex items-center gap-2 sm:ml-auto">
                    <label htmlFor="edits-range" className="sr-only">
                        Date range
                    </label>
                    <select
                        id="edits-range"
                        value={range}
                        onChange={(e) => apply(setRange)(e.target.value)}
                        className="h-10 flex-1 sm:flex-none rounded-lg border border-gray-200 bg-white px-3 text-[13.5px] text-gray-900 outline-none focus:border-[#48A2FF] cursor-pointer"
                    >
                        {RANGES.map((r) => (
                            <option key={r.id} value={r.id}>
                                {r.label}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        onClick={() => apply(setNewestFirst)(!newestFirst)}
                        className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-gray-200 bg-white text-[13.5px] font-medium text-gray-800 hover:bg-gray-50 cursor-pointer"
                    >
                        <SortIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        {newestFirst ? "Newest" : "Oldest"}
                    </button>
                </div>
            </div>

            {visible.length === 0 ? (
                <p className="px-4 py-14 text-center text-[14px] text-gray-500 border-t border-gray-100">No edits match this filter.</p>
            ) : (
                <>
                    <table className="hidden md:table w-full text-[13.5px]">
                        <thead className="text-left text-[12.5px] text-gray-500 border-y border-gray-200 bg-gray-50/60">
                            <tr>
                                <th className="px-5 py-3 font-medium w-56">Shared on</th>
                                <th className="px-4 py-3 font-medium">Title</th>
                                <th className="px-4 py-3 font-medium">Notes</th>
                                <th className="px-5 py-3 font-medium text-right w-28">Link</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {visible.map((item) => (
                                <tr key={item._id} className="align-top hover:bg-gray-50/60 transition-colors">
                                    <td className="px-5 py-3.5 text-gray-600 whitespace-nowrap">{formatDayTime(item.createdAt)}</td>
                                    <td className="px-4 py-3.5 font-semibold text-gray-950 break-words">{item.title}</td>
                                    <td className="px-4 py-3.5 text-gray-700 whitespace-pre-line break-words">{item.note || <span className="text-gray-400">—</span>}</td>
                                    <td className="px-5 py-3.5 text-right">
                                        <OpenLink href={item.link} />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <ul className="md:hidden divide-y divide-gray-100 border-t border-gray-200">
                        {visible.map((item) => (
                            <li key={item._id} className="p-4">
                                <div className="flex items-start justify-between gap-3">
                                    <p className="text-[14.5px] font-semibold text-gray-950 min-w-0 break-words">{item.title}</p>
                                    <OpenLink href={item.link} />
                                </div>
                                <p className="mt-0.5 text-[12px] text-gray-500">{formatDayTime(item.createdAt)}</p>
                                {item.note && <p className="mt-2 text-[13px] text-gray-700 whitespace-pre-line break-words">{item.note}</p>}
                            </li>
                        ))}
                    </ul>
                </>
            )}

            {pages > 1 && (
                <nav aria-label="Pagination" className="flex items-center justify-between gap-3 px-4 py-3 border-t border-gray-200 text-[13px] text-gray-500">
                    <span>
                        Page {current} of {pages}
                    </span>
                    <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setPage(current - 1)} disabled={current === 1} className={pageBtn} aria-label="Previous page">
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => setPage(current + 1)} disabled={current === pages} className={pageBtn} aria-label="Next page">
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </nav>
            )}
        </div>
    );
}
