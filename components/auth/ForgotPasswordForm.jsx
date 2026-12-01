"use client";
import React, { useState } from "react";
import Link from "next/link";
import { authClient } from "@/app/lib/authClient";
import { EMAIL_RE } from "@/app/lib/checkout";
import { Field, TextInput, SubmitButton, Notice } from "./fields";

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
                <p className="text-sm leading-relaxed text-gray-500">Didn&apos;t get it? Check your spam folder, or try again in a few minutes.</p>
                <Link
                    href="/login"
                    className="flex items-center justify-center w-full min-h-11 rounded-[9px] border border-gray-300 bg-white text-[14px] font-semibold text-gray-900 hover:bg-gray-50 transition-colors"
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
            <SubmitButton loading={loading} loadingText="Sending…">
                Send reset link
            </SubmitButton>
        </form>
    );
}
