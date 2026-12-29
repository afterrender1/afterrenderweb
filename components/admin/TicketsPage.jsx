"use client";
// Admin → Tickets: every customer support ticket. Filter by status, open one to read the thread, reply,
// and move it along (In progress → Replied → Completed). Completed tickets are read-only.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSWRConfig } from "swr";
import { AlertCircle, Check, CheckCircle2, ExternalLink, Inbox, LifeBuoy, Loader2, Send } from "lucide-react";
import {
    Panel,
    Chip,
    Avatar,
    RefreshButton,
    SearchField,
    FilterPills,
    NoMatches,
    SelectPrompt,
    Skeleton,
    EmptyState,
    Snackbar,
    Modal,
    ModalHeader,
    ModalBody,
    modalPanel,
    inputClass,
    textareaClass,
    labelClass,
    primaryBtn,
    secondaryBtn,
    ConfirmDialog,
    PageTitle,
    api,
    friendlyError,
    linkBtn,
} from "./ui";
import { TICKETS_KEY, ticketKey, useActivePlans, useTicket, useTickets } from "./hooks";
import { customerHref, formatFull, formatRelative, useIsDesktop, useUrlState } from "./shared";
import PlanBadge from "@/components/PlanBadge";
import { BODY_MAX, CATEGORY_LABEL, TICKET_STATUS_LABEL, TICKET_STEPS, messageErrors, stepIndex } from "@/app/lib/ticketShared";

const FILTERS = [
    { id: "open", label: "Open" },
    { id: "submitted", label: "Submitted" },
    { id: "in_progress", label: "In progress" },
    { id: "replied", label: "Replied" },
    { id: "completed", label: "Completed" },
    { id: "all", label: "All" },
];
const FILTER_IDS = FILTERS.map((f) => f.id);
const matchesFilter = (t, f) => (f === "all" ? true : f === "open" ? t.status !== "completed" : t.status === f);

// Monochrome dots: brightest while it waits on the team, dimmer as it moves along
const TICKET_DOT = { submitted: "bg-stone-900", in_progress: "bg-stone-600", replied: "bg-stone-400", completed: "bg-stone-300" };

export const TicketChip = ({ status }) => <Chip dot={TICKET_DOT[status] || "bg-stone-400"}>{TICKET_STATUS_LABEL[status] || "Submitted"}</Chip>;
export const ticketHref = (id) => `/admin/tickets?${new URLSearchParams({ status: "all", ticket: String(id) })}`;

const UnreadDot = () => (
    <span className="relative inline-flex size-2 shrink-0" title="Unread">
        <span className="absolute inset-0 rounded-full bg-stone-900" />
        <span className="sr-only">Unread</span>
    </span>
);

/* ---------- Stepper ---------- */

function Stepper({ status }) {
    const at = stepIndex(status);
    return (
        <ol aria-label="Ticket progress" className="grid grid-cols-4 gap-2">
            {TICKET_STEPS.map((s, i) => {
                const done = i <= at;
                return (
                    <li key={s.id} aria-current={i === at ? "step" : undefined} className="min-w-0">
                        <div className={`h-1 rounded-full transition-colors duration-300 ${done ? "bg-stone-900" : "bg-stone-200"}`} />
                        <p className={`mt-2 text-[12px] truncate ${i === at ? "font-semibold text-stone-900" : done ? "text-stone-600" : "text-stone-400"}`}>{s.label}</p>
                    </li>
                );
            })}
        </ol>
    );
}

/* ---------- Thread ---------- */

