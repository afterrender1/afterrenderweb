"use client";
// Small form kit for the customer auth pages (light, compact, 16px text on phones so iOS doesn't zoom)
import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";

const base =
    "w-full h-11 rounded-[10px] border bg-white px-3.5 text-base sm:text-[14px] text-gray-950 placeholder:text-gray-400 outline-none transition-[border-color,box-shadow] duration-150 disabled:opacity-60";
const state = (hasError) =>
    hasError
        ? "border-red-300 focus:border-red-400 focus:ring-4 focus:ring-red-500/10"
        : "border-gray-200 hover:border-gray-300 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/[0.06]";

export function Field({ id, label, error, hint, action, children }) {
    return (
        <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor={id} className="text-[13px] font-medium text-gray-800">
                    {label}
                </label>
                {action}
            </div>
            {children}
            {error ? (
                <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1 text-[12.5px] text-red-600">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {error}
                </p>
            ) : (
                hint && <p className="mt-1.5 text-[12.5px] text-gray-500">{hint}</p>
            )}
        </div>
    );
}

export function TextInput({ id, error, className = "", ...props }) {
    return (
        <input
            id={id}
            name={id}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={`${base} ${state(error)} ${className}`}
            {...props}
        />
    );
}

export function PasswordInput({ id, error, ...props }) {
    const [visible, setVisible] = useState(false);
    return (
        <div className="relative">
            <TextInput id={id} error={error} type={visible ? "text" : "password"} className="pr-11" spellCheck={false} {...props} />
            <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                className="absolute right-1 top-1/2 -translate-y-1/2 grid place-items-center w-9 h-9 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-50 cursor-pointer"
                aria-label={visible ? "Hide password" : "Show password"}
                title={visible ? "Hide password" : "Show password"}
            >
                {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
        </div>
    );
}

export function SubmitButton({ loading, children, loadingText }) {
    return (
        <button
            type="submit"
            disabled={loading}
            className="flex items-center justify-center gap-2 w-full h-11 rounded-[10px] bg-gray-950 text-white text-[14px] font-semibold hover:bg-black active:scale-[0.99] transition-all disabled:opacity-70 disabled:active:scale-100 cursor-pointer disabled:cursor-wait"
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
            className={`flex items-start gap-2 rounded-[10px] border px-3.5 py-2.5 text-[13px] leading-relaxed ${
                ok ? "bg-emerald-50 border-emerald-100 text-emerald-800" : "bg-red-50 border-red-100 text-red-700"
            }`}
        >
            <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{children}</span>
        </div>
    );
}
