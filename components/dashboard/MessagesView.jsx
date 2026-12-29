"use client";
// Dashboard → Messages: one support ticket at a time. No open ticket: the "Open a ticket" form. An open ticket: its
// progress, the conversation with the team, a reply box and "Mark as solved". Completed tickets stay below, read-only.
import React, { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import { AlertCircle, ArrowUpRight, ChevronDown, Info, Link2, Loader2, MessageSquare, Send, X } from "lucide-react";
import { Field, TextInput, Notice } from "@/components/auth/fields";
import { AnimatePresence, Collapse, EASE_OUT, motion } from "@/components/ui/motion";
import { EmptyState, Panel } from "./ui";
import Segmented from "./Segmented";
import { DOT, StatusPill, Tag } from "./status";
import { useToast } from "./Toaster";
import { KEYS, useTickets } from "./swr";
import { btnSm, ghostCls, inputCls, primaryCls, secondaryCls } from "./videoUi";
import { MessagesBodySkeleton } from "./skeletons";
import {
    BODY_MAX,
    CATEGORY_LABEL,
    SUBJECT_MAX,
    TEAM_NAME,
    TICKET_CATEGORY_OPTIONS,
    TICKET_STATUS_LABEL,
    TICKET_STEPS,
    messageErrors,
    stepIndex,
    ticketErrors,
} from "@/app/lib/ticketShared";

const TICKET_DOT = { submitted: DOT.gray, in_progress: DOT.ink, replied: DOT.slate, completed: DOT.green };

const dateTime = (v) => new Date(v).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const day = (v) => new Date(v).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

const post = async (url, body) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
        const err = new Error(res.status === 401 ? "Please log in again." : data?.error || "Something went wrong. Please try again.");
        err.status = res.status;
        err.errors = data?.errors || {};
        throw err;
    }
    return data;
};

const TicketStatus = ({ status }) => <StatusPill dot={TICKET_DOT[status]}>{TICKET_STATUS_LABEL[status]}</StatusPill>;

const textareaCls = `${inputCls} resize-y leading-relaxed`;
const fieldError = (id, error) =>
    error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {};

/* ---------- Progress ---------- */

function Stepper({ status }) {
    const at = stepIndex(status);
    return (
        <ol aria-label="Ticket progress" className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {TICKET_STEPS.map((s, i) => {
                const done = i <= at;
                const current = i === at;
                return (
                    <li key={s.id} aria-current={current ? "step" : undefined} className="min-w-0">
                        <div className="h-1 overflow-hidden rounded-full bg-gray-200">
                            <motion.div
                                className="h-full rounded-full bg-gray-800"
                                initial={false}
                                animate={{ width: done ? "100%" : "0%" }}
                                transition={{ duration: 0.4, ease: EASE_OUT, delay: done ? i * 0.06 : 0 }}
                            />
                        </div>
                        <p className={`mt-2 truncate text-[11.5px] sm:text-[12.5px] ${current ? "font-medium text-gray-950" : done ? "text-gray-600" : "text-gray-400"}`}>
                            {s.label}
                        </p>
                    </li>
                );
            })}
        </ol>
    );
}

/* ---------- Conversation ---------- */

function MessageLink({ href }) {
    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 h-8 text-[12.5px] font-medium text-gray-700 hover:text-gray-950 hover:border-gray-300 transition-colors"
        >
            <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{href.replace(/^https?:\/\//, "")}</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-gray-400" aria-hidden="true" />
        </a>
    );
}

function Thread({ messages }) {
    return (
        <ol className="space-y-4" aria-label="Conversation">
            <AnimatePresence initial={false}>
                {messages.map((m) => {
                    const team = m.senderRole === "admin";
                    return (
                        <motion.li
                            key={m.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.22, ease: EASE_OUT }}
                            className={`flex ${team ? "justify-start" : "justify-end"}`}
                        >
                            <div className={`min-w-0 max-w-[88%] sm:max-w-[78%] ${team ? "" : "text-right"}`}>
                                <p className="mb-1.5 flex items-center gap-1.5 text-[12px] text-gray-500 whitespace-nowrap">
                                    {team && <span aria-hidden="true" className="grid place-items-center size-4 rounded-full bg-gray-800 text-[8px] font-bold text-gray-50">AR</span>}
                                    <span className={team ? "font-medium text-gray-800" : ""}>{team ? TEAM_NAME : "You"}</span>
                                    <span aria-hidden="true">·</span>
                                    <time dateTime={m.createdAt}>{dateTime(m.createdAt)}</time>
                                </p>
                                <div className={`inline-block max-w-full rounded-2xl px-4 py-3 text-left ${team ? "rounded-tl-md border border-gray-200 bg-white" : "rounded-tr-md bg-gray-100"}`}>
                                    <p className="text-[14px] leading-relaxed text-gray-800 whitespace-pre-wrap break-words">{m.body}</p>
                                    {m.link && <MessageLink href={m.link} />}
                                </div>
                            </div>
                        </motion.li>
                    );
                })}
            </AnimatePresence>
        </ol>
    );
}

