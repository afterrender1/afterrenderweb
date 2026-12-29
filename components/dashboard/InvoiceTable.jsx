"use client";
import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Download, ExternalLink, Eye, Search, X } from "lucide-react";
import { formatUsd, requestBillingText } from "@/app/lib/checkout";
import { formatDayTime } from "@/app/lib/subscriptions";
import { InvoiceStatus } from "./billingUi";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

const TABS = [
    { id: "all", label: "All invoices", match: () => true },
    { id: "paid", label: "Paid", match: (r) => r.status === "paid" },
    { id: "due", label: "Due", match: (r) => r.status === "new" || r.status === "link_sent" },
    { id: "cancelled", label: "Cancelled", match: (r) => r.status === "cancelled" },
];
const PAGE_SIZES = [10, 15, 25];

const describe = (r) => `${r.itemName}${r.kind === "renewal" ? " (renewal)" : ""}`;
const time = (value) => new Date(value).getTime();

const SORTS = {
    date: (a, b) => time(a.createdAt) - time(b.createdAt),
    invoice: (a, b) => String(a.invoiceNumber || "").localeCompare(String(b.invoiceNumber || ""), undefined, { numeric: true }),
    amount: (a, b) => a.total - b.total,
    status: (a, b) => a.status.localeCompare(b.status),
};

function SortHead({ id, sort, onSort, children }) {
    const active = sort.key === id;
    const Icon = !active ? ChevronsUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
    return (
        <th className="px-4 py-3 font-medium" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
            <button type="button" onClick={() => onSort(id)} className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer">
                {children}
                <Icon className={`w-3.5 h-3.5 ${active ? "text-gray-900" : "text-gray-400"}`} aria-hidden="true" />
            </button>
        </th>
    );
}

const pdfBtn =
    "inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-gray-200 bg-white text-[12.5px] font-semibold text-gray-800 hover:bg-gray-50 hover:border-gray-300 transition-[background-color,border-color,transform] duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-gray-400/30 whitespace-nowrap";

