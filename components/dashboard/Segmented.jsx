"use client";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

// Segmented control for the customer dashboard: a quiet track with a raised pill that slides to the active option
// (motion layoutId; instant with reduced motion). `options`: [{ id, label, count?, icon? }]. `role`: "tablist" (tabs that
// filter a list) or "group" (a view switch, with aria-pressed).
export default function Segmented({ options, value, onChange, label, role = "tablist", className = "" }) {
    const group = usePillGroup();
    const tabs = role === "tablist";
    return (
        <div role={role} aria-label={label} className={`inline-flex h-9 max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-gray-100 p-1 no-scrollbar ${className}`}>
            {options.map(({ id, label: text, count, icon: Icon }) => {
                const on = id === value;
                return (
                    <button
                        key={id}
                        type="button"
                        {...(tabs ? { role: "tab", "aria-selected": on } : { "aria-pressed": on })}
                        onClick={() => onChange(id)}
                        className={`relative isolate inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${
                            on ? "text-gray-950" : "text-gray-500 hover:text-gray-800"
                        }`}
                    >
                        {on && <ActivePill layoutId={group} className="absolute inset-0 -z-10 rounded-lg bg-gray-200 ring-1 ring-inset ring-white/[0.06] shadow-[0_1px_2px_rgba(0,0,0,0.4)]" />}
                        {Icon && <Icon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />}
                        {text}
                        {count !== undefined && <span className={`tabular-nums text-[12px] ${on ? "text-gray-600" : "text-gray-400"}`}>{count}</span>}
                    </button>
                );
            })}
        </div>
    );
}
