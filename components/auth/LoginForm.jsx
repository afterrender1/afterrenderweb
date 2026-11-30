"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/app/lib/authClient";
import { EMAIL_RE } from "@/app/lib/checkout";
import { Field, TextInput, PasswordInput, SubmitButton, Notice } from "./fields";

const messageFor = (error) => {
    if (!error) return "";
    if (error.status === 429) return "Too many attempts. Please wait a minute and try again.";
    if (error.status === 401 || error.status === 400) return "Incorrect email or password.";
    return "Couldn't sign you in right now. Please try again.";
};

export default function LoginForm({ notice }) {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const onSubmit = async (e) => {
        e.preventDefault();
        const cleanEmail = email.trim().toLowerCase();
        const errs = {};
        if (!EMAIL_RE.test(cleanEmail)) errs.email = "Enter a valid email address";
        if (!password) errs.password = "Enter your password";
        setFieldErrors(errs);
        if (Object.keys(errs).length) return;

        setLoading(true);
        setError("");
        try {
            const { error: authError } = await authClient.signIn.email({ email: cleanEmail, password });
            if (authError) {
                setError(messageFor(authError));
                setLoading(false);
                return;
            }
            // Keep the button busy while the dashboard loads
            router.replace("/dashboard");
            router.refresh();
        } catch {
            setError("Network error. Check your connection and try again.");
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
                    autoFocus
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    error={fieldErrors.email}
                />
            </Field>

            <Field
                id="password"
                label="Password"
                error={fieldErrors.password}
                action={
                    <Link href="/forgot-password" className="text-[12.5px] font-medium text-gray-500 hover:text-gray-900 hover:underline">
                        Forgot password?
                    </Link>
                }
            >
                <PasswordInput
                    id="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    error={fieldErrors.password}
                />
            </Field>

            <div className="pt-1">
                <SubmitButton loading={loading} loadingText="Signing in…">
                    Log in
                </SubmitButton>
            </div>
        </form>
    );
}
