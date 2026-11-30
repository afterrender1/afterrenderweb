"use client";
import React, { useState } from "react";
import { AlertCircle, ExternalLink, Link2, RotateCcw, Send, Loader2, History } from "lucide-react";
import { Modal, ModalHeader, ModalBody, ModalFooter, modalPanel, primaryBtn, secondaryBtn, ghostBtn, api, friendlyError } from "./ui";
import { LINK_EMAIL_LIMITS, formatUsd, paymentLinkDefaults, requestBillingText, validatePaymentLinkEmail } from "@/app/lib/checkout";
import { buildPaymentLinkEmail } from "@/app/lib/paymentLinkEmail";

const formatWhen = (value) =>
    new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

// One line of the mail header box: inline label on the left, borderless input on the right
const HeaderRow = ({ id, label, error, children }) => (
    <div className={`flex items-center gap-3 px-3 min-h-11 ${error ? "bg-red-50/60" : ""}`}>
        <label htmlFor={id} className="w-14 shrink-0 text-[13px] text-stone-500">
            {label}
        </label>
        <div className="flex-1 min-w-0">{children}</div>
    </div>
);

const bareInput =
    "w-full h-11 bg-transparent text-base sm:text-sm text-stone-900 placeholder:text-stone-400 outline-none disabled:opacity-60";

const FieldError = ({ id, children }) =>
    children ? (
        <p id={id} className="flex items-center gap-1.5 text-xs text-red-600">
            <AlertCircle size={13} className="shrink-0" />
            {children}
        </p>
    ) : null;

