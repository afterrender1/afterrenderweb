"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { formatUsd } from "@/app/lib/checkout";
import { catalogFor } from "@/app/lib/adsPlans";
import { useSWRConfig } from "swr";
import { useToast } from "./Toaster";
import { KEYS } from "./swr";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

function RenewalModal({ subscription, catalog: all, onClose }) {
    const pillGroup = usePillGroup();
    const router = useRouter();
    const { mutate } = useSWRConfig();
    const toast = useToast();
    const [planId, setPlanId] = useState(subscription.planId);
    const [periodId, setPeriodId] = useState(subscription.periodId);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    // Only plans from the subscription's own set (website plans or ads-page plans)
    const catalog = useMemo(() => catalogFor(all, subscription.planId, { customer: true }), [all, subscription.planId]);
    const plans = useMemo(() => [...new Map(catalog.map((c) => [c.planId, c])).values()], [catalog]);
    const periods = catalog.filter((c) => c.planId === planId).map((c) => ({ id: c.periodId, label: c.periodLabel }));
    const choice = catalog.find((c) => c.planId === planId && c.periodId === periodId);
    const pickPlan = (id) => {
        setPlanId(id);
        // Keep the billing period when the new plan offers it, else its first one
        if (!catalog.some((c) => c.planId === id && c.periodId === periodId)) setPeriodId(catalog.find((c) => c.planId === id)?.periodId);
    };

    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e) => e.key === "Escape" && !loading && onClose();
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [loading, onClose]);

    const submit = async () => {
        setLoading(true);
        setError("");
        try {
            const res = await fetch("/api/dashboard/renewal", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ subscriptionId: subscription._id, planId, periodId }),
            });
            const data = await res.json().catch(() => null);
            if (res.status === 401) return router.replace("/login");
            if (!res.ok || !data?.success) throw new Error(data?.error || "We couldn't send your request. Please try again.");
            toast.success(data.existing ? "You already have a renewal in progress. We'll email your invoice shortly." : "Renewal requested. We'll email your invoice shortly.");
            onClose();
            // Refresh the cached plans and the banners
            mutate(KEYS.billing);
            router.refresh();
        } catch (err) {
            setError(err.message === "Failed to fetch" ? "We couldn't reach the server. Check your connection and try again." : err.message);
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="renew-title">
            <div className="motion-fade absolute inset-0 bg-gray-950/45" onClick={() => !loading && onClose()} />
            <div className="motion-pop relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-xl shadow-xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 id="renew-title" className="text-[17px] font-semibold text-gray-950">
                            Renew your plan
                        </h2>
                        <p className="mt-0.5 text-[13px] text-gray-500">Keep your plan or switch. We&apos;ll email the invoice for the next period.</p>
                    </div>
                    <button type="button" onClick={onClose} disabled={loading} className="p-1.5 -mr-1.5 rounded-md text-gray-400 hover:text-gray-900 hover:bg-gray-100 cursor-pointer" aria-label="Close">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <p className="mt-5 text-[12.5px] font-medium text-gray-700">Plan</p>
                <div role="radiogroup" aria-label="Plan" className={`mt-1.5 grid gap-2 ${plans.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
                    {plans.map((p) => {
                        const active = p.planId === planId;
                        return (
                            <button
                                key={p.planId}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() => pickPlan(p.planId)}
                                className={`h-10 rounded-lg border text-[13.5px] font-semibold transition-colors cursor-pointer ${
                                    active ? "border-[#1747A6] bg-blue-50 text-[#1747A6]" : "border-gray-300 text-gray-700 hover:border-gray-400"
                                }`}
                            >
                                {p.planName.replace(/ Plan$/, "")}
                            </button>
                        );
                    })}
                </div>

                <p className="mt-4 text-[12.5px] font-medium text-gray-700">Billing</p>
                <div role="radiogroup" aria-label="Billing period" className="mt-1.5 grid grid-flow-col auto-cols-fr rounded-lg border border-gray-300 p-0.5 bg-gray-50">
                    {periods.map((p) => {
                        const active = p.id === periodId;
                        return (
                            <button
                                key={p.id}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() => setPeriodId(p.id)}
                                className={`relative isolate h-9 rounded-md text-[13px] font-semibold transition-colors duration-200 cursor-pointer border border-transparent ${
                                    active ? "text-gray-950" : "text-gray-500 hover:text-gray-900"
                                }`}
                            >
                                {active && <ActivePill layoutId={pillGroup} className="absolute -inset-px -z-10 rounded-md bg-white border border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.06)]" />}
                                {p.label}
                            </button>
                        );
                    })}
                </div>

                {choice && (
                    <div className="mt-4 flex items-baseline justify-between rounded-lg bg-gray-50 border border-gray-200 px-3.5 py-3">
                        <span className="text-[13px] text-gray-600">
                            {formatUsd(choice.unitPrice)}/mo{choice.months > 1 ? ` × ${choice.months} months` : ""}
                        </span>
                        <span className="text-[16px] font-bold text-gray-950 tabular-nums">{formatUsd(choice.total)}</span>
                    </div>
                )}

                {error && <p className="mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-[13px] text-red-800">{error}</p>}

                <div className="mt-5 grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="h-10 rounded-lg border border-gray-300 bg-white text-[14px] font-semibold text-gray-800 hover:bg-gray-50 cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={submit}
                        disabled={loading || !choice}
                        className="inline-flex items-center justify-center gap-2 h-10 rounded-lg bg-[#1747A6] text-white text-[14px] font-semibold hover:bg-[#123C8F] disabled:opacity-70 cursor-pointer"
                    >
                        {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                        {loading ? "Sending…" : "Request renewal"}
                    </button>
                </div>
            </div>
        </div>
    );
}

// "Request renewal" button that opens the picker. `tone="light"` for use on a colored banner.
export default function RenewalButton({ subscription, catalog, tone = "primary", label = "Request renewal" }) {
    const [open, setOpen] = useState(false);
    const cls =
        tone === "light"
            ? "bg-white text-gray-900 border border-gray-200 hover:bg-gray-50"
            : tone === "secondary"
              ? "bg-white text-gray-900 border border-gray-200 hover:bg-gray-50 hover:border-gray-300"
              : "bg-[#1747A6] text-white hover:bg-[#123C8F]";
    return (
        <>
            <button type="button" onClick={() => setOpen(true)} className={`inline-flex items-center justify-center h-9 px-3.5 rounded-lg text-[13px] font-semibold transition-[background-color,border-color,transform] duration-200 active:scale-[0.98] cursor-pointer shrink-0 ${cls}`}>
                {label}
            </button>
            {open && <RenewalModal subscription={subscription} catalog={catalog} onClose={() => setOpen(false)} />}
        </>
    );
}
