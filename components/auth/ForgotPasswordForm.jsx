"use client";
import React, { useState } from "react";
import Link from "next/link";
import { authClient } from "@/app/lib/authClient";
import { EMAIL_RE } from "@/app/lib/checkout";
import { Field, TextInput, PrimaryButton, Notice } from "./darkFields";

export default function ForgotPasswordForm() {
    const [email, setEmail] = useState("");
    const [fieldError, setFieldError] = useState("");
    const [error, setError] = useState("");
    const [sentTo, setSentTo] = useState("");
    const [loading, setLoading] = useState(false);

    const onSubmit = async (e) => {
        e.preventDefault();
        const cleanEmail = email.trim().toLowerCase();
        if (!EMAIL_RE.test(cleanEmail)) {
            setFieldError("Enter a valid email address");
            return;
        }
        setFieldError("");
        setError("");
        setLoading(true);
        try {
            const { error: authError } = await authClient.requestPasswordReset({ email: cleanEmail, redirectTo: "/reset-password" });
            if (authError) {
                setError(authError.status === 429 ? "Too many requests. Please wait a few minutes and try again." : "Couldn't send the email. Please try again.");
            } else {
                // Same answer whether or not the account exists, so emails can't be probed
                setSentTo(cleanEmail);
            }
        } catch {
            setError("Network error. Check your connection and try again.");
        } finally {
            setLoading(false);
        }
    };

    if (sentTo) {
        return (
            <div className="space-y-4">
                <Notice type="success">
                    If an account exists for <span className="font-semibold break-all">{sentTo}</span>, a reset link is on its way. It expires in 1 hour.
                </Notice>
                <p className="text-[13px] leading-relaxed text-white/55">Didn&apos;t get it? Check your spam folder, or try again in a few minutes.</p>
                <Link
                    href="/login"
                    className="flex h-12 w-full items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-[14px] font-semibold text-white transition-colors hover:bg-white/[0.08]"
                >
                    Back to log in
                </Link>
            </div>
        );
    }

    return (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
            {error && <Notice>{error}</Notice>}
            <Field id="email" label="Email" error={fieldError}>
                <TextInput
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoFocus
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    error={fieldError}
                />
            </Field>
            <PrimaryButton loading={loading} loadingText="Sending…">
                Send reset link
            </PrimaryButton>
        </form>
    );
}
