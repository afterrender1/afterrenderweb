"use client";
import React, { useState } from "react";
import { useSWRConfig } from "swr";
import { UserPlus, UserCog, Mail, Pencil, UserX, UserCheck, Loader2, AlertTriangle } from "lucide-react";
import {
    PageTitle,
    RefreshButton,
    Panel,
    Avatar,
    Chip,
    EmptyState,
    Skeleton,
    Modal,
    ModalHeader,
    ModalBody,
    ModalFooter,
    modalPanel,
    OverflowMenu,
    ConfirmDialog,
    Snackbar,
    api,
    friendlyError,
    inputClass,
    labelClass,
    selectClass,
    primaryBtn,
    secondaryBtn,
} from "./ui";
import { useEditors, KEYS } from "./hooks";
import { formatDate } from "./shared";

const CAPACITY_MAX = 50;

const Stat = ({ label, value, tone = "" }) => (
    <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wider text-stone-400 truncate">{label}</p>
        <p className={`mt-0.5 text-base font-semibold tabular-nums ${tone || "text-stone-900"}`}>{value}</p>
    </div>
);

function EditorForm({ editor, onClose, onDone }) {
    const editing = Boolean(editor);
    const [name, setName] = useState(editor?.name || "");
    const [email, setEmail] = useState(editor?.email || "");
    const [capacity, setCapacity] = useState(String(editor?.capacity || 4));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
            const body = { name: name.trim(), capacity: Number(capacity) };
            if (editing) await api(`/api/admin/editors/${editor.id}`, { method: "PATCH", body: JSON.stringify(body) });
            else await api("/api/admin/editors", { method: "POST", body: JSON.stringify({ ...body, email: email.trim() }) });
            await onDone(editing ? "Editor updated." : `Invite sent to ${email.trim()}.`);
            onClose();
        } catch (err) {
            setError(friendlyError(err, "Couldn't save the editor."));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Modal onClose={() => !busy && onClose()} className="sm:max-w-md">
            <form onSubmit={submit} className={modalPanel} noValidate>
                <ModalHeader title={editing ? "Edit editor" : "Add an editor"} onClose={onClose} disabled={busy} />
                <ModalBody className="space-y-4">
                    <div>
                        <label htmlFor="editor-name" className={labelClass}>
                            Name
                        </label>
                        <input id="editor-name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} autoComplete="off" required maxLength={80} autoFocus />
                    </div>
                    <div>
                        <label htmlFor="editor-email" className={labelClass}>
                            Email
                        </label>
                        <input
                            id="editor-email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className={inputClass}
                            autoComplete="off"
                            required
                            disabled={editing}
                        />
                        {!editing && <p className="mt-1.5 text-xs text-stone-500">They get a link to set their own password (valid 72 hours), then log in on the normal login page.</p>}
                    </div>
                    <div>
                        <label htmlFor="editor-capacity" className={labelClass}>
                            Daily capacity (videos)
                        </label>
                        <input id="editor-capacity" type="number" inputMode="numeric" min={1} max={CAPACITY_MAX} value={capacity} onChange={(e) => setCapacity(e.target.value)} className={`${inputClass} sm:max-w-32`} required />
                    </div>
                    {error && (
                        <p role="alert" className="text-sm text-red-600">
                            {error}
                        </p>
                    )}
                </ModalBody>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
                        Cancel
                    </button>
                    <button type="submit" disabled={busy || !name.trim() || (!editing && !email.trim())} className={primaryBtn}>
                        {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                        {editing ? "Save" : "Send invite"}
                    </button>
                </ModalFooter>
            </form>
        </Modal>
    );
}

function DeactivateDialog({ editor, editors, onClose, onDone }) {
    const others = editors.filter((e) => e.active && e.id !== editor.id);
    const [to, setTo] = useState(others[0]?.id || "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const confirm = async () => {
        setBusy(true);
        setError("");
        try {
            const res = await api(`/api/admin/editors/${editor.id}`, { method: "PATCH", body: JSON.stringify({ action: "deactivate", reassignTo: to || null }) });
            await onDone(`${editor.name} deactivated.${res.clientsMoved || res.videosMoved ? ` Moved ${res.clientsMoved} client(s) and ${res.videosMoved} video(s).` : ""}`);
            onClose();
        } catch (err) {
            setError(friendlyError(err, "Couldn't deactivate the editor."));
            setBusy(false);
        }
    };
    return (
        <ConfirmDialog title={`Deactivate ${editor.name}?`} tone="danger" icon={UserX} confirmLabel="Deactivate" busyLabel="Deactivating…" busy={busy} onClose={onClose} onConfirm={confirm}>
            <p>They&apos;re signed out and can&apos;t log in. Their delivered work and history stay as they are.</p>
            {editor.clients > 0 || editor.open > 0 ? (
                <div>
                    <label htmlFor="handover" className={labelClass}>
                        Hand {editor.clients} client(s) and {editor.open} unfinished video(s) to
                    </label>
                    <select id="handover" value={to} onChange={(e) => setTo(e.target.value)} className={selectClass} disabled={busy}>
                        <option value="">Nobody (leave unassigned)</option>
                        {others.map((e) => (
                            <option key={e.id} value={e.id}>
                                {e.name || e.email}
                            </option>
                        ))}
                    </select>
                </div>
            ) : null}
            {error && (
                <p role="alert" className="text-red-600">
                    {error}
                </p>
            )}
        </ConfirmDialog>
    );
}