export default function SendPaymentLinkModal({ request, onClose, onSent }) {
    const [values, setValues] = useState(() => paymentLinkDefaults(request));
    const [touched, setTouched] = useState({});
    const [serverErrors, setServerErrors] = useState({});
    const [tab, setTab] = useState("write");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    const { data, errors } = validatePaymentLinkEmail(values);
    const valid = Object.keys(errors).length === 0;
    const errorFor = (name) => serverErrors[name] || (touched[name] ? errors[name] : undefined);
    const lastSend = request.linkEmails?.length ? request.linkEmails[request.linkEmails.length - 1] : null;

    // Built only while the Preview tab is open: the exact HTML the customer receives
    const preview =
        tab === "preview" ? buildPaymentLinkEmail(request, { message: data.message, paymentUrl: data.paymentUrl || "https://…" }).html : "";

    const set = (name) => (e) => {
        const value = e.target.value;
        setValues((v) => ({ ...v, [name]: value }));
        if (serverErrors[name]) {
            setServerErrors((prev) => {
                const next = { ...prev };
                delete next[name];
                return next;
            });
        }
        if (error) setError("");
    };
    const blur = (name) => () => setTouched((t) => ({ ...t, [name]: true }));
    const aria = (name) => ({
        "aria-invalid": Boolean(errorFor(name)) || undefined,
        "aria-describedby": errorFor(name) ? `pl-${name}-error` : undefined,
    });

    const resetMessage = () => setValues((v) => ({ ...v, message: paymentLinkDefaults(request).message }));

    const send = async (e) => {
        e.preventDefault();
        if (!valid) {
            setTouched({ to: true, cc: true, subject: true, paymentUrl: true, message: true });
            setTab("write");
            return;
        }
        setSending(true);
        setError("");
        try {
            const res = await api(`/api/admin/payment-requests/${request._id}/send-link`, {
                method: "POST",
                body: JSON.stringify(values),
            });
            onSent(res.request, data.to);
        } catch (err) {
            setError(friendlyError(err, "The email couldn't be sent."));
            setSending(false);
        }
    };

    const close = () => !sending && onClose();
    const headerErrors = ["to", "cc", "subject"].map((k) => errorFor(k) && { k, msg: errorFor(k) }).filter(Boolean);

    return (
        <Modal onClose={close} className="sm:max-w-2xl">
            <form onSubmit={send} noValidate className={modalPanel}>
                <ModalHeader title="Send payment link" onClose={close} disabled={sending}>
                    <div role="tablist" aria-label="Compose or preview" className="hidden sm:flex p-0.5 rounded-md bg-stone-100 text-xs font-medium">
                        {[
                            { id: "write", label: "Write" },
                            { id: "preview", label: "Preview" },
                        ].map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                role="tab"
                                aria-selected={tab === t.id}
                                onClick={() => setTab(t.id)}
                                className={`h-7 px-3 rounded cursor-pointer transition-colors ${
                                    tab === t.id ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-800"
                                }`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </ModalHeader>

                <ModalBody className="space-y-4">
                    {/* Who / what this is for */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        <span className="font-medium text-stone-900">
                            {request.firstName} {request.lastName}
                        </span>
                        <span className="text-stone-300" aria-hidden="true">
                            /
                        </span>
                        <span className="text-stone-600">
                            {request.itemName} · {requestBillingText(request)}
                        </span>
                        <span className="ml-auto font-semibold text-stone-900 tabular-nums">{formatUsd(request.total)}</span>
                    </div>

                    {lastSend && (
                        <p className="flex items-start gap-2 rounded-md bg-stone-50 border border-stone-200 px-3 py-2 text-xs text-stone-600">
                            <History size={14} className="mt-px shrink-0 text-stone-400" />
                            <span>
                                Already sent {request.linkEmails.length > 1 ? `${request.linkEmails.length} times` : "once"}, last on{" "}
                                <span className="text-stone-900">{formatWhen(lastSend.sentAt)}</span> to{" "}
                                <span className="text-stone-900">{lastSend.to}</span>. Sending again emails the link below.
                            </span>
                        </p>
                    )}

                    {/* Phones: tabs sit here instead of the header */}
                    <div role="tablist" aria-label="Compose or preview" className="sm:hidden grid grid-cols-2 p-0.5 rounded-md bg-stone-100 text-sm font-medium">
                        {["write", "preview"].map((id) => (
                            <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={tab === id}
                                onClick={() => setTab(id)}
                                className={`h-9 rounded capitalize cursor-pointer ${tab === id ? "bg-white text-stone-900 shadow-xs" : "text-stone-500"}`}
                            >
                                {id}
                            </button>
                        ))}
                    </div>

                    {tab === "write" ? (
                        <>
                            {/* Mail header */}
                            <div className="space-y-1.5">
                                <div className="rounded-md border border-stone-200 bg-white divide-y divide-stone-200 focus-within:border-stone-300">
                                    <HeaderRow id="pl-to" label="To" error={errorFor("to")}>
                                        <input
                                            id="pl-to"
                                            type="email"
                                            inputMode="email"
                                            autoComplete="off"
                                            value={values.to}
                                            onChange={set("to")}
                                            onBlur={blur("to")}
                                            disabled={sending}
                                            className={bareInput}
                                            {...aria("to")}
                                        />
                                    </HeaderRow>
                                    <HeaderRow id="pl-cc" label="Cc" error={errorFor("cc")}>
                                        <input
                                            id="pl-cc"
                                            type="text"
                                            autoComplete="off"
                                            value={values.cc}
                                            onChange={set("cc")}
                                            onBlur={blur("cc")}
                                            disabled={sending}
                                            placeholder="Optional, separate with commas"
                                            className={bareInput}
                                            {...aria("cc")}
                                        />
                                    </HeaderRow>
                                    <HeaderRow id="pl-subject" label="Subject" error={errorFor("subject")}>
                                        <input
                                            id="pl-subject"
                                            type="text"
                                            value={values.subject}
                                            onChange={set("subject")}
                                            onBlur={blur("subject")}
                                            disabled={sending}
                                            maxLength={LINK_EMAIL_LIMITS.subject}
                                            className={bareInput}
                                            {...aria("subject")}
                                        />
                                    </HeaderRow>
                                </div>
                                {headerErrors.map(({ k, msg }) => (
                                    <FieldError key={k} id={`pl-${k}-error`}>
                                        {msg}
                                    </FieldError>
                                ))}
                            </div>

                            {/* Payment link */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <label htmlFor="pl-paymentUrl" className="text-[13px] font-medium text-stone-700">
                                        Payment link
                                    </label>
                                    <a
                                        href={errors.paymentUrl ? undefined : data.paymentUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-disabled={Boolean(errors.paymentUrl)}
                                        className={`inline-flex items-center gap-1 text-xs ${
                                            errors.paymentUrl ? "text-stone-300 pointer-events-none" : "text-stone-600 hover:text-stone-900 hover:underline"
                                        }`}
                                    >
                                        Test link
                                        <ExternalLink size={12} />
                                    </a>
                                </div>
                                <div
                                    className={`flex items-center gap-2 rounded-md border bg-white px-3 transition-colors focus-within:ring-2 ${
                                        errorFor("paymentUrl")
                                            ? "border-red-300 focus-within:ring-red-500/10"
                                            : "border-stone-200 hover:border-stone-300 focus-within:border-stone-400 focus-within:ring-stone-900/10"
                                    }`}
                                >
                                    <Link2 size={16} className="shrink-0 text-stone-400" />
                                    <input
                                        id="pl-paymentUrl"
                                        type="url"
                                        inputMode="url"
                                        autoComplete="off"
                                        spellCheck={false}
                                        value={values.paymentUrl}
                                        onChange={set("paymentUrl")}
                                        onBlur={blur("paymentUrl")}
                                        disabled={sending}
                                        placeholder="https://buy.stripe.com/…"
                                        className={`${bareInput} font-mono text-[13px]`}
                                        {...aria("paymentUrl")}
                                    />
                                </div>
                                {errorFor("paymentUrl") ? (
                                    <FieldError id="pl-paymentUrl-error">{errorFor("paymentUrl")}</FieldError>
                                ) : (
                                    <p className="text-xs text-stone-500">Stripe, PayPal, Square or any https:// checkout link. It becomes the button in the email.</p>
                                )}
                            </div>

                            {/* Message */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <label htmlFor="pl-message" className="text-[13px] font-medium text-stone-700">
                                        Message
                                    </label>
                                    <button
                                        type="button"
                                        onClick={resetMessage}
                                        disabled={sending}
                                        className={`${ghostBtn} h-7 sm:h-7 px-2 text-xs`}
                                    >
                                        <RotateCcw size={12} />
                                        Reset
                                    </button>
                                </div>
                                <textarea
                                    id="pl-message"
                                    value={values.message}
                                    onChange={set("message")}
                                    onBlur={blur("message")}
                                    disabled={sending}
                                    rows={11}
                                    maxLength={LINK_EMAIL_LIMITS.message}
                                    className={`w-full rounded-md border bg-white px-3 py-2.5 text-base sm:text-sm leading-relaxed text-stone-900 outline-none resize-y transition-colors focus:ring-2 disabled:opacity-60 ${
                                        errorFor("message")
                                            ? "border-red-300 focus:ring-red-500/10"
                                            : "border-stone-200 hover:border-stone-300 focus:border-stone-400 focus:ring-stone-900/10"
                                    }`}
                                    {...aria("message")}
                                />
                                <div className="flex items-start justify-between gap-3">
                                    {errorFor("message") ? (
                                        <FieldError id="pl-message-error">{errorFor("message")}</FieldError>
                                    ) : (
                                        <p className="text-xs text-stone-500">The button and the order summary are added below your message.</p>
                                    )}
                                    <span className="shrink-0 text-[11px] text-stone-400 tabular-nums">
                                        {values.message.length}/{LINK_EMAIL_LIMITS.message}
                                    </span>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="rounded-md border border-stone-200 overflow-hidden">
                            <dl className="bg-stone-50 border-b border-stone-200 px-3 py-2 text-xs space-y-1">
                                {[
                                    ["From", "AfterRender"],
                                    ["To", [data.to, ...data.cc].filter(Boolean).join(", ") || "—"],
                                    ["Subject", data.subject || "—"],
                                ].map(([k, v]) => (
                                    <div key={k} className="flex gap-3">
                                        <dt className="w-14 shrink-0 text-stone-500">{k}</dt>
                                        <dd className="min-w-0 truncate text-stone-900">{v}</dd>
                                    </div>
                                ))}
                            </dl>
                            <iframe title="Email preview" srcDoc={preview} sandbox="" className="block w-full h-[460px] bg-[#f4f4f2]" />
                        </div>
                    )}

                    {error && (
                        <div role="alert" className="flex items-start gap-2 rounded-md bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                            <AlertCircle size={16} className="mt-0.5 shrink-0" />
                            {error}
                        </div>
                    )}
                </ModalBody>

                <ModalFooter>
                    <span className="hidden sm:block mr-auto text-xs text-stone-500">Replies from the customer go to your inbox.</span>
                    <button type="button" onClick={close} disabled={sending} className={secondaryBtn}>
                        Cancel
                    </button>
                    <button type="submit" disabled={sending} className={primaryBtn}>
                        {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                        {sending ? "Sending…" : "Send email"}
                    </button>
                </ModalFooter>
            </form>
        </Modal>
    );
}
