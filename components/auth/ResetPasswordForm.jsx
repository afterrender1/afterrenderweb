"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/app/lib/authClient";
import { PASSWORD_MIN, passwordProblem } from "@/app/lib/account";
import { Field, PasswordInput, PrimaryButton, Notice } from "./darkFields";

export default function ResetPasswordForm({ token, invite = false }) {
    const router = useRouter();
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    if (!token) {
        return (
            <div className="space-y-4">
                <Notice>{invite ? "This invite link is invalid or has expired. Request a new link with your email below, or ask the team for a new invite." : "This reset link is invalid or has expired."}</Notice>
                <Link href="/forgot-password" className="inline-flex text-[13.5px] font-semibold text-[#8fb6ff] hover:text-white hover:underline">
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
                        : invite
                          ? "This invite link is invalid or has expired. Ask the team for a new invite."
                          : "This reset link is invalid or has expired. Request a new one."
                );
                setLoading(false);
                return;
            }
            router.replace(invite ? "/login?invited=1" : "/login?reset=1");
        } catch {
            setError("Network error. Check your connection and try again.");
            setLoading(false);
        }
    };

    return (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
            {error && <Notice>{error}</Notice>}
            <Field id="password" label={invite ? "Password" : "New password"} error={fieldErrors.password} hint={`At least ${PASSWORD_MIN} characters`}>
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
            <Field id="confirm" label={invite ? "Confirm password" : "Confirm new password"} error={fieldErrors.confirm}>
                <PasswordInput
                    id="confirm"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    disabled={loading}
                    error={fieldErrors.confirm}
                />
            </Field>
            <PrimaryButton loading={loading} loadingText="Saving…">
                {invite ? "Set password" : "Set new password"}
            </PrimaryButton>
        </form>
    );
}
