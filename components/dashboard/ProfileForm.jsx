"use client";
import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Pencil } from "lucide-react";
import { authClient } from "@/app/lib/authClient";
import { NAME_MAX, cleanName, validateContact, validateName } from "@/app/lib/profile";
import { Field, TextInput, Notice } from "@/components/auth/fields";
import { useToast } from "./Toaster";
import { Collapse, DetailRow, Empty, SectionCard, primaryBtn, quietBtn } from "./profileUi";

const Locked = ({ children }) => (
    <span className="mt-1 flex items-center gap-1.5 text-[12px] text-gray-500">
        <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
        {children}
    </span>
);

async function saveContact(body) {
    const res = await fetch("/api/dashboard/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    if (res.status === 401) {
        // Session ended: a full page load back to /login
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/login";
        return null;
    }
    if (!res.ok || !data?.success) throw Object.assign(new Error(data?.error || "We couldn't save your details. Please try again."), { errors: data?.errors });
    return data.profile;
}

// Personal details: shown as rows; "Edit" opens name, phone and Instagram in one form. Email (the login) and
// member since are read-only. The name is saved on the account (Better Auth); phone and Instagram on the profile.
export default function ProfileForm({ name, email, phone, instagram, memberSince }) {
    const router = useRouter();
    const toast = useToast();
    const inputRef = useRef(null);
    const initial = { name, phone, instagram };
    const [editing, setEditing] = useState(false);
    const [saved, setSaved] = useState(initial);
    const [values, setValues] = useState(initial);
    const [errors, setErrors] = useState({});
    const [notice, setNotice] = useState(null);
    const [loading, setLoading] = useState(false);

    const nameValue = cleanName(values.name);
    const contact = validateContact(values);
    const nameChanged = nameValue !== saved.name;
    const contactChanged = contact.data.phone !== saved.phone || contact.data.instagram !== saved.instagram;
    const changed = nameChanged || contactChanged;

    const set = (key) => (e) => {
        setValues((v) => ({ ...v, [key]: e.target.value }));
        if (errors[key]) setErrors((er) => ({ ...er, [key]: "" }));
    };

    const open = () => {
        setValues(saved);
        setEditing(true);
        // Focus once the panel has started opening
        setTimeout(() => inputRef.current?.focus(), 120);
    };
    const cancel = () => {
        setEditing(false);
        setValues(saved);
        setErrors({});
        setNotice(null);
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        if (!changed || loading) return;
        const nextErrors = { name: validateName(values.name), ...contact.errors };
        if (Object.values(nextErrors).some(Boolean)) return setErrors(nextErrors);
        setErrors({});
        setNotice(null);
        setLoading(true);
        let next = { ...saved };
        try {
            if (nameChanged) {
                const { error } = await authClient.updateUser({ name: nameValue });
                if (error) {
                    setNotice({ type: "error", text: error.status === 429 ? "Too many changes. Please wait a minute." : "We couldn't save your name. Please try again." });
                    return;
                }
                next = { ...next, name: nameValue };
            }
            if (contactChanged) {
                try {
                    const profile = await saveContact(contact.data);
                    if (!profile) return;
                    next = { ...next, phone: profile.phone, instagram: profile.instagram };
                } catch (err) {
                    if (err.errors) setErrors(err.errors);
                    setNotice({ type: "error", text: err.message });
                    return;
                }
            }
            setEditing(false);
            toast.success("Profile saved");
            // Updates the name in the sidebar and the header
            if (nameChanged) router.refresh();
        } catch {
            setNotice({ type: "error", text: "We couldn't reach the server. Check your connection and try again." });
        } finally {
            // Whatever did save stays saved (a name change survives a failed phone save)
            setSaved(next);
            setLoading(false);
        }
    };

    return (
        <SectionCard
            title="Personal details"
            description="Your name and how we reach you."
            action={
                !editing && (
                    <button type="button" onClick={open} className={quietBtn}>
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                    </button>
                )
            }
        >
            <Collapse open={editing}>
                <form onSubmit={onSubmit} noValidate className="px-4 sm:px-6 py-5 border-b border-gray-100">
                    {notice && (
                        <div className="mb-4">
                            <Notice type={notice.type}>{notice.text}</Notice>
                        </div>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                            <Field id="name" label="Full name" error={errors.name} hint="How we address you in emails and on your projects.">
                                <TextInput ref={inputRef} id="name" autoComplete="name" value={values.name} maxLength={NAME_MAX + 20} onChange={set("name")} disabled={loading} error={errors.name} />
                            </Field>
                        </div>
                        <Field id="phone" label="Phone number" error={errors.phone} hint="Optional">
                            <TextInput id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+1 555 123 4567" value={values.phone} maxLength={30} onChange={set("phone")} disabled={loading} error={errors.phone} />
                        </Field>
                        <Field id="instagram" label="Instagram" error={errors.instagram} hint="Optional · your handle or profile link">
                            <TextInput id="instagram" autoComplete="off" placeholder="@yourhandle" value={values.instagram} maxLength={80} onChange={set("instagram")} disabled={loading} error={errors.instagram} />
                        </Field>
                    </div>
                    <div className="mt-5 flex flex-wrap items-center gap-2">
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
                {!editing && (
                    <>
                        <DetailRow label="Full name">{saved.name || <Empty />}</DetailRow>
                        <DetailRow label="Phone number">{saved.phone || <Empty />}</DetailRow>
                        <DetailRow label="Instagram">{saved.instagram ? `@${saved.instagram}` : <Empty />}</DetailRow>
                    </>
                )}
                <DetailRow label="Email">
                    <span className="block">{email}</span>
                    <Locked>Your login email. To change it, message our team.</Locked>
                </DetailRow>
                <DetailRow label="Member since">
                    <span className="block">{memberSince}</span>
                    <Locked>Set when you joined</Locked>
                </DetailRow>
            </dl>
        </SectionCard>
    );
}
