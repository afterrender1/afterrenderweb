"use client";
import React, { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { avatarSrc } from "@/app/lib/cloudinaryUrl";
import { ActivePill, usePillGroup } from "@/components/ui/motion";
import { X, Inbox, CheckCircle2, AlertTriangle, Info, RefreshCw, Search, ExternalLink, Loader2, MoreHorizontal } from "lucide-react";

/* ---------- Design tokens: stone palette, compact controls ----------
   text-base on mobile keeps iOS from zooming on focus; sm+ goes compact. */
export const inputClass =
    "h-10 w-full min-w-0 rounded-lg border border-stone-200 bg-white px-3 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors hover:border-stone-300 focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 disabled:opacity-50";

export const textareaClass = inputClass.replace("h-10 w-full", "w-full min-h-[96px] h-auto py-2 resize-y leading-relaxed");

export const selectClass = `${inputClass} appearance-none pr-8 cursor-pointer bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%2378716c' stroke-width='2' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")] bg-[length:16px] bg-[right_0.6rem_center] bg-no-repeat`;

export const labelClass = "block text-[13px] font-medium text-stone-700 mb-1.5";

const btnBase =
    "inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 cursor-pointer";

export const primaryBtn = `${btnBase} bg-stone-900 text-stone-50 hover:bg-stone-800`;
export const secondaryBtn = `${btnBase} bg-white border border-stone-200 text-stone-900 hover:bg-stone-50`;
export const ghostBtn = `${btnBase} text-stone-700 hover:bg-stone-100`;
export const dangerBtn = `${btnBase} bg-white border border-stone-200 text-red-600 hover:bg-red-50 hover:border-red-200`;
export const dangerSolidBtn = `${btnBase} bg-red-600 text-white hover:bg-red-700`;
export const iconBtn =
    "size-9 shrink-0 grid place-items-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900 transition-colors disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 cursor-pointer";
export const iconBtnDanger = iconBtn.replace("hover:bg-stone-100 hover:text-stone-900", "hover:bg-red-50 hover:text-red-600");

/* ---------- Small building blocks ---------- */
export const Card = ({ className = "", children }) => (
    <div className={`bg-white border border-stone-200 rounded-lg shadow-xs ${className}`}>{children}</div>
);

const BADGE = {
    default: "bg-stone-900 text-stone-50",
    success: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    warning: "bg-amber-50 text-amber-700 border border-amber-200",
    muted: "bg-stone-100 text-stone-600",
};

export const Badge = ({ variant = "muted", className = "", children }) => (
    <span className={`inline-flex items-center gap-1.5 h-5 px-2 rounded-md text-[11px] font-medium whitespace-nowrap ${BADGE[variant]} ${className}`}>
        {children}
    </span>
);

export const PageHeader = ({ title, description, actions }) => (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 mb-5 border-b border-stone-200">
        <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-stone-900 break-words">{title}</h1>
            {description && <p className="text-sm text-stone-500 mt-1 break-words">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
    </div>
);

export const EmptyState = ({ icon: Icon = Inbox, title, description, action }) => (
    <div className="flex flex-col items-center text-center px-4 py-14 sm:py-16 border border-dashed border-stone-300 rounded-lg bg-white">
        <div className="size-11 rounded-lg bg-stone-100 text-stone-600 grid place-items-center mb-4">
            <Icon size={20} />
        </div>
        <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
        {description && <p className="text-sm text-stone-500 mt-1 mb-5 max-w-sm break-words">{description}</p>}
        {action}
    </div>
);

export const Skeleton = ({ className = "" }) => <div className={`animate-pulse rounded-md bg-stone-200/70 ${className}`} />;

/* ---------- Surfaces shared by the redesigned pages ---------- */
export const Panel = ({ className = "", children, ...rest }) => (
    <div {...rest} className={`bg-white border border-stone-200 rounded-2xl shadow-[0_1px_2px_rgba(28,25,23,0.04)] ${className}`}>
        {children}
    </div>
);

// Bordered chip with a colored dot
export const Chip = ({ dot, children, title, className = "" }) => (
    <span title={title} className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-md border border-stone-200 bg-white text-xs font-medium text-stone-700 whitespace-nowrap ${className}`}>
        <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${dot}`} />
        {children}
    </span>
);

export const initials = (text = "") =>
    text
        .replace(/@.*/, "")
        .split(/[\s._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join("") || "?";

// Profile photo when the user has one (only our own Cloudinary avatars), otherwise initials
export const Avatar = ({ text, src, className = "size-10 text-sm" }) => {
    const photo = avatarSrc(src);
    return (
        <span aria-hidden="true" className={`relative shrink-0 grid place-items-center overflow-hidden rounded-full bg-stone-100 font-semibold text-stone-600 ${className}`}>
            {photo ? <Image src={photo} alt="" fill sizes="48px" className="object-cover" /> : initials(text)}
            <span className="absolute inset-0 rounded-full ring-1 ring-inset ring-stone-900/5" />
        </span>
    );
};

// Page title block used by the redesigned pages (no divider, larger type)
export const PageTitle = ({ title, description, actions }) => (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-7">
        <div className="min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-stone-900 break-words">{title}</h1>
            {description && <p className="text-[15px] text-stone-500 mt-1 break-words">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
    </div>
);

export const RefreshButton = ({ onClick, spinning, label = "Refresh" }) => (
    <button type="button" onClick={onClick} disabled={spinning} className={`${secondaryBtn} !h-10 !rounded-lg`}>
        <RefreshCw size={15} className={spinning ? "animate-spin" : ""} />
        {label}
    </button>
);

// KPI card. With onClick it becomes a filter toggle (aria-pressed); without, a plain tile.
export const StatCard = ({ icon: Icon, label, value, note, active = false, onClick }) => {
    const Tag = onClick ? "button" : "div";
    return (
        <Tag
            {...(onClick ? { type: "button", onClick, "aria-pressed": active } : {})}
            className={`group text-left flex flex-col bg-white border rounded-2xl p-4 sm:p-5 min-w-0 transition-[border-color,box-shadow] ${
                onClick ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20" : ""
            } ${
                active
                    ? "border-stone-900 shadow-[0_0_0_1px_rgba(28,25,23,1)]"
                    : `border-stone-200 shadow-[0_1px_2px_rgba(28,25,23,0.04)] ${onClick ? "hover:border-stone-300 hover:shadow-[0_4px_16px_-6px_rgba(28,25,23,0.12)]" : ""}`
            }`}
        >
            <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-stone-500 truncate">{label}</span>
                {Icon && <Icon size={16} strokeWidth={1.75} className={`shrink-0 transition-colors ${active ? "text-stone-900" : "text-stone-400 group-hover:text-stone-900"}`} />}
            </span>
            <span className="mt-3 text-[22px] sm:text-[28px] leading-none font-semibold tracking-tight text-stone-900 tabular-nums truncate">{value}</span>
            {note && <span className="mt-2.5 sm:mt-3 text-xs text-stone-500 line-clamp-2 sm:truncate">{note}</span>}
        </Tag>
    );
};

export const StatGrid = ({ children }) => <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">{children}</div>;

export const StatGridSkeleton = ({ count = 4 }) => (
    <StatGrid>
        {Array.from({ length: count }).map((_, i) => (
            <Skeleton key={i} className="h-[112px] sm:h-[126px] rounded-2xl" />
        ))}
    </StatGrid>
);

export const SearchField = ({ value, onChange, placeholder, label }) => (
    <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden="true" />
        <input
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label={label}
            className="h-10 w-full rounded-lg border border-stone-200 bg-white pl-9 pr-9 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors hover:border-stone-300 focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
            <button
                type="button"
                onClick={() => onChange("")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-stone-400 hover:text-stone-700 cursor-pointer"
                aria-label="Clear search"
            >
                <X size={14} />
            </button>
        )}
    </div>
);

// Wrapping filter pills with counts
export const FilterPills = ({ filters, active, counts, onChange, label }) => {
    const group = usePillGroup();
    return (
    <div role="tablist" aria-label={label} className="mt-3 flex flex-wrap gap-1.5">
        {filters.map((f) => {
            const isActive = active === f.id;
            return (
                <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onChange(f.id)}
                    className={`relative isolate shrink-0 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 ${
                        isActive ? "pill-inverse bg-stone-100 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
                    }`}
                >
                    {isActive && <ActivePill layoutId={group} className="absolute inset-0 -z-10 rounded-lg bg-stone-900" />}
                    {f.label}
                    <span className={`tabular-nums text-xs ${isActive ? "text-white/60" : "text-stone-400"}`}>{counts[f.id] ?? 0}</span>
                </button>
            );
        })}
    </div>
    );
};

// Empty list result with an optional "Clear filters" action
export const NoMatches = ({ hint, onClear }) => (
    <div className="px-6 py-12 text-center">
        <p className="text-sm font-medium text-stone-900">Nothing matches</p>
        <p className="mt-1 text-sm text-stone-500">{hint}</p>
        {onClear && (
            <button type="button" onClick={onClear} className={`${secondaryBtn} !rounded-lg mt-4`}>
                Clear filters
            </button>
        )}
    </div>
);

// Placeholder for the desktop detail pane
export const SelectPrompt = ({ icon: Icon, title, description }) => (
    <div className="py-20 flex flex-col items-center text-center">
        <span className="size-12 grid place-items-center rounded-full bg-stone-100 text-stone-500">
            <Icon size={20} strokeWidth={1.75} />
        </span>
        <p className="mt-4 text-sm font-semibold text-stone-900">{title}</p>
        <p className="mt-1 max-w-xs text-sm text-stone-500">{description}</p>
    </div>
);

// Titled box inside a detail pane
export const Block = ({ title, action, children, className = "" }) => (
    <section className={`rounded-xl border border-stone-200 p-4 ${className}`}>
        <div className="flex items-center justify-between gap-3 mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">{title}</h3>
            {action}
        </div>
        {children}
    </section>
);

/* ---------- Toast (bottom-right) ----------
   toast: { type?: "success" | "error" | "info", title?, message, action?: { label, href } }. Errors and toasts with a link stay up longer. */
const TOAST = {
    success: { icon: CheckCircle2, ring: "bg-emerald-50 text-emerald-600", title: "Done", bar: "bg-emerald-500" },
    error: { icon: AlertTriangle, ring: "bg-red-50 text-red-600", title: "Something went wrong", bar: "bg-red-500" },
    info: { icon: Info, ring: "bg-stone-100 text-stone-600", title: "Heads up", bar: "bg-stone-400" },
};

// A fresh key per toast object, so the countdown bar restarts even when the same text repeats
const toastKeys = new WeakMap();
let toastSeq = 0;
const toastKey = (t) => {
    if (!toastKeys.has(t)) toastKeys.set(t, ++toastSeq);
    return toastKeys.get(t);
};

export const Snackbar = ({ toast, onClose }) => {
    const duration = toast?.type === "error" || toast?.action ? 6000 : 4000;
    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(onClose, duration);
        return () => clearTimeout(t);
    }, [toast, onClose, duration]);

    if (!toast) return null;
    const kind = TOAST[toast.type] || TOAST.success;
    const Icon = kind.icon;
    return (
        <div
            key={toastKey(toast)}
            role={toast.type === "error" ? "alert" : "status"}
            aria-live={toast.type === "error" ? "assertive" : "polite"}
            className="fixed inset-x-4 sm:inset-x-auto sm:right-6 sm:w-[380px] z-[70] bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-6 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-[0_12px_32px_-8px_rgba(28,25,23,0.18),0_2px_6px_rgba(28,25,23,0.06)] animate-[toast-in_220ms_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:animate-none"
        >
            <style>{`@keyframes toast-in{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}@keyframes toast-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}`}</style>
            <div className="flex items-start gap-3 p-3.5 pr-2.5">
                <span className={`size-8 shrink-0 grid place-items-center rounded-full ${kind.ring}`}>
                    <Icon size={17} strokeWidth={2} aria-hidden="true" />
                </span>
                <div className="flex-1 min-w-0 pt-0.5">
                    <p className="text-sm font-semibold text-stone-900">{toast.title || kind.title}</p>
                    {toast.message && <p className="mt-0.5 text-sm text-stone-600 break-words">{toast.message}</p>}
                    {toast.action?.href && (
                        <a
                            href={toast.action.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-stone-900 underline underline-offset-2 decoration-stone-300 hover:decoration-stone-900"
                        >
                            {toast.action.label}
                            <ExternalLink size={13} aria-hidden="true" />
                        </a>
                    )}
                </div>
                <button onClick={onClose} className="p-1.5 rounded-md text-stone-400 hover:text-stone-900 hover:bg-stone-100 cursor-pointer shrink-0" aria-label="Dismiss" title="Dismiss">
                    <X size={15} />
                </button>
            </div>
            <span
                aria-hidden="true"
                className={`block h-0.5 origin-left ${kind.bar} opacity-60 motion-reduce:hidden`}
                style={{ animation: `toast-bar ${duration}ms linear forwards` }}
            />
        </div>
    );
};

/* ---------- Modal: bottom sheet on phones, centered dialog on sm+ ----------
   `className` sizes the dialog (e.g. "sm:max-w-3xl"); put modalPanel on the child. */
export const modalPanel =
    "w-full max-h-[92dvh] sm:max-h-[88dvh] flex flex-col overflow-hidden bg-white rounded-t-2xl sm:rounded-2xl shadow-[0_24px_64px_-16px_rgba(28,25,23,0.35)] ring-1 ring-stone-900/5 pb-[env(safe-area-inset-bottom)] sm:pb-0";

// Ref-counted page scroll lock, so stacked dialogs/drawers can never leave the page stuck unscrollable
let lockCount = 0;
let savedBody = null;
export const lockPageScroll = () => {
    const { body, documentElement } = document;
    if (lockCount++ === 0) {
        savedBody = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
        // Keep layout from jumping when the scrollbar disappears
        const scrollbar = window.innerWidth - documentElement.clientWidth;
        body.style.overflow = "hidden";
        if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    }
    return () => {
        if (--lockCount === 0 && savedBody) {
            body.style.overflow = savedBody.overflow;
            body.style.paddingRight = savedBody.paddingRight;
            savedBody = null;
        }
    };
};

// Open dialogs in the order they opened; only the top one reacts to Escape
const modalStack = [];

export const Modal = ({ onClose, children, className = "" }) => {
    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        const token = {};
        modalStack.push(token);
        const unlock = lockPageScroll();
        const onKey = (e) => {
            if (e.key !== "Escape" || modalStack[modalStack.length - 1] !== token) return;
            // Stops the dialog underneath from also closing on this same key press
            e.stopImmediatePropagation();
            onCloseRef.current();
        };
        window.addEventListener("keydown", onKey);
        return () => {
            unlock();
            window.removeEventListener("keydown", onKey);
            const i = modalStack.indexOf(token);
            if (i !== -1) modalStack.splice(i, 1);
        };
    }, []);

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true">
            <div className="motion-fade absolute inset-0 bg-stone-950/40 backdrop-blur-sm" onClick={onClose} />
            <div className={`motion-pop relative w-full min-w-0 ${className}`}>{children}</div>
        </div>
    );
};

