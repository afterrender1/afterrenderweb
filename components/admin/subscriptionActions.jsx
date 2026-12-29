"use client";
// Admin actions on a customer subscription: renewal invoice, extend, change plan, cancel / resume.
// Shared by the Users and Renewals pages.
import React, { useCallback, useState } from "react";
import { useSWRConfig } from "swr";
import { Loader2 } from "lucide-react";
import { Modal, ModalHeader, ModalBody, ModalFooter, modalPanel, primaryBtn, secondaryBtn, inputClass, labelClass, api, friendlyError } from "./ui";
import { KEYS, isCustomerKey, useCatalog } from "./hooks";
import SendPaymentLinkModal from "./SendPaymentLinkModal";
import { ActivePill, usePillGroup } from "@/components/ui/motion";
import { formatUsd } from "@/app/lib/checkout";
import { formatDay } from "@/app/lib/subscriptions";
import { catalogFor } from "@/app/lib/adsPlans";

// Refetch every list a subscription change can affect
export function useRefreshBilling() {
    const { mutate } = useSWRConfig();
    // Plus any open customer page (/api/admin/users/<id>)
    return useCallback(() => Promise.all([...[KEYS.users, KEYS.renewals, KEYS.paymentRequests].map((k) => mutate(k)), mutate(isCustomerKey)]), [mutate]);
}

const Segmented = ({ options, value, onChange, label }) => {
    const group = usePillGroup();
    return (
    <div role="radiogroup" aria-label={label} className="grid grid-flow-col auto-cols-fr rounded-md border border-stone-200 p-0.5 bg-stone-50">
        {options.map((o) => (
            <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={value === o.id}
                onClick={() => onChange(o.id)}
                className={`relative isolate h-8 rounded text-[13px] font-medium cursor-pointer transition-colors duration-200 border border-transparent ${
                    value === o.id ? "text-stone-900" : "text-stone-500 hover:text-stone-900"
                }`}
            >
                {value === o.id && <ActivePill layoutId={group} className="absolute -inset-px -z-10 rounded bg-white shadow-xs border border-stone-200" />}
                {o.label}
            </button>
        ))}
    </div>
    );
};

// Plan + billing period at today's price, from the subscription's own plan set (website or ads page)
function PlanPicker({ planId, periodId, onChange }) {
    const { data, isLoading } = useCatalog();
    const catalog = catalogFor(data?.catalog, planId);
    const plans = [...new Map(catalog.map((c) => [c.planId, { id: c.planId, label: c.planName.replace(/ Plan$/, "") }])).values()];
    const periods = catalog.filter((c) => c.planId === planId).map((c) => ({ id: c.periodId, label: c.periodLabel }));
    // Switching to a plan without the current period picks its first one
    const pickPlan = (id) => onChange({ planId: id, periodId: catalog.some((c) => c.planId === id && c.periodId === periodId) ? periodId : catalog.find((c) => c.planId === id)?.periodId });
    const choice = catalog.find((c) => c.planId === planId && c.periodId === periodId);
    if (isLoading) return <p className="text-sm text-stone-500">Loading prices…</p>;
    return (
        <div className="space-y-3">
            <div>
                <p className={labelClass}>Plan</p>
                <Segmented options={plans} value={planId} onChange={pickPlan} label="Plan" />
            </div>
            <div>
                <p className={labelClass}>Billing</p>
                <Segmented options={periods} value={periodId} onChange={(id) => onChange({ planId, periodId: id })} label="Billing period" />
            </div>
            {choice && (
                <p className="flex items-baseline justify-between rounded-md bg-stone-50 border border-stone-200 px-3 py-2 text-sm">
                    <span className="text-stone-600">
                        {formatUsd(choice.unitPrice)}/mo{choice.months > 1 ? ` × ${choice.months}` : ""}
                    </span>
                    <span className="font-semibold text-stone-900 tabular-nums">{formatUsd(choice.total)}</span>
                </p>
            )}
        </div>
    );
}

// Small dialog shell with a primary action
function ActionDialog({ title, children, submitLabel, onSubmit, onClose, busy, danger }) {
    const btn = danger ? primaryBtn.replace("bg-stone-900 text-stone-50 hover:bg-stone-800", "bg-red-600 text-white hover:bg-red-700") : primaryBtn;
    return (
        <Modal onClose={() => !busy && onClose()} className="sm:max-w-md">
            <div className={modalPanel}>
                <ModalHeader title={title} onClose={onClose} disabled={busy} />
                <ModalBody className="space-y-4">{children}</ModalBody>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
                        Cancel
                    </button>
                    <button type="button" onClick={onSubmit} disabled={busy} className={btn}>
                        {busy && <Loader2 size={15} className="animate-spin" />}
                        {submitLabel}
                    </button>
                </ModalFooter>
            </div>
        </Modal>
    );
}

