"use client";
// Small form kit for the customer pages (login, password, profile). 16px text on phones so iOS doesn't zoom.
import React, { forwardRef, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";

const base =
    "w-full h-10 rounded-lg border bg-white px-3 text-base sm:text-[14px] text-gray-950 placeholder:text-gray-400 outline-none transition-[border-color,box-shadow] duration-150 disabled:bg-gray-50 disabled:text-gray-500";
const state = (hasError) =>
    hasError
        ? "border-red-400 focus:ring-[3px] focus:ring-red-500/15"
        : "border-gray-300 hover:border-gray-400 focus:border-[#1747A6] focus:ring-[3px] focus:ring-[#1747A6]/15";

export function Field({ id, label, error, hint, action, children }) {
    return (
        <div>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <label htmlFor={id} className="text-[13px] font-medium text-gray-700">
                    {label}
                </label>
                {action}
            </div>
            {children}
            {error ? (
                <p id={`${id}-error`} className="mt-1.5 text-[12.5px] text-red-600">
                    {error}
                </p>
            ) : (
                hint && <p className="mt-1.5 text-[12.5px] text-gray-500">{hint}</p>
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
            className={`${base} ${state(error)} ${className}`}
            {...props}
        />
    );
});

export const PasswordInput = forwardRef(function PasswordInput({ id, error, ...props }, ref) {
    const [visible, setVisible] = useState(false);
    return (
        <div className="relative">
            <TextInput ref={ref} id={id} error={error} type={visible ? "text" : "password"} className="pr-10" spellCheck={false} {...props} />
            <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 grid place-items-center w-9 h-9 rounded-md text-gray-400 hover:text-gray-700 cursor-pointer"
                aria-label={visible ? "Hide password" : "Show password"}
                title={visible ? "Hide password" : "Show password"}
            >
                {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
        </div>
    );
});

export function SubmitButton({ loading, children, loadingText, className = "w-full" }) {
    return (
        <button
            type="submit"
            disabled={loading}
            className={`inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#1747A6] text-white text-[14px] font-semibold hover:bg-[#123C8F] active:bg-[#0F3378] transition-[color,background-color,transform] duration-200 ease-out active:scale-[0.98] disabled:opacity-70 cursor-pointer disabled:cursor-wait focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1747A6]/30 ${className}`}
        >
            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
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
                ok ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-red-50 border-red-200 text-red-800"
            }`}
        >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${ok ? "text-emerald-600" : "text-red-500"}`} aria-hidden="true" />
            <div className="min-w-0">{children}</div>
        </div>
    );
}