export const ModalHeader = ({ title, onClose, disabled = false, children }) => (
    <div className="flex items-center gap-3 px-4 sm:px-6 h-16 border-b border-stone-100 shrink-0">
        <h2 className="flex-1 min-w-0 text-[17px] font-semibold tracking-tight text-stone-900 truncate" title={typeof title === "string" ? title : undefined}>
            {title}
        </h2>
        {children}
        <button type="button" onClick={onClose} disabled={disabled} className={`${iconBtn} -mr-2`} aria-label="Close" title="Close">
            <X size={18} />
        </button>
    </div>
);

export const ModalBody = ({ className = "", children }) => (
    <div className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-5 ${className}`}>{children}</div>
);

export const ModalFooter = ({ children }) => (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end px-4 sm:px-6 py-3.5 border-t border-stone-100 bg-stone-50/70 shrink-0 [&>button]:w-full sm:[&>button]:w-auto">
        {children}
    </div>
);

export const friendlyError = (err, fallback = "Something went wrong.") => {
    if (err?.message === "Failed to fetch") return "Network error — check your connection.";
    return err?.message || fallback;
};

// fetch wrapper: always resolves to parsed JSON or throws a readable Error
export const api = async (url, options = {}) => {
    const res = await fetch(url, {
        ...options,
        headers: options.body ? { "Content-Type": "application/json" } : undefined,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
        const err = new Error(
            res.status === 401 ? "Session expired — please log in again." : data?.error || `Request failed (${res.status})`
        );
        // SWR's error handlers use this to spot an expired session
        err.status = res.status;
        // Extra fields from the API (e.g. `code`), for callers that react to a specific refusal
        err.data = data;
        throw err;
    }
    return data;
};

export const fetcher = (url) => api(url);

/* ---------- Confirmation dialog ----------
   tone "danger" uses a red confirm button and icon. `children` explains what will happen. */
export const ConfirmDialog = ({ title, children, confirmLabel, busyLabel, onConfirm, onClose, busy = false, tone = "default", icon: Icon = AlertTriangle }) => {
    const danger = tone === "danger";
    return (
        <Modal onClose={() => !busy && onClose()} className="sm:max-w-md">
            <div className={modalPanel}>
                <ModalHeader title={title} onClose={onClose} disabled={busy} />
                <ModalBody>
                    <div className="flex gap-3">
                        <span className={`size-10 shrink-0 grid place-items-center rounded-full ${danger ? "bg-red-50 text-red-600" : "bg-stone-100 text-stone-700"}`}>
                            <Icon size={18} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1 space-y-3 text-sm text-stone-600">{children}</div>
                    </div>
                </ModalBody>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
                        Cancel
                    </button>
                    <button type="button" onClick={onConfirm} disabled={busy} className={danger ? dangerSolidBtn : primaryBtn}>
                        {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                        {busy && busyLabel ? busyLabel : confirmLabel}
                    </button>
                </ModalFooter>
            </div>
        </Modal>
    );
};

/* ---------- Overflow ("more") menu ----------
   items: { label, icon?, onClick?, href?, download?, danger?, disabled? } or "divider"; falsy items are skipped. */
export const OverflowMenu = ({ items, label = "More actions", className = "" }) => {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const triggerRef = useRef(null);
    const menuId = useId();
    const list = items.filter(Boolean).filter((it, i, arr) => it !== "divider" || (i > 0 && i < arr.length - 1 && arr[i - 1] !== "divider"));

    useEffect(() => {
        if (!open) return;
        const onDown = (e) => rootRef.current && !rootRef.current.contains(e.target) && setOpen(false);
        document.addEventListener("pointerdown", onDown);
        return () => document.removeEventListener("pointerdown", onDown);
    }, [open]);

    if (!list.length) return null;
    const close = () => {
        setOpen(false);
        triggerRef.current?.focus();
    };
    return (
        <div
            ref={rootRef}
            className={`relative ${className}`}
            onKeyDown={(e) => {
                if (e.key === "Escape" && open) {
                    // Keeps a surrounding dialog open
                    e.stopPropagation();
                    close();
                }
            }}
        >
            <button
                ref={triggerRef}
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                aria-label={label}
                title={label}
                className={`${iconBtn} border border-stone-200 bg-white !size-10`}
            >
                <MoreHorizontal size={17} aria-hidden="true" />
            </button>
            {open && (
                <div
                    id={menuId}
                    role="menu"
                    aria-label={label}
                    className="motion-drop absolute right-0 top-full mt-1.5 z-40 min-w-[230px] max-w-[min(300px,calc(100vw-2rem))] rounded-xl border border-stone-200 bg-white p-1 shadow-[0_12px_32px_-8px_rgba(28,25,23,0.18),0_2px_6px_rgba(28,25,23,0.06)]"
                >
                    {list.map((it, i) => {
                        if (it === "divider") return <div key={`d${i}`} role="separator" className="my-1 h-px bg-stone-100" />;
                        const Icon = it.icon;
                        const cls = `w-full flex items-center gap-2.5 px-3 h-9 rounded-lg text-sm text-left whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none ${
                            it.danger ? "text-red-600 hover:bg-red-50 focus-visible:bg-red-50" : "text-stone-700 hover:bg-stone-100 focus-visible:bg-stone-100"
                        }`;
                        const body = (
                            <>
                                {Icon && <Icon size={15} className="shrink-0" aria-hidden="true" />}
                                <span className="truncate">{it.label}</span>
                            </>
                        );
                        return it.href ? (
                            <a key={it.label} role="menuitem" href={it.href} download={it.download || undefined} onClick={() => setOpen(false)} className={cls}>
                                {body}
                            </a>
                        ) : (
                            <button
                                key={it.label}
                                type="button"
                                role="menuitem"
                                disabled={it.disabled}
                                onClick={() => {
                                    setOpen(false);
                                    it.onClick?.();
                                }}
                                className={cls}
                            >
                                {body}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

/* ---------- Tabs (underlined; arrow keys move between tabs) ----------
   tabs: { id, label, count? }. Give each panel id `${idPrefix}-panel-${id}` and aria-labelledby `${idPrefix}-tab-${id}`. */
export const Tabs = ({ tabs, active, onChange, label, idPrefix }) => {
    const group = usePillGroup();
    const onKey = (e) => {
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const i = tabs.findIndex((t) => t.id === active);
        const next = tabs[(i + step + tabs.length) % tabs.length];
        onChange(next.id);
        document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus();
    };
    return (
        <div role="tablist" aria-label={label} onKeyDown={onKey} className="no-scrollbar flex gap-6 overflow-x-auto overflow-y-hidden border-b border-stone-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((t) => {
                const isActive = t.id === active;
                return (
                    <button
                        key={t.id}
                        id={`${idPrefix}-tab-${t.id}`}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-controls={`${idPrefix}-panel-${t.id}`}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => onChange(t.id)}
                        className={`relative shrink-0 inline-flex items-center gap-1.5 h-11 text-sm whitespace-nowrap transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:text-stone-900 ${
                            isActive ? "text-stone-900 font-semibold" : "text-stone-500 font-medium hover:text-stone-900"
                        }`}
                    >
                        {isActive && <ActivePill layoutId={group} className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-stone-900" />}
                        {t.label}
                        {t.count !== undefined && <span className={`tabular-nums text-xs ${isActive ? "text-stone-500" : "text-stone-400"}`}>{t.count}</span>}
                    </button>
                );
            })}
        </div>
    );
};

// Small text link with an arrow, for "View customer" / "View payment request"
export const linkBtn =
    "inline-flex items-center gap-1 text-[13px] font-semibold text-stone-900 underline-offset-4 decoration-stone-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 rounded";
