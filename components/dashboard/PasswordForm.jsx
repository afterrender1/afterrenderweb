"use client";
import React, { useRef, useState } from "react";
import Link from "next/link";
import { KeyRound, Loader2 } from "lucide-react";
import { authClient } from "@/app/lib/authClient";
import { PASSWORD_MIN, passwordProblem } from "@/app/lib/account";
import { Field, PasswordInput, Notice } from "@/components/auth/fields";
import { useToast } from "./Toaster";
import { Collapse, DetailRow, SectionCard, primaryBtn, quietBtn } from "./profileUi";

const EMPTY = { current: "", next: "", confirm: "" };

// Security settings: "Change password" opens the form with a smooth animation
export default function PasswordForm() {
    const toast = useToast();
    const firstRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [values, setValues] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [notice, setNotice] = useState(null);
    const [loading, setLoading] = useState(false);

    const set = (name) => (e) => {
        setValues((v) => ({ ...v, [name]: e.target.value }));
        if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
    };

    const show = () => {
        setOpen(true);
        setTimeout(() => firstRef.current?.focus(), 120);
    };
    const close = () => {
        setOpen(false);
        setValues(EMPTY);
        setErrors({});
        setNotice(null);
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;
        const errs = {};
        if (!values.current) errs.current = "Enter your current password.";
        const problem = passwordProblem(values.next);
        if (problem) errs.next = `${problem}.`;
        else if (values.next === values.current) errs.next = "Choose a password that's different from your current one.";
        if (!errs.next && values.confirm !== values.next) errs.confirm = "This doesn't match the new password.";
        setErrors(errs);
        setNotice(null);
        if (Object.keys(errs).length) return;

        setLoading(true);
        try {
            const { error } = await authClient.changePassword({
                currentPassword: values.current,
                newPassword: values.next,
                revokeOtherSessions: true,
            });
            if (error) {
                if (error.code === "INVALID_PASSWORD") setErrors({ current: "That isn't your current password." });
                else if (error.status === 429) setNotice({ type: "error", text: "Too many attempts. Please wait a minute and try again." });
                else setNotice({ type: "error", text: "We couldn't change your password. Please try again." });
            } else {
                close();
                toast.success("Password updated. You've been signed out on your other devices.");
            }
        } catch {
            setNotice({ type: "error", text: "We couldn't reach the server. Check your connection and try again." });
        } finally {
            setLoading(false);
        }
    };

    return (
        <SectionCard
            title="Security"
            description="Your password for signing in."
            action={
                !open && (
                    <button type="button" onClick={show} className={quietBtn}>
                        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                        Change password
                    </button>
                )
            }
        >
            <dl>
                <DetailRow label="Password">
                    <span className="tracking-[0.2em] text-gray-700" aria-label="Hidden">
                        ••••••••••
                    </span>
                    <span className="block text-[12.5px] text-gray-500 mt-0.5">Changing it signs you out on your other devices.</span>
                </DetailRow>
            </dl>

            <Collapse open={open}>
                <form onSubmit={onSubmit} noValidate className="px-4 sm:px-6 py-5 border-t border-gray-100">
                    {notice && (
                        <div className="mb-3">
                            <Notice type={notice.type}>{notice.text}</Notice>
                        </div>
                    )}
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Field
                            id="current"
                            label="Current password"
                            error={errors.current}
                            action={
                                <Link href="/forgot-password" className="text-[12px] text-[#1747A6] hover:underline">
                                    Forgot?
                                </Link>
                            }
                        >
                            <PasswordInput ref={firstRef} id="current" autoComplete="current-password" value={values.current} onChange={set("current")} disabled={loading} error={errors.current} />
                        </Field>
                        <Field id="next" label="New password" error={errors.next} hint={`At least ${PASSWORD_MIN} characters`}>
                            <PasswordInput id="next" autoComplete="new-password" value={values.next} onChange={set("next")} disabled={loading} error={errors.next} />
                        </Field>
                        <Field id="confirm" label="Confirm new password" error={errors.confirm}>
                            <PasswordInput id="confirm" autoComplete="new-password" value={values.confirm} onChange={set("confirm")} disabled={loading} error={errors.confirm} />
                        </Field>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                        <button type="submit" disabled={loading} className={primaryBtn}>
                            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                            {loading ? "Updating…" : "Update password"}
                        </button>
                        <button type="button" onClick={close} disabled={loading} className={quietBtn}>
                            Cancel
                        </button>
                    </div>
                </form>
            </Collapse>
        </SectionCard>
    );
}