// Runs one admin action against /api/admin/subscriptions/[id]
function useSubAction(sub, onToast, onClose) {
    const refresh = useRefreshBilling();
    const [busy, setBusy] = useState(false);
    const run = async (body, message) => {
        setBusy(true);
        try {
            await api(`/api/admin/subscriptions/${sub._id}`, { method: "POST", body: JSON.stringify(body) });
            await refresh();
            onToast({ type: "success", title: "Subscription updated", message: `${message} for ${sub.customerName || sub.email}.` });
            onClose();
        } catch (err) {
            onToast({ type: "error", title: "Subscription not changed", message: friendlyError(err) });
            setBusy(false);
        }
    };
    return { busy, run };
}

export function ExtendDialog({ sub, onClose, onToast }) {
    const [days, setDays] = useState("7");
    const { busy, run } = useSubAction(sub, onToast, onClose);
    const n = Number(days);
    const valid = Number.isInteger(n) && n >= 1 && n <= 365;
    return (
        <ActionDialog title="Extend subscription" submitLabel="Extend" busy={busy} onClose={onClose} onSubmit={() => valid && run({ action: "extend", days: n }, `Extended by ${n} day${n === 1 ? "" : "s"}`)}>
            <p className="text-sm text-stone-600">
                Adds free days to <span className="font-medium text-stone-900">{sub.planName}</span>. It currently {new Date(sub.currentPeriodEnd) > new Date() ? "renews" : "ended"} on{" "}
                {formatDay(sub.currentPeriodEnd)}; an ended plan is extended from today.
            </p>
            <div>
                <label htmlFor="extend-days" className={labelClass}>
                    Days
                </label>
                <input id="extend-days" type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} className={inputClass} />
                {!valid && <p className="mt-1.5 text-xs text-red-600">Enter 1 to 365 days.</p>}
            </div>
            <div className="flex flex-wrap gap-1.5">
                {[3, 7, 14, 30].map((d) => (
                    <button key={d} type="button" onClick={() => setDays(String(d))} className="h-7 px-2.5 rounded border border-stone-200 text-xs text-stone-700 hover:bg-stone-50 cursor-pointer">
                        +{d} days
                    </button>
                ))}
            </div>
        </ActionDialog>
    );
}

const isCurrentPlan = (sub, value) => value.planId === sub.planId && value.periodId === sub.periodId;

// Sets the upcoming plan. The current plan, price and end date stay what the customer paid for; the change
// takes effect when the next renewal invoice is paid. Picking the current plan removes a planned change.
export function ChangePlanDialog({ sub, onClose, onToast }) {
    const next = sub.pendingChange || sub;
    const [value, setValue] = useState({ planId: next.planId, periodId: next.periodId });
    const { busy, run } = useSubAction(sub, onToast, onClose);
    const removing = Boolean(sub.pendingChange) && isCurrentPlan(sub, value);
    const unchanged = !sub.pendingChange && isCurrentPlan(sub, value);
    const ended = new Date(sub.currentPeriodEnd) <= new Date();
    return (
        <ActionDialog
            title="Change plan"
            submitLabel={removing ? "Remove planned change" : "Save upcoming plan"}
            busy={busy}
            onClose={onClose}
            onSubmit={() => !unchanged && run({ action: "change", ...value }, removing ? "Planned plan change removed" : "Upcoming plan saved")}
        >
            <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm">
                <p className="text-stone-500">Current plan (paid)</p>
                <p className="mt-0.5 font-medium text-stone-900">
                    {sub.planName} · {sub.periodLabel} · {formatUsd(sub.unitPrice)}/mo
                </p>
                <p className="mt-0.5 text-xs text-stone-500">
                    {ended ? "Ended" : "Active until"} {formatDay(sub.currentPeriodEnd)}. This doesn&apos;t change.
                </p>
            </div>
            <p className="text-sm text-stone-600">
                The plan you pick here starts {ended ? "with the next renewal" : `on ${formatDay(sub.currentPeriodEnd)}`}, once its renewal invoice is paid. No charge, refund or
                proration happens now. Pick the current plan to remove a planned change.
            </p>
            <PlanPicker {...value} onChange={setValue} />
            {unchanged && <p className="text-xs text-stone-500">This is the current plan. Pick a different plan or billing period.</p>}
        </ActionDialog>
    );
}