/* ---------- Open a ticket ---------- */

const EMPTY = { category: "video", subject: "", body: "", link: "" };

function NewTicketForm({ onCreated, onConflict }) {
    const toast = useToast();
    const [form, setForm] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const set = (k) => (e) => {
        setForm((f) => ({ ...f, [k]: e.target.value }));
        if (errors[k]) setErrors((x) => ({ ...x, [k]: "" }));
    };

    const submit = async (e) => {
        e.preventDefault();
        const errs = ticketErrors(form);
        setErrors(errs);
        setError("");
        if (Object.keys(errs).length) return;
        setLoading(true);
        try {
            const { ticket } = await post(KEYS.tickets, form);
            toast.success(`Ticket ${ticket.ticketNumber} sent. We'll reply here and by email.`);
            onCreated(ticket);
        } catch (err) {
            setErrors(err.errors || {});
            if (err.status === 409) {
                toast.error(err.message);
                onConflict();
            } else setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Panel title="Open a ticket" description="One open ticket at a time so our team can resolve it fast.">
            <form onSubmit={submit} noValidate className="space-y-5 p-5 sm:p-6">
                <div>
                    <p id="t-category-label" className="mb-1.5 text-[13px] font-medium text-gray-700">
                        Category
                    </p>
                    <Segmented
                        role="group"
                        label="Category"
                        options={TICKET_CATEGORY_OPTIONS}
                        value={form.category}
                        onChange={(category) => setForm((f) => ({ ...f, category }))}
                        className="w-full sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none"
                    />
                    {errors.category && <p className="mt-1.5 text-[12.5px] text-red-600">{errors.category}</p>}
                </div>

                <Field id="t-subject" label="Subject" error={errors.subject}>
                    <TextInput id="t-subject" value={form.subject} onChange={set("subject")} maxLength={SUBJECT_MAX} error={errors.subject} placeholder="e.g. Captions on my last reel" autoComplete="off" disabled={loading} />
                </Field>

                <Field id="t-body" label="Message" error={errors.body} hint={`${form.body.length}/${BODY_MAX}`}>
                    <textarea
                        id="t-body"
                        value={form.body}
                        onChange={set("body")}
                        maxLength={BODY_MAX}
                        rows={6}
                        disabled={loading}
                        placeholder="Tell us what's going on. The more detail, the faster we can help."
                        className={textareaCls}
                        {...fieldError("t-body", errors.body)}
                    />
                </Field>

                <Field id="t-link" label="Link (optional)" error={errors.link} hint="A video, file or page that shows the issue.">
                    <TextInput id="t-link" type="url" inputMode="url" value={form.link} onChange={set("link")} placeholder="https://" error={errors.link} disabled={loading} />
                </Field>

                {error && <Notice>{error}</Notice>}

                <div className="flex flex-col gap-3 border-t border-gray-200/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-[12.5px] text-gray-500">We usually reply within one business day.</p>
                    <button type="submit" disabled={loading} className={`${primaryCls} w-full sm:w-auto`}>
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
                        {loading ? "Sending…" : "Submit ticket"}
                    </button>
                </div>
            </form>
        </Panel>
    );
}

/* ---------- The open ticket ---------- */

function TicketHeader({ ticket, unread }) {
    return (
        <div className="px-5 sm:px-6 pt-5 sm:pt-6">
            <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-gray-500">
                <span className="font-medium tabular-nums text-gray-700">{ticket.ticketNumber}</span>
                <Tag>{CATEGORY_LABEL[ticket.category]}</Tag>
                {unread && <Tag className="!border-gray-300 !text-gray-900">New reply</Tag>}
                <span className="ml-auto">
                    <TicketStatus status={ticket.status} />
                </span>
            </div>
            <h2 className="mt-3 text-[18px] sm:text-[20px] font-semibold tracking-[-0.01em] text-gray-950 break-words">{ticket.subject}</h2>
            <p className="mt-1 text-[12.5px] text-gray-500">
                Opened {dateTime(ticket.createdAt)} · Updated {dateTime(ticket.updatedAt)}
            </p>
        </div>
    );
}

function ActiveTicket({ ticket, onUpdated, onClosed }) {
    const toast = useToast();
    const [body, setBody] = useState("");
    const [link, setLink] = useState("");
    const [showLink, setShowLink] = useState(false);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState("");
    const [confirmClose, setConfirmClose] = useState(false);
    const base = `${KEYS.tickets}/${encodeURIComponent(ticket.id)}`;

    const send = async (e) => {
        e.preventDefault();
        const errs = messageErrors({ body, link });
        setErrors(errs);
        if (Object.keys(errs).length) return;
        setBusy("reply");
        try {
            const { ticket: next } = await post(`${base}/reply`, { body, link });
            setBody("");
            setLink("");
            setShowLink(false);
            onUpdated(next);
        } catch (err) {
            setErrors(err.errors || {});
            toast.error(err.message);
            if (err.status === 409 || err.status === 404) onUpdated(null);
        } finally {
            setBusy("");
        }
    };

    const close = async () => {
        setBusy("close");
        try {
            const { ticket: done } = await post(`${base}/close`);
            toast.success("Ticket marked as solved. You can open a new one any time.");
            onClosed(done);
        } catch (err) {
            toast.error(err.message);
            onUpdated(null);
        } finally {
            setBusy("");
        }
    };

    return (
        <section aria-label="Your open ticket" className="rounded-2xl border border-gray-200 bg-white">
            <TicketHeader ticket={ticket} unread={ticket.unread} />

            <div className="px-5 sm:px-6 pt-5 pb-6 border-b border-gray-200/70">
                <Stepper status={ticket.status} />
            </div>

            <div className="px-5 sm:px-6 py-6">
                <Thread messages={ticket.messages} />
            </div>

            <form onSubmit={send} noValidate className="border-t border-gray-200/70 px-5 sm:px-6 py-5">
                <label htmlFor="t-reply" className="sr-only">
                    Reply
                </label>
                <textarea
                    id="t-reply"
                    value={body}
                    onChange={(e) => {
                        setBody(e.target.value);
                        if (errors.body) setErrors((x) => ({ ...x, body: "" }));
                    }}
                    maxLength={BODY_MAX}
                    rows={3}
                    disabled={Boolean(busy)}
                    placeholder="Write a reply…"
                    className={textareaCls}
                    {...fieldError("t-reply", errors.body)}
                />
                <div className="mt-1.5 flex justify-between gap-3 text-[12.5px]">
                    <span id="t-reply-error" className="text-red-600">
                        {errors.body}
                    </span>
                    <span className="tabular-nums text-gray-400">
                        {body.length}/{BODY_MAX}
                    </span>
                </div>

                <Collapse open={showLink}>
                    <div className="pt-2">
                        <label htmlFor="t-reply-link" className="mb-1.5 block text-[13px] font-medium text-gray-700">
                            Link (optional)
                        </label>
                        <TextInput id="t-reply-link" type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" error={errors.link} disabled={Boolean(busy)} />
                        {errors.link && (
                            <p id="t-reply-link-error" className="mt-1.5 text-[12.5px] text-red-600">
                                {errors.link}
                            </p>
                        )}
                    </div>
                </Collapse>

                <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex gap-2 max-sm:[&>*]:flex-1">
                        <button type="button" onClick={() => setConfirmClose((v) => !v)} disabled={Boolean(busy)} aria-expanded={confirmClose} className={`${ghostCls} ${btnSm}`}>
                            Mark as solved
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setShowLink((v) => !v);
                                if (showLink) setLink("");
                            }}
                            disabled={Boolean(busy)}
                            aria-expanded={showLink}
                            className={`${ghostCls} ${btnSm}`}
                        >
                            {showLink ? <X className="w-3.5 h-3.5" aria-hidden="true" /> : <Link2 className="w-3.5 h-3.5" aria-hidden="true" />}
                            {showLink ? "Remove link" : "Add link"}
                        </button>
                    </div>
                    <button type="submit" disabled={Boolean(busy) || !body.trim()} className={`${primaryCls} w-full sm:w-auto`}>
                        {busy === "reply" ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
                        {busy === "reply" ? "Sending…" : "Send reply"}
                    </button>
                </div>

                <Collapse open={confirmClose}>
                    <div className="mt-4 rounded-xl bg-gray-50 px-4 py-3.5 sm:flex sm:items-center sm:justify-between sm:gap-4">
                        <p className="text-[13.5px] text-gray-700">Mark this ticket as solved? It moves to your past tickets and can&apos;t be reopened.</p>
                        <div className="mt-3 flex shrink-0 gap-2 sm:mt-0 max-sm:[&>*]:flex-1">
                            <button type="button" onClick={() => setConfirmClose(false)} disabled={Boolean(busy)} className={`${ghostCls} ${btnSm}`}>
                                Keep open
                            </button>
                            <button type="button" onClick={close} disabled={Boolean(busy)} className={`${secondaryCls} ${btnSm}`}>
                                {busy === "close" && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                                Mark as solved
                            </button>
                        </div>
                    </div>
                </Collapse>
            </form>

            <p className="flex items-start gap-2 border-t border-gray-200/70 px-5 sm:px-6 py-3.5 text-[12.5px] text-gray-500">
                <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                You can open a new ticket once this one is completed.
            </p>
        </section>
    );
}

/* ---------- Past tickets ---------- */

function History({ tickets }) {
    const [openId, setOpenId] = useState(null);
    if (!tickets.length) return null;
    return (
        <section aria-labelledby="past-tickets" className="mt-10">
            <h2 id="past-tickets" className="mb-3 flex items-center gap-2 text-[13px] font-medium text-gray-500">
                Past tickets <span className="tabular-nums text-gray-400">{tickets.length}</span>
            </h2>
            <ul className="divide-y divide-gray-200/70 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                {tickets.map((t) => {
                    const open = openId === t.id;
                    return (
                        <li key={t.id}>
                            <button
                                type="button"
                                onClick={() => setOpenId(open ? null : t.id)}
                                aria-expanded={open}
                                aria-controls={`ticket-${t.id}`}
                                className="flex w-full items-center gap-3 px-4 sm:px-5 py-4 text-left transition-colors hover:bg-gray-50/80 cursor-pointer focus-visible:outline-none focus-visible:bg-gray-50"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-[14px] font-medium text-gray-950">{t.subject}</p>
                                    <p className="mt-0.5 truncate text-[12.5px] text-gray-500">
                                        <span className="tabular-nums">{t.ticketNumber}</span> · {CATEGORY_LABEL[t.category]} · {t.completedBy === "customer" ? "Solved" : "Completed"} {day(t.completedAt || t.updatedAt)}
                                    </p>
                                </div>
                                <TicketStatus status={t.status} />
                                <ChevronDown className={`w-4 h-4 shrink-0 text-gray-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                            </button>
                            <Collapse open={open}>
                                <div id={`ticket-${t.id}`} className="border-t border-gray-200/70 bg-gray-50/60 px-4 sm:px-5 py-5">
                                    <Thread messages={t.messages} />
                                </div>
                            </Collapse>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export default function MessagesView() {
    const { mutate: mutateKey } = useSWRConfig();
    const { data, error, isLoading, mutate } = useTickets();

    // Opening this page marks team replies as read: clear the sidebar dot without another request
    const loaded = Boolean(data);
    useEffect(() => {
        if (loaded) mutateKey(KEYS.ticketUnread, { success: true, unreadCount: 0 }, { revalidate: false });
    }, [loaded, mutateKey]);

    if (!data && (isLoading || !error)) return <MessagesBodySkeleton />;
    if (!data) {
        return (
            <EmptyState icon={AlertCircle} title="Couldn't load your messages" text="Check your connection and try again.">
                <button type="button" onClick={() => mutate()} className={secondaryCls}>
                    Try again
                </button>
            </EmptyState>
        );
    }

    const { activeTicket, history = [] } = data;
    const setActive = (ticket) => (ticket ? mutate((d) => ({ ...d, activeTicket: ticket }), { revalidate: false }) : mutate());

    return (
        <>
            <AnimatePresence mode="wait" initial={false}>
                <motion.div key={activeTicket ? activeTicket.id : "new"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2, ease: EASE_OUT }}>
                    {activeTicket ? (
                        <ActiveTicket
                            ticket={activeTicket}
                            onUpdated={setActive}
                            onClosed={(done) => mutate((d) => ({ ...d, activeTicket: null, history: [done, ...(d?.history || []).filter((t) => t.id !== done.id)] }), { revalidate: false })}
                        />
                    ) : (
                        <NewTicketForm onCreated={setActive} onConflict={() => mutate()} />
                    )}
                </motion.div>
            </AnimatePresence>
            {!activeTicket && !history.length && (
                <p className="mt-4 flex items-center gap-2 text-[12.5px] text-gray-500">
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    Your conversations with our team will show up here.
                </p>
            )}
            <History tickets={history} />
        </>
    );
}
