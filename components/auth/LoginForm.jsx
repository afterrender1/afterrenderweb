"use client";
import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/app/lib/authClient";
import { EMAIL_RE } from "@/app/lib/checkout";
import { Field, TextInput, PasswordInput, PrimaryButton, Notice } from "./darkFields";

const resetLink = (
    <Link href="/forgot-password" className="font-semibold text-white underline underline-offset-2">
        reset your password
    </Link>
);

// Plain, specific messages for each failure
const messageFor = (error) => {
    if (error.status === 429) return <>Too many sign-in attempts. Please wait a minute, then try again.</>;
    if (error.status === 403 && error.code === "ACCOUNT_PAUSED") {
        return <>Your account is paused at the moment. Reply to any email from our team and we&apos;ll help you restore access.</>;
    }
    if (error.status === 401 || error.status === 400) {
        return (
            <>
                <span className="font-semibold">That email and password don&apos;t match.</span> Check for typos (passwords are case-sensitive), or{" "}
                {resetLink}.
            </>
        );
    }
    return <>We couldn&apos;t sign you in just now. Please try again in a moment.</>;
};

export default function LoginForm({ notice }) {
    const router = useRouter();
    const passwordRef = useRef(null);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    const onSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;
        const cleanEmail = email.trim().toLowerCase();
        const errs = {};
        if (!cleanEmail) errs.email = "Enter the email your login was sent to.";
        else if (!EMAIL_RE.test(cleanEmail)) errs.email = "That doesn't look like an email address (name@example.com).";
        if (!password) errs.password = "Enter your password.";
        setFieldErrors(errs);
        setError(null);
        if (Object.keys(errs).length) return;

        setLoading(true);
        try {
            const { error: authError } = await authClient.signIn.email({ email: cleanEmail, password });
            if (authError) {
                setError(messageFor(authError));
                setLoading(false);
                passwordRef.current?.select();
                return;
            }
            // The button stays busy until the dashboard has loaded
            router.replace("/dashboard");
            router.refresh();
        } catch {
            setError(<>We couldn&apos;t reach the server. Check your internet connection and try again.</>);
            setLoading(false);
        }
    };

    return (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
            {notice && <Notice type="success">{notice}</Notice>}
            {error && <Notice>{error}</Notice>}

            <Field id="email" label="Email" error={fieldErrors.email}>
                <TextInput
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoFocus
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
                    }}
                    disabled={loading}
                    error={fieldErrors.email}
                />
            </Field>

            <Field
                id="password"
                label="Password"
                error={fieldErrors.password}
                action={
                    <Link href="/forgot-password" className="text-[12.5px] font-medium text-[#8fb6ff] hover:text-white hover:underline">
                        Forgot password?
                    </Link>
                }
            >
                <PasswordInput
                    ref={passwordRef}
                    id="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
                    }}
                    disabled={loading}
                    error={fieldErrors.password}
                />
            </Field>

            <PrimaryButton loading={loading} loadingText="Signing in…">
                Log in
            </PrimaryButton>
        </form>
    );
}
