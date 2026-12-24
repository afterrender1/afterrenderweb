"use client";
// Form kit for the dark auth pages (/signup, /login). 16px text on phones so iOS doesn't zoom.
import React, { forwardRef, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";

export const inputCls = (error) =>
    `w-full h-11 rounded-lg border bg-[#0f1116] px-3.5 text-base sm:text-[14px] text-white placeholder:text-white/30 outline-none transition-[border-color,box-shadow] duration-150 disabled:opacity-60 ${
        error ? "border-red-400/70 focus:ring-[3px] focus:ring-red-500/20" : "border-white/[0.08] hover:border-white/15 focus:border-[#4f8ef7] focus:ring-[3px] focus:ring-[#4f8ef7]/20"
    }`;

export function Field({ id, label, error, hint, action, children }) {
    return (
        <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <label htmlFor={id} className="block text-[13px] font-medium text-white/80">
                    {label}
                </label>
                {action}
            </div>
            {children}
            {error ? (
                <p id={`${id}-error`} className="mt-1.5 text-[12.5px] text-red-300">
                    {error}
                </p>
            ) : (
                hint && <p className="mt-1.5 text-[12.5px] text-white/40">{hint}</p>
            )}
        </div>
    );
}

export const TextInput = forwardRef(function TextInput({ id, error, className = "", ...props }, ref) {
    return (
        <input
            ref={ref}
            id={id}
            name={id}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={`${inputCls(error)} ${className}`}
            {...props}
        />
    );
});

export const PasswordInput = forwardRef(function PasswordInput({ id, error, ...props }, ref) {
    const [visible, setVisible] = useState(false);
    return (
        <div className="relative">
            <TextInput ref={ref} id={id} error={error} type={visible ? "text" : "password"} spellCheck={false} className="pr-11" {...props} />
            <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-white/40 hover:text-white/80"
                aria-label={visible ? "Hide password" : "Show password"}
            >
                {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
        </div>
    );
});

export function PrimaryButton({ loading, loadingText, children }) {
    return (
        <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#2156e0] to-[#5b9cf8] text-[14px] font-semibold text-white shadow-[0_10px_30px_-10px_rgba(59,130,246,0.75)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#4f8ef7]/40 disabled:cursor-wait disabled:opacity-75"
        >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? loadingText : children}
        </button>
    );
}

export function Notice({ type = "error", children }) {
    const ok = type === "success";
    const Icon = ok ? CheckCircle2 : AlertCircle;
    return (
        <div
            role={ok ? "status" : "alert"}
            className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] leading-relaxed ${
                ok ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200" : "border-red-400/25 bg-red-500/10 text-red-200"
            }`}
        >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${ok ? "text-emerald-300" : "text-red-300"}`} aria-hidden="true" />
            <div className="min-w-0">{children}</div>
        </div>
    );
}

// Page heading + one-line intro, same on every dark auth page
export function AuthHeading({ title, children }) {
    return (
        <div>
            <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.02em] sm:text-[32px]">{title}</h1>
            {children && <p className="mt-2 text-[14px] leading-relaxed text-white/55">{children}</p>}
        </div>
    );
}
