"use client";
// Shared pieces of the admin email modals (payment link, login details): a mail-client style
// header box, field errors, the Write / Preview switch and the preview pane.
import React from "react";
import { AlertCircle } from "lucide-react";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

export const bareInput =
    "w-full h-11 bg-transparent text-base sm:text-sm text-stone-900 placeholder:text-stone-400 outline-none disabled:opacity-60";

// One line of the mail header box: inline label on the left, borderless input on the right
export const HeaderRow = ({ id, label, error, children }) => (
    <div className={`flex items-center gap-3 px-3 min-h-11 ${error ? "bg-red-50/60" : ""}`}>
        <label htmlFor={id} className="w-16 shrink-0 text-[13px] text-stone-500">
            {label}
        </label>
        <div className="flex-1 min-w-0 flex items-center gap-1">{children}</div>
    </div>
);

export const HeaderBox = ({ children }) => (
    <div className="rounded-md border border-stone-200 bg-white divide-y divide-stone-200 focus-within:border-stone-300">{children}</div>
);

export const FieldError = ({ id, children }) =>
    children ? (
        <p id={id} className="flex items-center gap-1.5 text-xs text-red-600">
            <AlertCircle size={13} className="shrink-0" />
            {children}
        </p>
    ) : null;

export const textareaClass = (hasError) =>
    `w-full rounded-md border bg-white px-3 py-2.5 text-base sm:text-sm leading-relaxed text-stone-900 outline-none resize-y transition-colors focus:ring-2 disabled:opacity-60 ${
        hasError ? "border-red-300 focus:ring-red-500/10" : "border-stone-200 hover:border-stone-300 focus:border-stone-400 focus:ring-stone-900/10"
    }`;

const TABS = [
    { id: "write", label: "Write" },
    { id: "preview", label: "Preview" },
];

// `size="sm"` sits in the modal header (sm+), `size="lg"` is the full-width version for phones
export const ComposeTabs = ({ tab, onChange, size = "sm", className = "" }) => {
    const group = usePillGroup();
    return (
    <div
        role="tablist"
        aria-label="Write or preview"
        className={`p-0.5 rounded-md bg-stone-100 font-medium ${size === "lg" ? "grid grid-cols-2 text-sm" : "flex text-xs"} ${className}`}
    >
        {TABS.map((t) => (
            <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => onChange(t.id)}
                className={`relative isolate ${size === "lg" ? "h-9" : "h-7 px-3"} rounded cursor-pointer transition-colors duration-200 ${
                    tab === t.id ? "text-stone-900" : "text-stone-500 hover:text-stone-800"
                }`}
            >
                {tab === t.id && <ActivePill layoutId={group} className="absolute inset-0 -z-10 rounded bg-white shadow-xs" />}
                {t.label}
            </button>
        ))}
    </div>
    );
};

// The exact HTML the customer receives, sandboxed, under a From / To / Subject strip
export const EmailPreview = ({ html, to, subject }) => (
    <div className="rounded-md border border-stone-200 overflow-hidden">
        <dl className="bg-stone-50 border-b border-stone-200 px-3 py-2 text-xs space-y-1">
            {[
                ["From", "AfterRender"],
                ["To", to || "—"],
                ["Subject", subject || "—"],
            ].map(([k, v]) => (
                <div key={k} className="flex gap-3">
                    <dt className="w-14 shrink-0 text-stone-500">{k}</dt>
                    <dd className="min-w-0 truncate text-stone-900">{v}</dd>
                </div>
            ))}
        </dl>
        <iframe title="Email preview" srcDoc={html} sandbox="" className="block w-full h-[460px] bg-[#f4f4f2]" />
    </div>
);
