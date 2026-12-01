"use client";
import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil } from "lucide-react";
import { authClient } from "@/app/lib/authClient";
import { Field, TextInput, Notice } from "@/components/auth/fields";
import { useToast } from "./Toaster";
import { Collapse, DetailRow, Empty, SectionCard, primaryBtn, quietBtn } from "./profileUi";

// Personal details: shown as rows; "Edit" opens the name field with a smooth animation.
// Email, phone and Instagram come from the account / order and are shown read-only.
export default function ProfileForm({ name, email, phone, instagram, memberSince }) {
    const router = useRouter();
    const toast = useToast();
    const inputRef = useRef(null);
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState(name);
    const [saved, setSaved] = useState(name);
    const [fieldError, setFieldError] = useState("");
    const [notice, setNotice] = useState(null);
    const [loading, setLoading] = useState(false);

    const trimmed = value.replace(/\s+/g, " ").trim();
    const changed = trimmed !== saved;

    const open = () => {
        setEditing(true);
        // Focus once the panel has started opening
        setTimeout(() => inputRef.current?.focus(), 120);
    };
    const cancel = () => {
        setEditing(false);
        setValue(saved);
        setFieldError("");
        setNotice(null);
    };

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
                setEditing(false);
                toast.success("Profile saved");
                // Updates the name in the sidebar and the header
                router.refresh();
            }
        } catch {
            setNotice({ type: "error", text: "We couldn't reach the server. Check your connection and try again." });
        } finally {
            setLoading(false);
        }
    };

    return (
        <SectionCard
            title="Personal details"
            action={
                !editing && (
                    <button type="button" onClick={open} className={quietBtn}>
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                    </button>
                )
            }
        >
            <dl>
                <DetailRow label="Full name">
                    <span className={editing ? "text-gray-400" : ""}>{saved || <Empty />}</span>
                </DetailRow>
            </dl>

            {/* Edit panel */}
            <Collapse open={editing}>
                <form onSubmit={onSubmit} noValidate className="px-4 sm:px-5 py-4 bg-gray-50/70 border-y border-gray-100">
                    {notice && (
                        <div className="mb-3">
                            <Notice type={notice.type}>{notice.text}</Notice>
                        </div>
                    )}
                    <Field id="name" label="Full name" error={fieldError} hint="How we address you in emails and on your projects.">
                        <TextInput
                            ref={inputRef}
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
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                        <button type="submit" disabled={!changed || loading} className={primaryBtn}>
                            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                            {loading ? "Saving…" : "Save changes"}
                        </button>
                        <button type="button" onClick={cancel} disabled={loading} className={quietBtn}>
                            Cancel
                        </button>
                    </div>
                </form>
            </Collapse>

            <dl>
                <DetailRow label="Email">
                    {email}
                    <span className="block text-[12.5px] text-gray-500 mt-0.5">This is your login. To change it, message our team.</span>
                </DetailRow>
                <DetailRow label="Phone number">{phone || <Empty />}</DetailRow>
                <DetailRow label="Instagram">{instagram ? `@${instagram}` : <Empty />}</DetailRow>
                <DetailRow label="Member since">{memberSince}</DetailRow>
            </dl>
        </SectionCard>
    );
}
