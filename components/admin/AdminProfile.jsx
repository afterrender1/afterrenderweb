"use client";
import React, { useState } from "react";
import useSWR from "swr";
import { Eye, EyeOff, KeyRound, Laptop, Loader2, LogOut, Mail, Pencil, ShieldCheck, Smartphone, Check, Circle } from "lucide-react";
import { authClient } from "@/app/lib/authClient";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/app/lib/account";
import AvatarEditor from "@/components/profile/AvatarEditor";
import { Chip, Panel, PageTitle, Skeleton, Snackbar, inputClass, labelClass, primaryBtn, secondaryBtn, ghostBtn, iconBtnDanger } from "./ui";

// Admin sessions stop working 24h after sign-in (see app/lib/adminAuth.js)
const ADMIN_SESSION_MS = 24 * 60 * 60 * 1000;

const fmtDate = (v) => (v ? new Date(v).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "—");
const fmtDateTime = (v) =>
    v ? new Date(v).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—";

// "Chrome on Windows" from a user agent string
const describeDevice = (ua = "") => {
    const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : null;
    const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : null;
    const label = browser && os ? `${browser} on ${os}` : browser || os || "Unknown device";
    return { label, mobile: /Mobile|iPhone|Android/.test(ua) };
};

// Signed-in sessions (Better Auth's own list-sessions endpoint); fetchedAt dates the "expired" check
const loadSessions = async () => {
    const { data, error } = await authClient.listSessions();
    if (error) throw Object.assign(new Error(error.message || "Couldn't load your devices."), { status: error.status });
    return { sessions: data || [], fetchedAt: Date.now() };
};

/* ---------- Small pieces ---------- */
const Section = ({ icon: Icon, title, description, action, children }) => (
    <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 sm:px-6 py-4 sm:py-5 border-b border-stone-100">
            <div className="flex items-start gap-3 min-w-0">
                <span className="size-9 shrink-0 grid place-items-center rounded-lg border border-stone-200 text-stone-600">
                    <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold text-stone-900">{title}</h2>
                    {description && <p className="text-[13px] text-stone-500 mt-0.5">{description}</p>}
                </div>
            </div>
            {action}
        </div>
        {children}
    </Panel>
);

const Row = ({ label, children }) => (
    <div className="grid gap-1 sm:grid-cols-[180px_1fr] sm:gap-6 px-5 sm:px-6 py-4 border-b border-dashed border-stone-200 last:border-b-0">
        <dt className="text-[13px] font-medium text-stone-500">{label}</dt>
        <dd className="text-sm text-stone-900 min-w-0 break-words">{children}</dd>
    </div>
);

const FieldError = ({ id, children }) =>
    children ? (
        <p id={id} className="mt-1.5 text-[13px] text-red-600">
            {children}
        </p>
    ) : null;

const errorRing = (error) => (error ? "!border-red-300 focus:!ring-red-500/15" : "");