function EditorCard({ e, onEdit, onInvite, onDeactivate, onReactivate }) {
    const load = e.inProgress / e.capacity;
    return (
        <Panel className={`p-4 sm:p-5 ${e.active ? "" : "opacity-70"}`}>
            <div className="flex items-start gap-3">
                <Avatar text={e.name || e.email} src={e.image} />
                <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-stone-900 truncate">{e.name || e.email}</p>
                    <p className="text-sm text-stone-500 truncate">{e.email}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {!e.active ? <Chip dot="bg-red-500">Deactivated</Chip> : e.invited ? <Chip dot="bg-amber-500">Invite pending</Chip> : <Chip dot="bg-emerald-500">Active</Chip>}
                        <Chip dot="bg-stone-400">Since {formatDate(e.createdAt)}</Chip>
                    </div>
                </div>
                <OverflowMenu
                    label={`Actions for ${e.name || e.email}`}
                    items={[
                        { label: "Edit name or capacity", icon: Pencil, onClick: onEdit },
                        e.active && e.invited && { label: "Resend invite", icon: Mail, onClick: onInvite },
                        "divider",
                        e.active ? { label: "Deactivate", icon: UserX, danger: true, onClick: onDeactivate } : { label: "Reactivate", icon: UserCheck, onClick: onReactivate },
                    ]}
                />
            </div>
            <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-3 border-t border-stone-100 pt-4">
                <Stat label="Clients" value={e.clients} />
                <Stat label="In progress" value={`${e.inProgress}/${e.capacity}`} tone={load > 1 ? "text-red-600" : load >= 0.8 ? "text-amber-700" : ""} />
                <Stat label="Due 24h" value={e.dueSoon} />
                <Stat label="Late" value={e.late} tone={e.late ? "text-red-600" : ""} />
                <Stat label="Done 30d" value={e.delivered30} />
            </div>
        </Panel>
    );
}

// Admin → Editors: add editors (invite by email), set daily capacity, deactivate with a hand-over
export default function EditorsPage() {
    const { data, error, isLoading, isValidating, mutate } = useEditors();
    const { mutate: mutateKey } = useSWRConfig();
    const [dialog, setDialog] = useState(null);
    const [toast, setToast] = useState(null);
    const editors = data?.editors || [];

    const done = async (message) => {
        await Promise.all([mutate(), mutateKey(KEYS.users), mutateKey("/api/admin/production")]);
        setToast({ type: "success", message });
    };
    const action = async (e, body, message) => {
        try {
            await api(`/api/admin/editors/${e.id}`, { method: "PATCH", body: JSON.stringify(body) });
            await done(message);
        } catch (err) {
            setToast({ type: "error", message: friendlyError(err) });
        }
    };

    return (
        <>
            <PageTitle
                title="Editors"
                description="Editors log in on the normal login page and only see the clients you assign them (name and email)."
                actions={
                    <>
                        <RefreshButton onClick={() => mutate()} spinning={isValidating} />
                        <button type="button" onClick={() => setDialog({ type: "add" })} className={primaryBtn}>
                            <UserPlus size={16} aria-hidden="true" />
                            Add editor
                        </button>
                    </>
                }
            />
            {isLoading && !data ? (
                <div className="grid gap-4 lg:grid-cols-2">
                    {[0, 1].map((i) => (
                        <Skeleton key={i} className="h-44 rounded-2xl" />
                    ))}
                </div>
            ) : error && !data ? (
                <EmptyState icon={AlertTriangle} title="Couldn't load editors" description={friendlyError(error)} action={<RefreshButton onClick={() => mutate()} spinning={isValidating} label="Try again" />} />
            ) : editors.length ? (
                <div className="grid gap-4 lg:grid-cols-2">
                    {editors.map((e) => (
                        <EditorCard
                            key={e.id}
                            e={e}
                            onEdit={() => setDialog({ type: "edit", editor: e })}
                            onInvite={() => action(e, { action: "invite" }, `New invite sent to ${e.email}.`)}
                            onDeactivate={() => setDialog({ type: "deactivate", editor: e })}
                            onReactivate={() => action(e, { action: "reactivate" }, `${e.name} can log in again.`)}
                        />
                    ))}
                </div>
            ) : (
                <EmptyState
                    icon={UserCog}
                    title="No editors yet"
                    description="Add your first editor. They get an email to set a password, then you assign clients to them under Clients."
                    action={
                        <button type="button" onClick={() => setDialog({ type: "add" })} className={primaryBtn}>
                            <UserPlus size={16} aria-hidden="true" />
                            Add editor
                        </button>
                    }
                />
            )}

            {(dialog?.type === "add" || dialog?.type === "edit") && <EditorForm editor={dialog.editor} onClose={() => setDialog(null)} onDone={done} />}
            {dialog?.type === "deactivate" && <DeactivateDialog editor={dialog.editor} editors={editors} onClose={() => setDialog(null)} onDone={done} />}
            <Snackbar toast={toast} onClose={() => setToast(null)} />
        </>
    );
}
