"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/app/lib/authClient";
import { PASSWORD_MIN, passwordProblem } from "@/app/lib/account";
import { Field, PasswordInput, SubmitButton, Notice } from "./fields";

export default function ResetPasswordForm({ token }) {
    const router = useRouter();
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    if (!token) {
        return (
            <div className="space-y-4">
                <Notice>This reset link is invalid or has expired.</Notice>
                <Link
                    href="/forgot-password"
                    className="flex items-center justify-center w-full h-10 rounded-lg bg-[#1747A6] text-white text-[14px] font-semibold hover:bg-[#123C8F] transition-colors"
                >
                    Request a new link
                </Link>
            </div>
        );
    }

    const onSubmit = async (e) => {
        e.preventDefault();
        const errs = {};
        const problem = passwordProblem(password);
        if (problem) errs.password = problem;
        if (!errs.password && confirm !== password) errs.confirm = "Passwords don't match";
        setFieldErrors(errs);
        if (Object.keys(errs).length) return;

        setLoading(true);
        setError("");
        try {
            const { error: authError } = await authClient.resetPassword({ newPassword: password, token });
            if (authError) {
                setError(
                    authError.status === 429
                        ? "Too many attempts. Please wait a few minutes."
                        : "This reset link is invalid or has expired. Request a new one."
                );
                setLoading(false);
                return;
            }
            router.replace("/login?reset=1");
        } catch {
            setError("Network error. Check your connection and try again.");
            setLoading(false);
        }
    };

    return (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
            {error && <Notice>{error}</Notice>}
            <Field id="password" label="New password" error={fieldErrors.password} hint={`At least ${PASSWORD_MIN} characters`}>
                <PasswordInput
                    id="password"
                    autoComplete="new-password"
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    error={fieldErrors.password}
                />
            </Field>
            <Field id="confirm" label="Confirm new password" error={fieldErrors.confirm}>
                <PasswordInput
                    id="confirm"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    disabled={loading}
                    error={fieldErrors.confirm}
                />
            </Field>
            <SubmitButton loading={loading} loadingText="Saving…">
                Set new password
            </SubmitButton>
        </form>
    );
}
