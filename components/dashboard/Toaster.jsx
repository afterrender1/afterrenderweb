"use client";
// Small toast system for the customer dashboard: useToast().success("Saved") / .error("…")
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

const ToastContext = createContext(null);
const DURATION = 4000;

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const idRef = useRef(0);

    const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);
    const push = useCallback(
        (type, message) => {
            const id = ++idRef.current;
            setToasts((list) => [...list.slice(-2), { id, type, message }]);
            setTimeout(() => dismiss(id), DURATION);
        },
        [dismiss]
    );
    const api = useMemo(() => ({ success: (m) => push("success", m), error: (m) => push("error", m) }), [push]);

    return (
        <ToastContext.Provider value={api}>
            {children}
            <div
                aria-live="polite"
                className="fixed z-[80] inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:right-6 sm:bottom-6 flex flex-col gap-2 sm:w-[360px] pointer-events-none"
            >
                {toasts.map((t) => {
                    const Icon = t.type === "error" ? AlertCircle : CheckCircle2;
                    return (
                        <div
                            key={t.id}
                            role={t.type === "error" ? "alert" : "status"}
                            className="pointer-events-auto flex items-start gap-2.5 rounded-lg bg-gray-950 text-white pl-3.5 pr-2 py-2.5 text-[13.5px] shadow-lg checkout-pop"
                        >
                            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${t.type === "error" ? "text-red-400" : "text-emerald-400"}`} aria-hidden="true" />
                            <span className="flex-1 min-w-0 break-words py-px">{t.message}</span>
                            <button type="button" onClick={() => dismiss(t.id)} className="p-1 rounded hover:bg-white/10 cursor-pointer shrink-0" aria-label="Dismiss">
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

// Falls back to a no-op outside the provider, so components never crash
const noop = { success: () => {}, error: () => {} };
export const useToast = () => useContext(ToastContext) || noop;