const PasswordField = ({ id, label, value, onChange, error, autoComplete, disabled, action, autoFocus }) => {
    const [visible, setVisible] = useState(false);
    return (
        <div>
            <div className="flex items-center justify-between gap-2">
                <label htmlFor={id} className={labelClass}>
                    {label}
                </label>
                {action}
            </div>
            <div className="relative">
                <input
                    id={id}
                    type={visible ? "text" : "password"}
                    value={value}
                    onChange={onChange}
                    autoComplete={autoComplete}
                    autoFocus={autoFocus}
                    disabled={disabled}
                    spellCheck={false}
                    maxLength={PASSWORD_MAX}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className={`${inputClass} pr-11 ${errorRing(error)}`}
                />
                <button
                    type="button"
                    onClick={() => setVisible((v) => !v)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 size-8 grid place-items-center rounded-md text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
                    aria-label={visible ? "Hide password" : "Show password"}
                    title={visible ? "Hide password" : "Show password"}
                >
                    {visible ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
            </div>
            <FieldError id={`${id}-error`}>{error}</FieldError>
        </div>
    );
};

const Rule = ({ ok, children }) => (
    <li className={`flex items-center gap-2 text-[13px] ${ok ? "text-emerald-700" : "text-stone-500"}`}>
        {ok ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : <Circle size={6} className="mx-1 fill-current" aria-hidden="true" />}
        {children}
        <span className="sr-only">{ok ? "(done)" : "(not yet)"}</span>
    </li>
);

/* ---------- Personal details ---------- */
const DetailsSection = ({ user, onToast }) => {
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    const trimmed = value.replace(/\s+/g, " ").trim();
    const changed = trimmed !== (user.name || "");

    const open = () => {
        setValue(user.name || "");
        setError("");
        setEditing(true);
    };

    const save = async (e) => {
        e.preventDefault();
        if (!changed || saving) return;
        if (trimmed.length < 2) return setError("Enter your full name.");
        if (trimmed.length > 60) return setError("Keep your name under 60 characters.");
        setError("");
        setSaving(true);
        try {
            const { error: err } = await authClient.updateUser({ name: trimmed });
            if (err) {
                onToast({
                    type: "error",
                    title: "Name not saved",
                    message: err.status === 429 ? "Too many changes. Wait a minute and try again." : "We couldn't save your name. Please try again.",
                });
            } else {
                setEditing(false);
                onToast({ type: "success", title: "Profile updated", message: `Your name is now “${trimmed}”.` });
            }
        } catch {
            onToast({ type: "error", title: "Can't reach the server", message: "Check your connection and try again." });
        } finally {
            setSaving(false);
        }
    };

    return (
        <Section
            icon={Pencil}
            title="Personal details"
            description="How your name appears in the studio."
            action={
                !editing && (
                    <button type="button" onClick={open} className={secondaryBtn}>
                        <Pencil size={14} aria-hidden="true" />
                        Edit
                    </button>
                )
            }
        >
            {editing ? (
                <form onSubmit={save} noValidate className="px-5 sm:px-6 py-5 bg-stone-50/60">
                    <label htmlFor="admin-name" className={labelClass}>
                        Full name
                    </label>
                    <input
                        id="admin-name"
                        autoFocus
                        autoComplete="name"
                        value={value}
                        maxLength={80}
                        disabled={saving}
                        onChange={(e) => {
                            setValue(e.target.value);
                            if (error) setError("");
                        }}
                        aria-invalid={Boolean(error) || undefined}
                        aria-describedby={error ? "admin-name-error" : undefined}
                        className={`${inputClass} max-w-md ${errorRing(error)}`}
                    />
                    <FieldError id="admin-name-error">{error}</FieldError>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <button type="submit" disabled={!changed || saving} className={primaryBtn}>
                            {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                            {saving ? "Saving…" : "Save changes"}
                        </button>
                        <button type="button" onClick={() => setEditing(false)} disabled={saving} className={ghostBtn}>
                            Cancel
                        </button>
                    </div>
                </form>
            ) : (
                <dl>
                    <Row label="Full name">{user.name || <span className="text-stone-400">Not set</span>}</Row>
                </dl>
            )}
            <dl className="border-t border-dashed border-stone-200">
                <Row label="Email">
                    {user.email}
                    <span className="block text-[12.5px] text-stone-500 mt-0.5">This is your login email.</span>
                </Row>
                <Row label="Role">
                    <Chip dot="bg-stone-900">Admin</Chip>
                </Row>
                <Row label="Member since">{fmtDate(user.createdAt)}</Row>
            </dl>
        </Section>
    );
};

/* ---------- Password ---------- */
const EMPTY = { current: "", next: "", confirm: "" };

const PasswordSection = ({ onToast, onChanged }) => {
    const [open, setOpen] = useState(false);
    const [values, setValues] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);

    const set = (name) => (e) => {
        setValues((v) => ({ ...v, [name]: e.target.value }));
        if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
    };
    const close = () => {
        setOpen(false);
        setValues(EMPTY);
        setErrors({});
    };

    const longEnough = values.next.length >= PASSWORD_MIN;
    const different = Boolean(values.next) && values.next !== values.current;
    const matches = Boolean(values.confirm) && values.confirm === values.next;

    const submit = async (e) => {
        e.preventDefault();
        if (saving) return;
        const errs = {};
        if (!values.current) errs.current = "Enter your current password.";
        if (!values.next) errs.next = "Enter a new password.";
        else if (!longEnough) errs.next = `Use at least ${PASSWORD_MIN} characters.`;
        else if (!different) errs.next = "Choose a password that's different from your current one.";
        if (!errs.next && values.confirm !== values.next) errs.confirm = "This doesn't match the new password.";
        setErrors(errs);
        if (Object.keys(errs).length) {
            onToast({ type: "error", title: "Check the password fields", message: Object.values(errs)[0] });
            return;
        }

        setSaving(true);
        try {
            const { error } = await authClient.changePassword({
                currentPassword: values.current,
                newPassword: values.next,
                revokeOtherSessions: true,
            });
            if (error) {
                if (error.code === "INVALID_PASSWORD") {
                    setErrors({ current: "That isn't your current password." });
                    onToast({ type: "error", title: "Password not changed", message: "Your current password is incorrect." });
                } else {
                    onToast({
                        type: "error",
                        title: "Password not changed",
                        message: error.status === 429 ? "Too many attempts. Wait a minute and try again." : "We couldn't change your password. Please try again.",
                    });
                }
            } else {
                close();
                onChanged();
                onToast({ type: "success", title: "Password changed", message: "You've been signed out on every other device." });
            }
        } catch {
            onToast({ type: "error", title: "Can't reach the server", message: "Check your connection and try again." });
        } finally {
            setSaving(false);
        }
    };

    return (
        <Section
            icon={KeyRound}
            title="Password"
            description="Changing it signs you out on your other devices."
            action={
                !open && (
                    <button type="button" onClick={() => setOpen(true)} className={secondaryBtn}>
                        <KeyRound size={14} aria-hidden="true" />
                        Change password
                    </button>
                )
            }
        >
            {open ? (
                <form onSubmit={submit} noValidate className="px-5 sm:px-6 py-5 bg-stone-50/60">
                    <div className="grid gap-4 md:grid-cols-3">
                        <PasswordField
                            id="current-password"
                            label="Current password"
                            autoComplete="current-password"
                            autoFocus
                            value={values.current}
                            onChange={set("current")}
                            error={errors.current}
                            disabled={saving}
                            action={
                                <a href="/forgot-password" target="_blank" rel="noopener noreferrer" className="mb-1.5 text-[12.5px] font-medium text-stone-500 hover:text-stone-900 underline-offset-2 hover:underline">
                                    Forgot?
                                </a>
                            }
                        />
                        <PasswordField id="new-password" label="New password" autoComplete="new-password" value={values.next} onChange={set("next")} error={errors.next} disabled={saving} />
                        <PasswordField id="confirm-password" label="Confirm new password" autoComplete="new-password" value={values.confirm} onChange={set("confirm")} error={errors.confirm} disabled={saving} />
                    </div>
                    <ul className="mt-4 grid gap-1.5 sm:grid-cols-3" aria-label="Password requirements">
                        <Rule ok={longEnough}>At least {PASSWORD_MIN} characters</Rule>
                        <Rule ok={different}>Different from current</Rule>
                        <Rule ok={matches}>Both new passwords match</Rule>
                    </ul>
                    <div className="mt-5 flex flex-wrap gap-2">
                        <button type="submit" disabled={saving} className={primaryBtn}>
                            {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                            {saving ? "Updating…" : "Update password"}
                        </button>
                        <button type="button" onClick={close} disabled={saving} className={ghostBtn}>
                            Cancel
                        </button>
                    </div>
                </form>
            ) : (
                <dl>
                    <Row label="Current password">
                        <span className="tracking-[0.25em] text-stone-700" aria-label="Hidden">
                            ••••••••••
                        </span>
                    </Row>
                </dl>
            )}
        </Section>
    );
};

/* ---------- Signed-in devices ---------- */
const DevicesSection = ({ currentId, currentToken, swr, onToast }) => {
    const { data, error, isLoading, mutate } = swr;
    const [busy, setBusy] = useState(null); // session id being signed out, or "others"

    const sessions = [...(data?.sessions || [])].sort((a, b) => {
        const ac = a.id === currentId ? 1 : 0;
        const bc = b.id === currentId ? 1 : 0;
        return bc - ac || new Date(b.createdAt) - new Date(a.createdAt);
    });
    const others = sessions.filter((s) => s.id !== currentId);

    const revokeOne = async (s) => {
        setBusy(s.id);
        try {
            const { error: err } = await authClient.revokeSession({ token: s.token });
            if (err) throw err;
            await mutate();
            onToast({ type: "success", title: "Device signed out", message: `${describeDevice(s.userAgent).label} can no longer open the studio.` });
        } catch {
            onToast({ type: "error", title: "Couldn't sign out that device", message: "Please try again." });
        } finally {
            setBusy(null);
        }
    };

    const revokeOthers = async () => {
        setBusy("others");
        try {
            const { error: err } = await authClient.revokeOtherSessions();
            if (err) throw err;
            await mutate();
            onToast({ type: "success", title: "Other devices signed out", message: "Only this browser is signed in now." });
        } catch {
            onToast({ type: "error", title: "Couldn't sign out other devices", message: "Please try again." });
        } finally {
            setBusy(null);
        }
    };

    return (
        <Section
            icon={ShieldCheck}
            title="Signed-in devices"
            description="Where your account is signed in right now."
            action={
                others.length > 0 && (
                    <button type="button" onClick={revokeOthers} disabled={Boolean(busy)} className={`${secondaryBtn} text-red-600 hover:!bg-red-50 hover:!border-red-200`}>
                        {busy === "others" ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <LogOut size={14} aria-hidden="true" />}
                        Sign out others
                    </button>
                )
            }
        >
            {isLoading ? (
                <div className="p-5 sm:p-6 space-y-3">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                </div>
            ) : error ? (
                <div className="px-5 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-stone-600">We couldn&apos;t load your devices.</p>
                    <button type="button" onClick={() => mutate()} className={secondaryBtn}>
                        Try again
                    </button>
                </div>
            ) : sessions.length === 0 ? (
                <p className="px-5 sm:px-6 py-6 text-sm text-stone-500">No active sessions found.</p>
            ) : (
                <ul className="divide-y divide-stone-100">
                    {sessions.map((s) => {
                        const device = describeDevice(s.userAgent);
                        const Icon = device.mobile ? Smartphone : Laptop;
                        const isCurrent = s.id === currentId || (currentToken && s.token === currentToken);
                        const adminExpired = data.fetchedAt - new Date(s.createdAt).getTime() > ADMIN_SESSION_MS;
                        return (
                            <li key={s.id} className="flex items-center gap-3 sm:gap-4 px-5 sm:px-6 py-4">
                                <span className="size-10 shrink-0 grid place-items-center rounded-full bg-stone-100 text-stone-600">
                                    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                                </span>
                                <div className="flex-1 min-w-0">
                                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-stone-900">
                                        <span className="truncate">{device.label}</span>
                                        {isCurrent && <Chip dot="bg-emerald-500">This device</Chip>}
                                        {!isCurrent && adminExpired && <Chip dot="bg-stone-400" title="Admin sessions stop working 24 hours after sign-in">Admin access expired</Chip>}
                                    </p>
                                    <p className="mt-0.5 text-[13px] text-stone-500 truncate">
                                        {s.ipAddress ? `${s.ipAddress} · ` : ""}Signed in {fmtDateTime(s.createdAt)}
                                    </p>
                                </div>
                                {!isCurrent && (
                                    <button
                                        type="button"
                                        onClick={() => revokeOne(s)}
                                        disabled={Boolean(busy)}
                                        className={iconBtnDanger}
                                        aria-label={`Sign out ${device.label}`}
                                        title="Sign out this device"
                                    >
                                        {busy === s.id ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
                                    </button>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </Section>
    );
};

/* ---------- Page ---------- */
const ProfileSkeleton = () => (
    <div className="space-y-5" aria-hidden="true">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Skeleton className="h-72 w-full rounded-2xl" />
            <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
    </div>
);

export default function AdminProfile() {
    const { data: session, isPending, error, refetch } = authClient.useSession();
    const [toast, setToast] = useState(null);
    const devices = useSWR(session?.user ? "auth:list-sessions" : null, loadSessions);
    const closeToast = React.useCallback(() => setToast(null), []);

    const user = session?.user;
    const current = session?.session;

    return (
        <>
            <PageTitle title="Profile" description="Your admin account, password and signed-in devices." />

            {isPending && !session ? (
                <ProfileSkeleton />
            ) : error || !user ? (
                <Panel className="px-6 py-10 text-center">
                    <p className="text-sm font-semibold text-stone-900">We couldn&apos;t load your profile</p>
                    <p className="mt-1 text-sm text-stone-500">Refresh the page, or sign in again if your session has ended.</p>
                </Panel>
            ) : (
                <div className="space-y-5">
                    {/* Identity */}
                    <Panel className="p-5 sm:p-6">
                        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                            <div className="flex items-center gap-4 min-w-0">
                                <AvatarEditor
                                    name={user.name}
                                    email={user.email}
                                    image={user.image || null}
                                    className="size-16 sm:size-20 text-xl sm:text-2xl"
                                    fallbackClass="bg-stone-100 text-stone-600"
                                    notify={(type, title, message) => setToast({ type, title, message })}
                                    onChanged={() => refetch()}
                                />
                                <div className="min-w-0">
                                    <p className="flex flex-wrap items-center gap-2">
                                        <span className="text-lg sm:text-xl font-semibold tracking-tight text-stone-900 truncate">{user.name || "Admin"}</span>
                                        <Chip dot="bg-stone-900">Admin</Chip>
                                    </p>
                                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-stone-500 min-w-0">
                                        <Mail size={14} className="shrink-0" aria-hidden="true" />
                                        <span className="truncate">{user.email}</span>
                                    </p>
                                </div>
                            </div>
                            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200 md:min-w-[380px]">
                                <div className="bg-white px-4 py-3">
                                    <dt className="text-xs font-medium text-stone-500">Signed in</dt>
                                    <dd className="mt-1 text-sm font-semibold text-stone-900 tabular-nums">{fmtDateTime(current?.createdAt)}</dd>
                                </div>
                                <div className="bg-white px-4 py-3">
                                    <dt className="text-xs font-medium text-stone-500">Admin access until</dt>
                                    <dd className="mt-1 text-sm font-semibold text-stone-900 tabular-nums">
                                        {current?.createdAt ? fmtDateTime(new Date(current.createdAt).getTime() + ADMIN_SESSION_MS) : "—"}
                                    </dd>
                                </div>
                            </dl>
                        </div>
                    </Panel>

                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start">
                        <div className="space-y-5 min-w-0">
                            <DetailsSection key={user.name || ""} user={user} onToast={setToast} />
                            <PasswordSection onToast={setToast} onChanged={() => devices.mutate()} />
                        </div>
                        <div className="min-w-0">
                            <DevicesSection currentId={current?.id} currentToken={current?.token} swr={devices} onToast={setToast} />
                        </div>
                    </div>
                </div>
            )}

            <Snackbar toast={toast} onClose={closeToast} />
        </>
    );
}
