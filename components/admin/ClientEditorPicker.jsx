"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useSWRConfig } from "swr";
import { Block, api, friendlyError, selectClass } from "./ui";
import { useEditors, KEYS, customerKey } from "./hooks";

// Admin → Clients → Overview: which editor works on this client. Their unfinished videos move with the change.
export default function ClientEditorPicker({ clientId, editorId, selectRef }) {
    const { data, isLoading } = useEditors();
    const { mutate } = useSWRConfig();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);
    const editors = data?.editors || [];
    const current = editors.find((e) => e.id === editorId) || null;
    const options = editors.filter((e) => e.active || e.id === editorId);

    const change = async (e) => {
        const next = e.target.value || null;
        setBusy(true);
        setMessage(null);
        try {
            const res = await api(`/api/admin/users/${clientId}/editor`, { method: "PUT", body: JSON.stringify({ editorId: next }) });
            await Promise.all([mutate(KEYS.users), mutate(customerKey(clientId)), mutate("/api/admin/editors"), mutate("/api/admin/production")]);
            const name = editors.find((x) => x.id === next)?.name;
            setMessage({ type: "ok", text: next ? `Assigned to ${name}.${res.videosMoved ? ` ${res.videosMoved} unfinished video${res.videosMoved === 1 ? "" : "s"} moved too.` : ""} Both were emailed.` : "Editor removed." });
        } catch (err) {
            setMessage({ type: "error", text: friendlyError(err, "Couldn't change the editor.") });
        } finally {
            setBusy(false);
        }
    };

    return (
        <Block title="Editor">
            {isLoading && !data ? (
                <div className="h-10 rounded-lg bg-stone-100 animate-pulse" />
            ) : editors.length ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label htmlFor={`editor-${clientId}`} className="sr-only">
                        Editor for this client
                    </label>
                    <select ref={selectRef} id={`editor-${clientId}`} value={editorId || ""} onChange={change} disabled={busy} className={`${selectClass} sm:max-w-xs`}>
                        <option value="">No editor yet</option>
                        {options.map((e) => (
                            <option key={e.id} value={e.id} disabled={!e.active}>
                                {e.name || e.email}
                                {e.active ? ` · ${e.clients} client${e.clients === 1 ? "" : "s"}` : " (deactivated)"}
                            </option>
                        ))}
                    </select>
                    <p className="text-xs text-stone-500">
                        {current ? `${current.name} sees this client's name, email and videos.` : "New requests wait unassigned until you pick an editor."}
                    </p>
                </div>
            ) : (
                <p className="text-sm text-stone-500">
                    No editors yet.{" "}
                    <Link href="/admin/editors" className="font-semibold text-stone-900 hover:underline">
                        Add an editor
                    </Link>{" "}
                    to assign one.
                </p>
            )}
            {message && (
                <p role={message.type === "error" ? "alert" : "status"} className={`mt-2 text-xs ${message.type === "error" ? "text-red-600" : "text-emerald-700"}`}>
                    {message.text}
                </p>
            )}
        </Block>
    );
}
