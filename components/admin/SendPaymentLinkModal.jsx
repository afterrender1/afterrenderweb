"use client";
import React, { useState } from "react";
import { AlertCircle, ExternalLink, Link2, RotateCcw, Send, Loader2, History } from "lucide-react";
import { Modal, ModalHeader, ModalBody, ModalFooter, modalPanel, primaryBtn, secondaryBtn, ghostBtn, api, friendlyError } from "./ui";
import { HeaderBox, HeaderRow, FieldError, ComposeTabs, EmailPreview, bareInput, textareaClass } from "./composer";
import { LINK_EMAIL_LIMITS, formatUsd, paymentLinkDefaults, requestBillingText, validatePaymentLinkEmail } from "@/app/lib/checkout";
import { buildPaymentLinkEmail } from "@/app/lib/paymentLinkEmail";

const formatWhen = (value) =>
    new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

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
                    <ComposeTabs tab={tab} onChange={setTab} className="hidden sm:flex" />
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

                    <ComposeTabs tab={tab} onChange={setTab} size="lg" className="sm:hidden" />

                    {tab === "write" ? (
                        <>
                            {/* Mail header */}
                            <div className="space-y-1.5">
                                <HeaderBox>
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
                                </HeaderBox>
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
                                    <button type="button" onClick={resetMessage} disabled={sending} className={`${ghostBtn} h-7 sm:h-7 px-2 text-xs`}>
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
                                    className={textareaClass(errorFor("message"))}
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
                        <EmailPreview html={preview} to={[data.to, ...data.cc].filter(Boolean).join(", ")} subject={data.subject} />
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
