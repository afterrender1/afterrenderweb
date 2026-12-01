"use client";
import React, { useState } from "react";
import Link from "next/link";
import { authClient } from "@/app/lib/authClient";
import { PASSWORD_MIN, passwordProblem } from "@/app/lib/account";
import { Field, PasswordInput, SubmitButton, Notice } from "@/components/auth/fields";
import { useToast } from "./Toaster";

const EMPTY = { current: "", next: "", confirm: "" };

export default function PasswordForm() {
    const toast = useToast();
    const [values, setValues] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [notice, setNotice] = useState(null);
    const [loading, setLoading] = useState(false);

    const set = (name) => (e) => {
        setValues((v) => ({ ...v, [name]: e.target.value }));
        if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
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
                setValues(EMPTY);
                setNotice({ type: "success", text: "Password updated. You've been signed out on your other devices." });
                toast.success("Password updated");
            }
        } catch {
            setNotice({ type: "error", text: "We couldn't reach the server. Check your connection and try again." });
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={onSubmit} noValidate className="p-5">
            {notice && (
                <div className="mb-4">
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
                    <PasswordInput id="current" autoComplete="current-password" value={values.current} onChange={set("current")} disabled={loading} error={errors.current} />
                </Field>
                <Field id="next" label="New password" error={errors.next} hint={`At least ${PASSWORD_MIN} characters`}>
                    <PasswordInput id="next" autoComplete="new-password" value={values.next} onChange={set("next")} disabled={loading} error={errors.next} />
                </Field>
                <Field id="confirm" label="Confirm new password" error={errors.confirm}>
                    <PasswordInput id="confirm" autoComplete="new-password" value={values.confirm} onChange={set("confirm")} disabled={loading} error={errors.confirm} />
                </Field>
            </div>
            <div className="mt-5 pt-4 border-t border-gray-100 flex justify-end">
                <SubmitButton loading={loading} loadingText="Updating…" className="w-auto">
                    Update password
                </SubmitButton>
            </div>
        </form>
    );
}