function Thread({ ticket }) {
    return (
        <ol className="space-y-3">
            {ticket.messages.map((m) => {
                const team = m.senderRole === "admin";
                return (
                    <li key={m.id} className={`rounded-xl border p-3.5 ${team ? "border-stone-200 bg-stone-50" : "border-stone-200 bg-white"}`}>
                        <div className="flex items-center justify-between gap-3 text-xs">
                            <span className="font-semibold text-stone-900 truncate">{team ? `${m.senderName || "AfterRender Team"} · Team` : m.senderName || ticket.clientName || ticket.clientEmail}</span>
                            <time dateTime={m.createdAt} title={formatFull(m.createdAt)} className="shrink-0 text-stone-400 tabular-nums">
                                {formatRelative(m.createdAt)}
                            </time>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-stone-700 whitespace-pre-wrap break-words">{m.body}</p>
                        {m.link && (
                            <a href={m.link} target="_blank" rel="noopener noreferrer nofollow" className={`${linkBtn} mt-2 max-w-full`}>
                                <ExternalLink size={13} className="shrink-0" aria-hidden="true" />
                                <span className="truncate">{m.link}</span>
                            </a>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

/* ---------- Detail ---------- */

function TicketDetail({ id, plan, onToast }) {
    const { mutate } = useSWRConfig();
    const { data, error, isLoading, mutate: mutateTicket } = useTicket(id);
    const ticket = data?.ticket;
    const [body, setBody] = useState("");
    const [link, setLink] = useState("");
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState("");
    const [confirm, setConfirm] = useState(false);

    // Opening a ticket clears its unread flag on the server: refresh the list and the sidebar badge
    const loadedId = ticket?.id;
    useEffect(() => {
        if (loadedId) mutate(TICKETS_KEY);
    }, [loadedId, mutate]);

    if (error) return <EmptyState icon={AlertCircle} title="Couldn't load this ticket" description={friendlyError(error)} />;
    if (isLoading || !ticket) {
        return (
            <div className="space-y-4" aria-hidden="true">
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
            </div>
        );
    }

    const closed = ticket.status === "completed";
    const send = async (payload, kind) => {
        if (payload.body !== undefined) {
            const errs = messageErrors(payload);
            setErrors(errs);
            if (Object.keys(errs).length) return;
        }
        setBusy(kind);
        try {
            const res = await api(ticketKey(ticket.id), { method: "PATCH", body: JSON.stringify(payload) });
            mutateTicket({ success: true, ticket: res.ticket }, { revalidate: false });
            mutate(TICKETS_KEY);
            if (payload.body !== undefined) {
                setBody("");
                setLink("");
            }
            setConfirm(false);
            onToast({ type: "success", message: kind === "reply" ? "Reply sent. The customer was emailed." : kind === "complete" ? "Ticket completed. The customer was emailed." : "Marked in progress." });
        } catch (err) {
            if (err.data?.errors) setErrors(err.data.errors);
            onToast({ type: "error", message: friendlyError(err) });
            if (err.status === 409) mutateTicket();
        } finally {
            setBusy("");
        }
    };

    return (
        <div className="min-w-0">
            <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-stone-500 tabular-nums">
                        {ticket.ticketNumber} · {CATEGORY_LABEL[ticket.category]}
                    </p>
                    <h2 className="mt-1 text-lg font-semibold tracking-tight text-stone-900 break-words">{ticket.subject}</h2>
                </div>
                <TicketChip status={ticket.status} />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <Link href={customerHref(ticket.clientId)} className="inline-flex items-center gap-1.5 font-medium text-stone-900 hover:underline underline-offset-4 decoration-stone-300 min-w-0">
                    <span className="truncate">{ticket.clientName || ticket.clientEmail}</span>
                    {plan && <PlanBadge planName={plan.planName} size={15} />}
                </Link>
                <span className="text-stone-400 truncate">{ticket.clientEmail}</span>
            </div>
            <p className="mt-1 text-xs text-stone-400">
                Opened {formatFull(ticket.createdAt)} · updated {formatRelative(ticket.updatedAt)}
            </p>

            <div className="mt-5">
                <Stepper status={ticket.status} />
            </div>

            <div className="mt-6">
                <Thread ticket={ticket} />
            </div>

            {closed ? (
                <p className="mt-5 flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-3 text-sm text-stone-600">
                    <CheckCircle2 size={16} className="shrink-0 text-stone-500" aria-hidden="true" />
                    Completed by {ticket.completedBy === "customer" ? "the customer" : "the team"}
                    {ticket.completedAt ? ` on ${formatFull(ticket.completedAt)}` : ""}. Completed tickets are read-only.
                </p>
            ) : (
                <form
                    className="mt-5 rounded-xl border border-stone-200 p-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        send({ body, link }, "reply");
                    }}
                >
                    <label htmlFor="t-reply" className={labelClass}>
                        Reply to the customer
                    </label>
                    <textarea
                        id="t-reply"
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                        maxLength={BODY_MAX}
                        rows={4}
                        className={textareaClass}
                        placeholder="Write your reply…"
                        aria-invalid={Boolean(errors.body) || undefined}
                        aria-describedby={errors.body ? "t-reply-error" : undefined}
                    />
                    <div className="mt-1 flex justify-between gap-3 text-xs">
                        <span id="t-reply-error" className="text-red-600">{errors.body}</span>
                        <span className="text-stone-400 tabular-nums">
                            {body.length}/{BODY_MAX}
                        </span>
                    </div>
                    <label htmlFor="t-link" className={`${labelClass} mt-3`}>
                        Link <span className="font-normal text-stone-400">(optional)</span>
                    </label>
                    <input
                        id="t-link"
                        type="url"
                        inputMode="url"
                        value={link}
                        onChange={(e) => setLink(e.target.value)}
                        className={inputClass}
                        placeholder="https://"
                        aria-invalid={Boolean(errors.link) || undefined}
                        aria-describedby={errors.link ? "t-link-error" : undefined}
                    />
                    {errors.link && (
                        <p id="t-link-error" className="mt-1 text-xs text-red-600">
                            {errors.link}
                        </p>
                    )}
                    <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <button type="button" disabled={Boolean(busy) || ticket.status === "in_progress"} onClick={() => send({ status: "in_progress" }, "progress")} className={secondaryBtn}>
                                {busy === "progress" ? <Loader2 size={15} className="animate-spin" /> : null}
                                Mark in progress
                            </button>
                            <button type="button" disabled={Boolean(busy)} onClick={() => setConfirm(true)} className={secondaryBtn}>
                                <Check size={15} aria-hidden="true" />
                                Mark completed
                            </button>
                        </div>
                        <button type="submit" disabled={Boolean(busy) || !body.trim()} className={primaryBtn}>
                            {busy === "reply" ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} aria-hidden="true" />}
                            Send reply
                        </button>
                    </div>
                </form>
            )}

            {confirm && (
                <ConfirmDialog
                    title="Mark this ticket completed?"
                    icon={CheckCircle2}
                    confirmLabel="Mark completed"
                    busyLabel="Saving…"
                    busy={busy === "complete"}
                    onConfirm={() => send(body.trim() ? { status: "completed", body, link } : { status: "completed" }, "complete")}
                    onClose={() => setConfirm(false)}
                >
                    The customer is emailed and can open a new ticket. {body.trim() ? "Your reply above is sent with it. " : ""}Completed tickets can&apos;t be reopened.
                </ConfirmDialog>
            )}
        </div>
    );
}

/* ---------- List ---------- */

function ListItem({ t, plan, active, onSelect }) {
    return (
        <li>
            <button
                type="button"
                onClick={() => onSelect(t.id)}
                aria-current={active ? "true" : undefined}
                className={`w-full text-left rounded-xl px-3 py-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 ${
                    active ? "bg-stone-100" : "hover:bg-stone-50"
                }`}
            >
                <div className="flex items-start gap-3">
                    <Avatar text={t.clientName || t.clientEmail} className="size-9 text-xs" />
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                            <p className={`min-w-0 truncate text-sm ${t.unreadByAdmin ? "font-semibold text-stone-900" : "font-medium text-stone-800"}`}>{t.clientName || t.clientEmail}</p>
                            {plan && <PlanBadge planName={plan.planName} size={14} />}
                            {t.unreadByAdmin && <UnreadDot />}
                            <span className="ml-auto shrink-0 text-xs text-stone-400 tabular-nums">{formatRelative(t.updatedAt)}</span>
                        </div>
                        <p className="mt-0.5 truncate text-sm text-stone-700">{t.subject}</p>
                        <div className="mt-1.5 flex items-center gap-2 text-xs text-stone-500">
                            <span className="tabular-nums">{t.ticketNumber}</span>
                            <span aria-hidden="true">·</span>
                            <span>{CATEGORY_LABEL[t.category]}</span>
                            <TicketChip status={t.status} />
                        </div>
                    </div>
                </div>
            </button>
        </li>
    );
}

export default function TicketsPage() {
    const { data, error, isLoading, mutate } = useTickets();
    const planOf = useActivePlans();
    const isDesktop = useIsDesktop();
    const [params, setUrl] = useUrlState();
    const [query, setQuery] = useState("");
    const [toast, setToast] = useState(null);
    const [refreshing, setRefreshing] = useState(false);
    const closeToast = useCallback(() => setToast(null), []);

    const filter = FILTER_IDS.includes(params.get("status")) ? params.get("status") : "open";
    const selectedId = params.get("ticket") || null;
    const setFilter = (f) => setUrl({ status: f === "open" ? null : f });
    const select = (id) => setUrl({ ticket: id });

    const tickets = useMemo(() => data?.tickets || [], [data]);
    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return tickets.filter(
            (t) => matchesFilter(t, filter) && (!q || [t.ticketNumber, t.clientName, t.clientEmail, t.subject].some((v) => String(v || "").toLowerCase().includes(q)))
        );
    }, [tickets, filter, query]);
    const selected = tickets.find((t) => t.id === selectedId);
    const plan = selected ? planOf(selected.clientId, selected.clientEmail) : null;

    const refresh = async () => {
        setRefreshing(true);
        await mutate().finally(() => setRefreshing(false));
    };

    const detail = selectedId ? <TicketDetail key={selectedId} id={selectedId} plan={plan} onToast={setToast} /> : null;

    return (
        <>
            <PageTitle
                title="Tickets"
                description={data ? `${data.counts?.open ?? 0} open · ${data.unreadCount ?? 0} unread` : "Customer support tickets from the dashboard."}
                actions={<RefreshButton onClick={refresh} spinning={refreshing} />}
            />
            {error && !data ? (
                <EmptyState icon={AlertCircle} title="Couldn't load tickets" description={friendlyError(error)} action={<RefreshButton onClick={refresh} spinning={refreshing} label="Try again" />} />
            ) : !isLoading && tickets.length === 0 ? (
                <EmptyState icon={Inbox} title="No tickets yet" description="When a customer opens a ticket from their dashboard, it shows up here and in your email." />
            ) : (
                <div className="grid gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] items-start">
                    <Panel className="overflow-hidden min-w-0">
                        <div className="p-4 pb-3 border-b border-stone-100">
                            <SearchField value={query} onChange={setQuery} placeholder="Search ticket, name, email, subject" label="Search tickets" />
                            <FilterPills filters={FILTERS} active={filter} counts={data?.counts || {}} onChange={setFilter} label="Filter tickets" />
                        </div>
                        {isLoading ? (
                            <div className="p-3 space-y-2" aria-hidden="true">
                                {Array.from({ length: 5 }, (_, i) => (
                                    <Skeleton key={i} className="h-[84px] rounded-xl" />
                                ))}
                            </div>
                        ) : visible.length === 0 ? (
                            <NoMatches
                                hint={query ? "Try a different search." : "No tickets with this status."}
                                onClear={
                                    query || filter !== "open"
                                        ? () => {
                                              setQuery("");
                                              setFilter("open");
                                          }
                                        : null
                                }
                            />
                        ) : (
                            <ul className="p-2 space-y-0.5">
                                {visible.map((t) => (
                                    <ListItem key={t.id} t={t} plan={planOf(t.clientId, t.clientEmail)} active={t.id === selectedId} onSelect={select} />
                                ))}
                            </ul>
                        )}
                    </Panel>
                    {isDesktop && (
                        <Panel className="p-6 min-w-0 lg:sticky lg:top-6">
                            {detail || <SelectPrompt icon={LifeBuoy} title="Select a ticket" description="Read the conversation, reply, and move it to completed." />}
                        </Panel>
                    )}
                </div>
            )}
            {!isDesktop && selectedId && (
                <Modal onClose={() => select(null)} className="sm:max-w-2xl">
                    <div className={modalPanel}>
                        <ModalHeader title="Ticket" onClose={() => select(null)} />
                        <ModalBody>{detail}</ModalBody>
                    </div>
                </Modal>
            )}
            <Snackbar toast={toast} onClose={closeToast} />
        </>
    );
}
