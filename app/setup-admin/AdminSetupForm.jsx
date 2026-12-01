"use client";
import React, { useState } from "react";
import { Field, TextInput, PasswordInput, SubmitButton, Notice } from "@/components/auth/fields";

const EMPTY = { name: "", email: "", password: "", confirm: "" };

// ONE-TIME admin account form. Delete with the rest of /setup-admin after use.
export default function AdminSetupForm() {
    const [values, setValues] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);

    const set = (k) => (e) => {
        setValues((v) => ({ ...v, [k]: e.target.value }));
        if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        try {
            const res = await fetch("/api/setup-admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success) {
                setErrors(data?.errors || {});
                setError(data?.error || "Couldn't create the admin account.");
                return;
            }
            setDone(true);
        } catch {
            setError("We couldn't reach the server. Try again.");
        } finally {
            setLoading(false);
        }
    };

    if (done) {
        return (
            <Notice type="success">
                Admin account created. Sign in at{" "}
                <a href="/admin" className="font-semibold underline">
                    /admin
                </a>
                . Now ask to remove this setup page.
            </Notice>
        );
    }

    return (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
            {error && <Notice>{error}</Notice>}
            <Field id="name" label="Your name" error={errors.name}>
                <TextInput id="name" autoComplete="name" value={values.name} onChange={set("name")} disabled={loading} error={errors.name} />
            </Field>
            <Field id="email" label="Admin email" error={errors.email} hint="Use an email that isn't a customer account. Sign-in alerts and password resets go here.">
                <TextInput id="email" type="email" autoComplete="email" value={values.email} onChange={set("email")} disabled={loading} error={errors.email} />
            </Field>
            <Field id="password" label="Password" error={errors.password} hint="At least 12 characters.">
                <PasswordInput id="password" autoComplete="new-password" value={values.password} onChange={set("password")} disabled={loading} error={errors.password} />
            </Field>
            <Field id="confirm" label="Confirm password" error={errors.confirm}>
                <PasswordInput id="confirm" autoComplete="new-password" value={values.confirm} onChange={set("confirm")} disabled={loading} error={errors.confirm} />
            </Field>
            <SubmitButton loading={loading} loadingText="Creating…">
                Create admin account
            </SubmitButton>
        </form>
    );
}
