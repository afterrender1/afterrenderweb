"use client";
// Detail-pane building blocks shared by the admin Payment requests and Users pages
import React from "react";
import { Copy } from "lucide-react";
import { Chip, Skeleton } from "./ui";
import { ActivePill, usePillGroup } from "@/components/ui/motion";
import { REQUEST_STATUSES } from "@/app/lib/checkout";

const STATUS_DOT = {
    new: "bg-blue-500",
    link_sent: "bg-amber-500",
    paid: "bg-emerald-500",
    cancelled: "bg-stone-400",
};
export const STATUS_LABEL = Object.fromEntries(REQUEST_STATUSES.map((s) => [s.id, s.label]));

// $15 test edit refunds: "Refund requested" needs the admin, "Refunded" is done
export const RefundChip = ({ refund }) =>
    refund ? (
        <span
            className={`inline-flex items-center h-5 px-1.5 rounded-md text-[11px] font-semibold ring-1 ring-inset ${
                refund.status === "requested" ? "bg-red-50 text-red-700 ring-red-600/20" : "bg-stone-100 text-stone-600 ring-stone-500/20"
            }`}
        >
            {refund.status === "requested" ? "Refund requested" : "Refunded"}
        </span>
    ) : null;

// Orders from the Apply for Ultimate Editing page (Standard, Premium, Dedicated)
export const AdsChip = ({ r }) =>
    r?.source === "ads" ? (
        <span className="inline-flex items-center h-5 px-1.5 rounded-md text-[11px] font-semibold ring-1 ring-inset bg-sky-50 text-sky-700 ring-sky-600/20">Ads</span>
    ) : null;

// Small colored dot + text
export const Dot = ({ className, children }) => (
    <span className="inline-flex items-center gap-1.5 text-xs text-stone-600 whitespace-nowrap">
        <span aria-hidden="true" className={`size-1.5 rounded-full ${className}`} />
        {children}
    </span>
);

// Payment request status as the Payment requests, Users and Renewals pages name it
export const REQUEST_LABEL = { new: "Needs link", link_sent: "Awaiting payment", paid: "Paid", cancelled: "Cancelled" };
export const RequestChip = ({ status, children }) => (
    <Chip dot={STATUS_DOT[status] || STATUS_DOT.new}>
        {REQUEST_LABEL[status] || REQUEST_LABEL.new}
        {children}
    </Chip>
);

export const RequestStatus = ({ status }) => <Dot className={STATUS_DOT[status] || STATUS_DOT.new}>{STATUS_LABEL[status] || "New"}</Dot>;

export const Section = ({ title, children }) => (
    <section className="pt-4 mt-4 border-t border-stone-200">
        <h3 className="text-xs font-medium text-stone-500 mb-2">{title}</h3>
        {children}
    </section>
);

// Label / value rows (falsy rows are skipped)
export const Rows = ({ rows }) => (
    <dl className="grid grid-cols-[110px_minmax(0,1fr)] sm:grid-cols-[150px_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
        {rows.filter(Boolean).map(([label, value]) => (
            <React.Fragment key={label}>
                <dt className="text-stone-500">{label}</dt>
                <dd className="text-stone-900 min-w-0 break-words">{value}</dd>
            </React.Fragment>
        ))}
    </dl>
);

export const Muted = ({ children }) => <span className="text-stone-400">{children}</span>;

export const CopyValue = ({ value, label, onCopy, href, mono }) => (
    <span className="flex items-center gap-1 min-w-0">
        {href ? (
            <a
                href={href}
                className={`truncate hover:underline ${mono ? "font-mono text-[12.5px]" : ""}`}
                target={href.startsWith("http") ? "_blank" : undefined}
                rel="noopener noreferrer"
            >
                {value}
            </a>
        ) : (
            <span className="truncate">{value}</span>
        )}
        <button
            type="button"
            onClick={() => onCopy(value, label)}
            className="shrink-0 p-1 rounded text-stone-400 hover:text-stone-900 hover:bg-stone-100 cursor-pointer"
            title={`Copy ${label.toLowerCase()}`}
            aria-label={`Copy ${label.toLowerCase()}`}
        >
            <Copy size={13} />
        </button>
    </span>
);

export const Stat = ({ label, value, hint, className = "" }) => (
    <div className={`px-4 py-3 min-w-0 border-stone-200 ${className}`}>
        <p className="text-xs text-stone-500 truncate">{label}</p>
        <p className="mt-1 text-xl font-semibold tracking-tight text-stone-900 tabular-nums truncate">{value}</p>
        {hint && <p className="text-[11px] text-stone-400 truncate">{hint}</p>}
    </div>
);

// Underlined filter tabs with counts
export const FilterTabs = ({ filters, active, counts, onChange, label }) => {
    const group = usePillGroup();
    return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-x-3.5 px-3 mt-2 border-b border-stone-200">
        {filters.map((f) => {
            const isActive = active === f.id;
            return (
                <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onChange(f.id)}
                    className={`relative shrink-0 py-2.5 text-xs transition-colors duration-200 cursor-pointer ${
                        isActive ? "text-stone-900 font-semibold" : "text-stone-500 hover:text-stone-800"
                    }`}
                >
                    {isActive && <ActivePill layoutId={group} className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-stone-900" />}
                    {f.label} <span className="tabular-nums text-stone-400">{counts[f.id] ?? 0}</span>
                </button>
            );
        })}
    </div>
    );
};

export const ListSkeleton = () => (
    <ul className="divide-y divide-stone-100" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="px-4 py-3 space-y-2">
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-3 w-20" />
            </li>
        ))}
    </ul>
);