export function CancelDialog({ sub, onClose, onToast }) {
    const [mode, setMode] = useState("period_end");
    const { busy, run } = useSubAction(sub, onToast, onClose);
    return (
        <ActionDialog
            title="Cancel subscription"
            submitLabel="Cancel subscription"
            danger
            busy={busy}
            onClose={onClose}
            onSubmit={() => run({ action: "cancel", mode }, mode === "now" ? "Subscription cancelled" : `Set to end on ${formatDay(sub.currentPeriodEnd)}`)}
        >
            <div className="space-y-2">
                {[
                    { id: "period_end", title: "At the end of the period", text: `Stays active until ${formatDay(sub.currentPeriodEnd)}, then ends. No renewal reminders.` },
                    { id: "now", title: "Immediately", text: "Ends today. The customer keeps their login and past edits." },
                ].map((o) => (
                    <label
                        key={o.id}
                        className={`flex gap-3 rounded-md border p-3 cursor-pointer ${mode === o.id ? "border-stone-900 bg-stone-50" : "border-stone-200 hover:bg-stone-50"}`}
                    >
                        <input type="radio" name="cancel-mode" checked={mode === o.id} onChange={() => setMode(o.id)} className="mt-0.5 accent-stone-900" />
                        <span>
                            <span className="block text-sm font-medium text-stone-900">{o.title}</span>
                            <span className="block text-xs text-stone-500 mt-0.5">{o.text}</span>
                        </span>
                    </label>
                ))}
            </div>
        </ActionDialog>
    );
}

export function ResumeDialog({ sub, onClose, onToast }) {
    const { busy, run } = useSubAction(sub, onToast, onClose);
    return (
        <ActionDialog title="Remove cancellation" submitLabel="Remove cancellation" busy={busy} onClose={onClose} onSubmit={() => run({ action: "resume" }, "Cancellation removed")}>
            <p className="text-sm text-stone-600">
                {sub.planName} goes back to renewing normally. Its end date stays {formatDay(sub.currentPeriodEnd)}; extend it or send a renewal invoice if it has already passed.
            </p>
        </ActionDialog>
    );
}

// Creates the renewal invoice (or opens the one already waiting), then the usual "Send payment link" modal
export function RenewalInvoiceFlow({ sub, onClose, onToast }) {
    const refresh = useRefreshBilling();
    // Starts on the upcoming plan when one is set
    const next = sub.pendingChange || sub;
    const [value, setValue] = useState({ planId: next.planId, periodId: next.periodId });
    const [busy, setBusy] = useState(false);
    const [request, setRequest] = useState(null);

    const create = async () => {
        setBusy(true);
        try {
            const res = await api(`/api/admin/subscriptions/${sub._id}/renewal`, { method: "POST", body: JSON.stringify(value) });
            await refresh();
            if (res.existing) onToast({ type: "info", title: "Invoice already open", message: `Renewal ${res.request.invoiceNumber || "invoice"} was already open, so we opened it for you.` });
            setRequest(res.request);
        } catch (err) {
            onToast({ type: "error", title: "Couldn't create the invoice", message: friendlyError(err) });
            setBusy(false);
        }
    };

    if (request) {
        return (
            <SendPaymentLinkModal
                request={request}
                onClose={onClose}
                onSent={async (_updated, to) => {
                    await refresh();
                    onToast({ type: "success", title: "Renewal invoice sent", message: `Emailed to ${to}. Marking it Paid extends the plan.` });
                    onClose();
                }}
            />
        );
    }

    if (sub.openRenewal) {
        return (
            <ActionDialog title="Renewal invoice" submitLabel="Open invoice email" busy={busy} onClose={onClose} onSubmit={create}>
                <p className="text-sm text-stone-600">
                    Renewal <span className="font-medium text-stone-900">{sub.openRenewal.invoiceNumber || "invoice"}</span> is already waiting (
                    {sub.openRenewal.status === "link_sent" ? "link sent" : "not sent yet"}). Open it to send or resend the email. To change its plan, cancel it in Payment
                    requests first.
                </p>
            </ActionDialog>
        );
    }

    return (
        <ActionDialog title="Renewal invoice" submitLabel="Continue to email" busy={busy} onClose={onClose} onSubmit={create}>
            <p className="text-sm text-stone-600">
                Creates the invoice for the next period of <span className="font-medium text-stone-900">{sub.customerName || sub.email}</span>&apos;s plan at today&apos;s
                price. When you mark it Paid, the subscription is extended automatically.
            </p>
            <PlanPicker {...value} onChange={setValue} />
        </ActionDialog>
    );
}
