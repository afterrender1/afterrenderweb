"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/app/lib/authClient";
import { Field, TextInput, SubmitButton, Notice } from "@/components/auth/fields";
import { useToast } from "./Toaster";

const ReadOnly = ({ id, label, value, hint }) => (
    <Field id={id} label={label} hint={hint}>
        <TextInput id={id} value={value || "—"} readOnly disabled />
    </Field>
);

export default function ProfileForm({ name, email, phone, instagram, memberSince }) {
    const router = useRouter();
    const toast = useToast();
    const [value, setValue] = useState(name);
    const [saved, setSaved] = useState(name);
    const [fieldError, setFieldError] = useState("");
    const [notice, setNotice] = useState(null);
    const [loading, setLoading] = useState(false);

    const trimmed = value.replace(/\s+/g, " ").trim();
    const changed = trimmed !== saved;

    const onSubmit = async (e) => {
        e.preventDefault();
        if (!changed || loading) return;
        if (trimmed.length < 2) return setFieldError("Enter your full name.");
        if (trimmed.length > 60) return setFieldError("Keep your name under 60 characters.");
        setFieldError("");
        setNotice(null);
        setLoading(true);
        try {
            const { error } = await authClient.updateUser({ name: trimmed });
            if (error) {
                setNotice({ type: "error", text: error.status === 429 ? "Too many changes. Please wait a minute." : "We couldn't save your name. Please try again." });
            } else {
                setSaved(trimmed);
                setValue(trimmed);
                setNotice({ type: "success", text: "Your name was updated." });
                toast.success("Profile saved");
                // Updates the name in the sidebar
                router.refresh();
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
            <div className="grid gap-4 sm:grid-cols-2">
                <Field id="name" label="Full name" error={fieldError}>
                    <TextInput
                        id="name"
                        autoComplete="name"
                        value={value}
                        maxLength={80}
                        onChange={(e) => {
                            setValue(e.target.value);
                            if (fieldError) setFieldError("");
                        }}
                        disabled={loading}
                        error={fieldError}
                    />
                </Field>
                <ReadOnly id="email" label="Email" value={email} hint="This is your login. To change it, message our team." />
                <ReadOnly id="phone" label="Phone" value={phone} hint="From your order." />
                <ReadOnly id="instagram" label="Instagram" value={instagram ? `@${instagram}` : ""} hint="From your order." />
            </div>

            <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-gray-500">Member since {memberSince}</p>
                <div className={changed ? "" : "opacity-50 pointer-events-none"}>
                    <SubmitButton loading={loading} loadingText="Saving…" className="w-auto">
                        Save changes
                    </SubmitButton>
                </div>
            </div>
        </form>
    );
}