const Actions = ({ r }) => (
    <div className="inline-flex flex-wrap items-center gap-1.5">
        {r.status === "link_sent" && r.paymentLink && (
            <a
                href={r.paymentLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[12.5px] font-bold text-[#0A2540] hover:brightness-105"
            >
                Pay invoice
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
        )}
        <a
            href={`/api/dashboard/invoices/${r._id}?view=1`}
            target="_blank"
            rel="noopener noreferrer"
            className={pdfBtn}
            aria-label={`View PDF for ${r.invoiceNumber || "invoice"} in a new tab`}
        >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            View
        </a>
        <a
            href={`/api/dashboard/invoices/${r._id}`}
            download
            className={pdfBtn}
            aria-label={`Download PDF for ${r.invoiceNumber || "invoice"}`}
        >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download
        </a>
    </div>
);

const pageBtn = "grid place-items-center size-8 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer";

// Invoices list: status tabs with counts, search, sortable columns, page size and pagination.
// Table on larger screens, cards on phones. Times are US Eastern.
export default function InvoiceTable({ invoices }) {
    const pillGroup = usePillGroup();
    const [tab, setTab] = useState("all");
    const [query, setQuery] = useState("");
    const [sort, setSort] = useState({ key: "date", dir: "desc" });
    const [pageSize, setPageSize] = useState(10);
    const [page, setPage] = useState(1);

    const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.id, invoices.filter(t.match).length])), [invoices]);

    const rows = useMemo(() => {
        const q = query.trim().toLowerCase();
        const match = TABS.find((t) => t.id === tab).match;
        const list = invoices.filter((r) => match(r) && (!q || [r.invoiceNumber, r.itemName, r.periodLabel, String(r.total)].some((v) => String(v || "").toLowerCase().includes(q))));
        return list.sort((a, b) => (sort.dir === "asc" ? 1 : -1) * SORTS[sort.key](a, b));
    }, [invoices, tab, query, sort]);

    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    const current = Math.min(page, pages);
    const visible = rows.slice((current - 1) * pageSize, current * pageSize);
    const from = rows.length ? (current - 1) * pageSize + 1 : 0;

    // Any filter change goes back to page 1
    const changeTab = (id) => {
        setTab(id);
        setPage(1);
    };
    const changeQuery = (value) => {
        setQuery(value);
        setPage(1);
    };
    const changeSize = (value) => {
        setPageSize(value);
        setPage(1);
    };
    const onSort = (key) => {
        setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "date" ? "desc" : "asc" }));
        setPage(1);
    };

    // Page numbers with gaps: 1 … 4 5 6 … 12
    const numbers = useMemo(() => {
        const keep = [...new Set([1, pages, current - 1, current, current + 1].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
        const out = [];
        keep.forEach((n, i) => {
            if (i && n - keep[i - 1] > 1) out.push(`gap-${n}`);
            out.push(n);
        });
        return out;
    }, [pages, current]);

    return (
        <div className="rounded-xl bg-white border border-gray-200 overflow-hidden">
            {/* Tabs */}
            <div role="tablist" aria-label="Filter invoices" className="flex gap-1 overflow-x-auto md:overflow-visible px-3 pt-2 border-b border-gray-200 no-scrollbar">
                {TABS.map((t) => {
                    const active = tab === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => changeTab(t.id)}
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

            {/* Search + page size */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-3 sm:p-4">
                <div className="relative sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => changeQuery(e.target.value)}
                        placeholder="Search invoice"
                        aria-label="Search invoices"
                        className="w-full h-10 rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-9 text-base sm:text-[14px] outline-none transition-colors placeholder:text-gray-400 hover:border-gray-300 focus:border-[#48A2FF] focus:bg-white focus:ring-[3px] focus:ring-[#48A2FF]/25"
                    />
                    {query && (
                        <button type="button" onClick={() => changeQuery("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-gray-400 hover:text-gray-700 cursor-pointer" aria-label="Clear search">
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
                <div className="flex items-center gap-2 text-[13px] text-gray-500">
                    <label htmlFor="inv-size">Showing</label>
                    <select
                        id="inv-size"
                        value={pageSize}
                        onChange={(e) => changeSize(Number(e.target.value))}
                        className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-[13px] text-gray-900 outline-none focus:border-[#48A2FF] cursor-pointer"
                    >
                        {PAGE_SIZES.map((n) => (
                            <option key={n} value={n}>
                                {n}
                            </option>
                        ))}
                    </select>
                    <span>
                        of {rows.length} result{rows.length === 1 ? "" : "s"}
                    </span>
                </div>
            </div>

            {visible.length === 0 ? (
                <p className="px-4 py-14 text-center text-[14px] text-gray-500 border-t border-gray-100">No invoices match this filter.</p>
            ) : (
                <>
                    {/* Desktop table */}
                    <table className="hidden md:table w-full text-[13.5px]">
                        <thead className="text-left text-[12.5px] text-gray-500 border-y border-gray-200 bg-gray-50/60">
                            <tr>
                                <SortHead id="invoice" sort={sort} onSort={onSort}>
                                    Invoice
                                </SortHead>
                                <th className="px-4 py-3 font-medium">Description</th>
                                <SortHead id="amount" sort={sort} onSort={onSort}>
                                    Amount
                                </SortHead>
                                <SortHead id="date" sort={sort} onSort={onSort}>
                                    Created
                                </SortHead>
                                <th className="px-4 py-3 font-medium">Paid on</th>
                                <SortHead id="status" sort={sort} onSort={onSort}>
                                    Status
                                </SortHead>
                                <th className="px-4 py-3 font-medium text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {visible.map((r) => (
                                <tr key={r._id} className="hover:bg-gray-50/60 transition-colors">
                                    <td className="px-4 py-3.5 font-semibold text-gray-950 whitespace-nowrap">{r.invoiceNumber || "—"}</td>
                                    <td className="px-4 py-3.5">
                                        <p className="text-gray-900">{describe(r)}</p>
                                        <p className="text-[12.5px] text-gray-500">{requestBillingText(r)}</p>
                                    </td>
                                    <td className="px-4 py-3.5 font-semibold text-gray-950 tabular-nums whitespace-nowrap">{formatUsd(r.total)}</td>
                                    <td className="px-4 py-3.5 text-gray-600 whitespace-nowrap">{formatDayTime(r.createdAt)}</td>
                                    <td className="px-4 py-3.5 text-gray-600 whitespace-nowrap">{r.paidAt ? formatDayTime(r.paidAt) : "—"}</td>
                                    <td className="px-4 py-3.5">
                                        <InvoiceStatus status={r.status} />
                                    </td>
                                    <td className="px-4 py-3.5 text-right">
                                        <Actions r={r} />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {/* Phones */}
                    <ul className="md:hidden divide-y divide-gray-100 border-t border-gray-200">
                        {visible.map((r) => (
                            <li key={r._id} className="p-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-gray-950">{r.invoiceNumber || "—"}</p>
                                        <p className="text-[12.5px] text-gray-500">{formatDayTime(r.createdAt)}</p>
                                    </div>
                                    <InvoiceStatus status={r.status} />
                                </div>
                                <p className="mt-2 text-[14px] text-gray-900">{describe(r)}</p>
                                <p className="text-[12.5px] text-gray-500">
                                    {requestBillingText(r)}
                                    {r.paidAt && ` · paid ${formatDayTime(r.paidAt)}`}
                                </p>
                                <div className="mt-3 flex items-center justify-between gap-3">
                                    <span className="text-[16px] font-bold text-gray-950 tabular-nums">{formatUsd(r.total)}</span>
                                    <Actions r={r} />
                                </div>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            {/* Pagination */}
            {pages > 1 && (
                <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-gray-200 text-[13px] text-gray-500">
                    <span>
                        {from}–{Math.min(current * pageSize, rows.length)} of {rows.length}
                    </span>
                    <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setPage(current - 1)} disabled={current === 1} className={pageBtn} aria-label="Previous page">
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        {numbers.map((n) =>
                            typeof n === "string" ? (
                                <span key={n} className="px-1 text-gray-400" aria-hidden="true">
                                    …
                                </span>
                            ) : (
                                <button
                                    key={n}
                                    type="button"
                                    onClick={() => setPage(n)}
                                    aria-current={n === current ? "page" : undefined}
                                    className={`min-w-8 h-8 px-2 rounded-lg text-[13px] font-medium cursor-pointer ${n === current ? "bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[#0A2540] font-bold" : "text-gray-700 hover:bg-gray-100"}`}
                                >
                                    {n}
                                </button>
                            )
                        )}
                        <button type="button" onClick={() => setPage(current + 1)} disabled={current === pages} className={pageBtn} aria-label="Next page">
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </nav>
            )}
        </div>
    );
}
