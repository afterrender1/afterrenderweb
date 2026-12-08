"use client";
import React, { useState } from "react";
import { AlertCircle, Copy, Check, Eye, EyeOff, KeyRound, Loader2, RefreshCw, RotateCcw, Send, ShieldCheck, History } from "lucide-react";
import { Modal, ModalHeader, ModalBody, ModalFooter, modalPanel, primaryBtn, secondaryBtn, ghostBtn, iconBtn, api, friendlyError } from "./ui";
import { HeaderBox, HeaderRow, FieldError, ComposeTabs, EmailPreview, bareInput, textareaClass } from "./composer";
import { ACCESS_LIMITS, accessEmailDefaults, generatePassword, validateAccessEmail } from "@/app/lib/account";
import { buildAccessEmail } from "@/app/lib/accountEmails";
import { formatUsd, requestBillingText } from "@/app/lib/checkout";

const formatWhen = (value) =>
    new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

// Payment confirmed → create the customer's dashboard login and email it to them
export default function SendAccessModal({ request, onClose, onSent }) {
    const [values, setValues] = useState(() => accessEmailDefaults(request));
    const [touched, setTouched] = useState({});
    const [serverErrors, setServerErrors] = useState({});
    const [tab, setTab] = useState("write");
    const [showPassword, setShowPassword] = useState(true);
    const [copied, setCopied] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    // The email already has a login: its password is never changed unless the admin explicitly resets it
    const [existing, setExisting] = useState(false);
    const [confirmReset, setConfirmReset] = useState(false);

    const { data, errors } = validateAccessEmail(values);
    const valid = Object.keys(errors).length === 0;
    const errorFor = (name) => serverErrors[name] || (touched[name] ? errors[name] : undefined);
    const sends = request.accessEmails || [];
    const lastSend = sends[sends.length - 1];

    const preview =
        tab === "preview"
            ? buildAccessEmail(request, {
                  message: data.message,
                  email: data.to,
                  password: data.password,
                  loginUrl: `${window.location.origin}/login`,
              }).html
            : "";

    const update = (name, value) => {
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
    const set = (name) => (e) => update(name, e.target.value);
    const blur = (name) => () => setTouched((t) => ({ ...t, [name]: true }));
    const aria = (name) => ({
        "aria-invalid": Boolean(errorFor(name)) || undefined,
        "aria-describedby": errorFor(name) ? `ac-${name}-error` : undefined,
    });

    const regenerate = () => {
        update("password", generatePassword());
        setCopied(false);
    };
    const copyPassword = async () => {
        try {
            await navigator.clipboard.writeText(values.password);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            setError("Couldn't copy to clipboard");
        }
    };
    const resetMessage = () => update("message", accessEmailDefaults(request).message);

    // mode: "create" (new login) | "instructions" (existing login, password unchanged) | "reset_password" (explicit)
    const submit = async (mode) => {
        if (mode !== "instructions" && !valid) {
            setTouched({ to: true, password: true, subject: true, message: true });
            setTab("write");
            return;
        }
        if (mode === "instructions" && errors.to) {
            setTouched((t) => ({ ...t, to: true }));
            return;
        }
        setSending(true);
        setError("");
        try {
            const res = await api(`/api/admin/payment-requests/${request._id}/send-access`, {
                method: "POST",
                body: JSON.stringify({ ...values, mode, ...(mode === "reset_password" ? { confirmReset } : {}) }),
            });
            onSent(res.request, data.to, res.created, res.mode || mode);
        } catch (err) {
            setSending(false);
            if (err.data?.code === "existing_account") {
                setExisting(true);
                setTab("write");
                return;
            }
            if (err.data?.code === "no_account") setExisting(false);
            setError(friendlyError(err, "Couldn't send the login details."));
        }
    };
    const send = (e) => {
        e.preventDefault();
        submit(existing ? "instructions" : "create");
    };

    const close = () => !sending && onClose();
    const headerErrors = ["to", "subject"].map((k) => errorFor(k) && { k, msg: errorFor(k) }).filter(Boolean);

    return (
        <Modal onClose={close} className="sm:max-w-2xl">
            <form onSubmit={send} noValidate className={modalPanel}>
                <ModalHeader title="Send login & confirmation" onClose={close} disabled={sending}>
                    <ComposeTabs tab={tab} onChange={setTab} className="hidden sm:flex" />
                </ModalHeader>

                <ModalBody className="space-y-4">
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
                        <span className="ml-auto inline-flex items-center gap-1.5 font-semibold text-emerald-700 tabular-nums">
                            <ShieldCheck size={15} />
                            {formatUsd(request.total)} paid
                        </span>
                    </div>

                    {lastSend && (
                        <p className="flex items-start gap-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                            <History size={14} className="mt-px shrink-0" />
                            <span>
                                Login details were sent on <span className="font-medium">{formatWhen(lastSend.sentAt)}</span> to{" "}
                                <span className="font-medium">{lastSend.to}</span>. That login exists now, so its password won&apos;t change: you can send
                                login instructions, or reset the password on purpose.
                            </span>
                        </p>
                    )}

                    {existing && (
                        <div role="status" className="rounded-md border border-stone-200 bg-stone-50 px-3 py-3 text-sm text-stone-700 space-y-3">
                            <p className="flex items-start gap-2">
                                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                                <span>
                                    <span className="font-medium text-stone-900">{data.to}</span> already has a dashboard login. Its password and sessions stay as they are.{" "}
                                    <span className="font-medium text-stone-900">Send login instructions</span> emails the order confirmation with a login link and a
                                    &ldquo;forgot password&rdquo; link.
                                </span>
                            </p>
                            <div className="border-t border-stone-200 pt-3 space-y-2">
                                <label className="flex items-start gap-2 text-xs text-stone-600 cursor-pointer">
                                    <input type="checkbox" checked={confirmReset} onChange={(e) => setConfirmReset(e.target.checked)} disabled={sending} className="mt-0.5 accent-red-600" />
                                    <span>
                                        Instead, replace their password with the one below and sign them out of every device. Their current password stops working.
                                    </span>
                                </label>
                                <button
                                    type="button"
                                    onClick={() => submit("reset_password")}
                                    disabled={sending || !confirmReset}
                                    className={`${secondaryBtn} !h-9 !text-[13px] !text-red-600 hover:!bg-red-50 hover:!border-red-200`}
                                >
                                    <KeyRound size={14} />
                                    Reset password &amp; send new login
                                </button>
                            </div>
                        </div>
                    )}

                    <ComposeTabs tab={tab} onChange={setTab} size="lg" className="sm:hidden" />

                    {tab === "write" ? (
                        <>
                            <div className="space-y-1.5">
                                <HeaderBox>
                                    <HeaderRow id="ac-to" label="To" error={errorFor("to")}>
                                        <input
                                            id="ac-to"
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
                                    <HeaderRow id="ac-subject" label="Subject" error={errorFor("subject")}>
                                        <input
                                            id="ac-subject"
                                            type="text"
                                            value={values.subject}
                                            onChange={set("subject")}
                                            onBlur={blur("subject")}
                                            disabled={sending}
                                            maxLength={ACCESS_LIMITS.subject}
                                            className={bareInput}
                                            {...aria("subject")}
                                        />
                                    </HeaderRow>
                                </HeaderBox>
                                {headerErrors.map(({ k, msg }) => (
                                    <FieldError key={k} id={`ac-${k}-error`}>
                                        {msg}
                                    </FieldError>
                                ))}
                                <p className="text-xs text-stone-500">This email is also the customer&apos;s login for the dashboard.</p>
                            </div>

                            {/* Generated password */}
                            <div className="space-y-1.5">
                                <label htmlFor="ac-password" className="block text-[13px] font-medium text-stone-700">
                                    Password
                                </label>
                                <div
                                    className={`flex items-center gap-1 rounded-md border bg-stone-50 pl-3 pr-1 transition-colors focus-within:ring-2 ${
                                        errorFor("password")
                                            ? "border-red-300 focus-within:ring-red-500/10"
                                            : "border-stone-200 focus-within:border-stone-400 focus-within:ring-stone-900/10"
                                    }`}
                                >
                                    <KeyRound size={16} className="shrink-0 text-stone-400" />
                                    <input
                                        id="ac-password"
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="new-password"
                                        spellCheck={false}
                                        value={values.password}
                                        onChange={(e) => {
                                            update("password", e.target.value);
                                            setCopied(false);
                                        }}
                                        onBlur={blur("password")}
                                        disabled={sending}
                                        className={`${bareInput} ml-1 font-mono tracking-wide`}
                                        {...aria("password")}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((s) => !s)}
                                        className={iconBtn}
                                        title={showPassword ? "Hide password" : "Show password"}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                    >
                                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                                    </button>
                                    <button type="button" onClick={copyPassword} className={iconBtn} title="Copy password" aria-label="Copy password">
                                        {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={regenerate}
                                        disabled={sending}
                                        className={iconBtn}
                                        title="Generate a new password"
                                        aria-label="Generate a new password"
                                    >
                                        <RefreshCw size={15} />
                                    </button>
                                </div>
                                {errorFor("password") ? (
                                    <FieldError id="ac-password-error">{errorFor("password")}</FieldError>
                                ) : (
                                    <p className="text-xs text-stone-500">
                                        Randomly generated. Only a secure hash is saved, so it can&apos;t be shown again after sending. Copy it now if you want a note.
                                    </p>
                                )}
                            </div>

                            {/* Message */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <label htmlFor="ac-message" className="text-[13px] font-medium text-stone-700">
                                        Message
                                    </label>
                                    <button type="button" onClick={resetMessage} disabled={sending} className={`${ghostBtn} h-7 sm:h-7 px-2 text-xs`}>
                                        <RotateCcw size={12} />
                                        Reset
                                    </button>
                                </div>
                                <textarea
                                    id="ac-message"
                                    value={values.message}
                                    onChange={set("message")}
                                    onBlur={blur("message")}
                                    disabled={sending}
                                    rows={8}
                                    maxLength={ACCESS_LIMITS.message}
                                    className={textareaClass(errorFor("message"))}
                                    {...aria("message")}
                                />
                                <div className="flex items-start justify-between gap-3">
                                    {errorFor("message") ? (
                                        <FieldError id="ac-message-error">{errorFor("message")}</FieldError>
                                    ) : (
                                        <p className="text-xs text-stone-500">
                                            The login details, a “Log in to your dashboard” button and the payment summary are added below.
                                        </p>
                                    )}
                                    <span className="shrink-0 text-[11px] text-stone-400 tabular-nums">
                                        {values.message.length}/{ACCESS_LIMITS.message}
                                    </span>
                                </div>
                            </div>
                        </>
                    ) : (
                        <EmailPreview html={preview} to={data.to} subject={data.subject} />
                    )}

                    {error && (
                        <div role="alert" className="flex items-start gap-2 rounded-md bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                            <AlertCircle size={16} className="mt-0.5 shrink-0" />
                            {error}
                        </div>
                    )}
                </ModalBody>

                <ModalFooter>
                    <span className="hidden sm:block mr-auto text-xs text-stone-500">
                        {existing ? "Password stays the same." : "Creates the dashboard account, then sends the email."}
                    </span>
                    <button type="button" onClick={close} disabled={sending} className={secondaryBtn}>
                        Cancel
                    </button>
                    <button type="submit" disabled={sending} className={primaryBtn}>
                        {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                        {sending ? "Sending…" : existing ? "Send login instructions" : "Send login details"}
                    </button>
                </ModalFooter>
            </form>
        </Modal>
    );
}
