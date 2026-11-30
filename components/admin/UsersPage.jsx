"use client";
import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, Search, X } from "lucide-react";
import { Card, PageHeader, Skeleton, EmptyState, Snackbar, Modal, ModalHeader, ModalBody, modalPanel, inputClass, secondaryBtn, friendlyError } from "./ui";
import { useUsers } from "./hooks";
import { formatDate, formatFull, formatRelative, useIsDesktop } from "./shared";
import { Dot, RequestStatus, Section, Rows, CopyValue, Muted, Stat, FilterTabs, ListSkeleton } from "./detail";
import { formatUsd, requestBillingText } from "@/app/lib/checkout";
import { YES_NO_QUESTIONS } from "@/app/lib/onboarding";

const displayName = (u) => u.name || u.email;

const Onboarded = ({ user }) =>
    user.onboarding ? <Dot className="bg-emerald-500">Onboarded</Dot> : <Dot className="bg-amber-500">Onboarding pending</Dot>;

const ExternalLinkValue = ({ href }) =>
    href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="hover:underline break-all">
            {href}
        </a>
    ) : (
        <Muted>Not provided</Muted>
    );

const ListItem = ({ u, active, onSelect }) => (
    <li>
        <button
            type="button"
            onClick={() => onSelect(u.id)}
            aria-current={active ? "true" : undefined}
            className={`w-full text-left pl-3 pr-4 py-3 border-l-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:bg-stone-100 ${
                active ? "bg-stone-100 border-stone-900" : "border-transparent hover:bg-stone-50"
            }`}
        >
            <span className="flex items-center gap-2">
                <span className="flex-1 min-w-0 truncate text-sm font-medium text-stone-900">{displayName(u)}</span>
                <time dateTime={u.createdAt} title={`Joined ${formatFull(u.createdAt)}`} className="shrink-0 text-xs text-stone-400 tabular-nums">
                    {formatRelative(u.createdAt)}
                </time>
            </span>
            {u.name && <span className="block truncate text-xs text-stone-500 mt-0.5">{u.email}</span>}
            <span className="mt-1.5 flex items-center justify-between gap-3">
                <span className="truncate text-xs text-stone-600">{u.activePlan ? u.activePlan.itemName : <Muted>No active plan</Muted>}</span>
                <Onboarded user={u} />
            </span>
        </button>
    </li>
);

function UserDetail({ u, onCopy }) {
    const tel = u.phone.replace(/[^\d+]/g, "");
    const plan = u.activePlan;
    const ob = u.onboarding;

    return (
        <div>
            <div className="min-w-0">
                <h2 className="text-lg font-semibold text-stone-900 truncate">{displayName(u)}</h2>
                <p className="text-xs text-stone-500 mt-0.5">
                    Joined {formatFull(u.createdAt)}
                    {" · "}
                    {u.lastSeen ? `last active ${formatRelative(u.lastSeen)}` : "hasn't logged in yet"}
                    {u.activeSessions > 0 && ` · signed in on ${u.activeSessions} device${u.activeSessions === 1 ? "" : "s"}`}
                </p>
            </div>

            {/* Active plan */}
            <div className="mt-4 rounded-md border border-stone-200 bg-stone-50 px-3.5 py-3">
                {plan ? (
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <div className="min-w-0">
                            <p className="text-sm font-semibold text-stone-900">{plan.itemName}</p>
                            <p className="text-xs text-stone-600 mt-0.5">
                                {requestBillingText(plan)}
                                {plan.paidAt && ` · active since ${formatDate(plan.paidAt)}`}
                            </p>
                        </div>
                        <p className="text-sm font-semibold text-stone-900 tabular-nums">
                            {plan.itemType === "subscription" ? `${formatUsd(plan.unitPrice)}/mo` : formatUsd(plan.total)}
                        </p>
                    </div>
                ) : (
                    <p className="text-sm text-stone-600">No active plan. Mark a payment request as paid to activate one.</p>
                )}
            </div>

            <Section title="Onboarding form">
                {ob ? (
                    <Rows
                        rows={[
                            ...YES_NO_QUESTIONS.map((q) => [q.label.replace(/^Do you want /, "").replace(/\?$/, "").replace(/^./, (c) => c.toUpperCase()), ob[q.id] ? "Yes" : "No"]),
                            ["Google Drive", <ExternalLinkValue key="d" href={ob.driveLink} />],
                            ["Inspiration video", <ExternalLinkValue key="i" href={ob.inspirationLink} />],
                            ["Color theme", ob.colorTheme || <Muted key="c">Not provided</Muted>],
                            [
                                "Instagram",
                                ob.instagram ? (
                                    <a key="g" href={`https://www.instagram.com/${ob.instagram}/`} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                        @{ob.instagram}
                                    </a>
                                ) : (
                                    <Muted key="g">Not provided</Muted>
                                ),
                            ],
                            ["Submitted", formatFull(ob.createdAt)],
                        ]}
                    />
                ) : (
                    <p className="text-sm text-stone-500">Not submitted yet. The customer&apos;s “Your edits” page stays locked until they fill it in.</p>
                )}
            </Section>

            <Section title="Contact">
                <Rows
                    rows={[
                        ["Email", <CopyValue key="e" value={u.email} label="Email" href={`mailto:${u.email}`} onCopy={onCopy} />],
                        ["Phone", u.phone ? <CopyValue key="p" value={u.phone} label="Phone" href={`tel:${tel}`} onCopy={onCopy} /> : <Muted key="p">Not provided</Muted>],
                        [
                            "Instagram",
                            u.instagram ? (
                                <a key="i" href={`https://www.instagram.com/${u.instagram}/`} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                    @{u.instagram}
                                </a>
                            ) : (
                                <Muted key="i">Not provided</Muted>
                            ),
                        ],
                    ]}
                />
            </Section>

            <Section title={`Orders (${u.plans.length})`}>
                {u.plans.length ? (
                    <ul className="divide-y divide-stone-100 rounded-md border border-stone-200">
                        {u.plans.map((p) => (
                            <li key={p._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2.5 text-sm">
                                <div className="min-w-0">
                                    <p className="text-stone-900 truncate">{p.itemName}</p>
                                    <p className="text-xs text-stone-500">
                                        {requestBillingText(p)} · {formatDate(p.createdAt)}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                    <span className="font-medium text-stone-900 tabular-nums">{formatUsd(p.total)}</span>
                                    <RequestStatus status={p.status} />
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-stone-500">No orders linked to this account.</p>
                )}
                <Link href="/admin/payment-requests" className="mt-2 inline-block text-xs text-stone-500 hover:text-stone-900 hover:underline">
                    Open payment requests
                </Link>
            </Section>
        </div>
    );
}

const FILTERS = [
    { id: "all", label: "All" },
    { id: "pending", label: "Onboarding pending" },
    { id: "onboarded", label: "Onboarded" },
    { id: "active", label: "Active plan" },
];

export default function UsersPage() {
    const { data, error, isLoading, isValidating, mutate } = useUsers();
    const users = useMemo(() => data?.users ?? [], [data]);
    const isDesktop = useIsDesktop();

    const [filter, setFilter] = useState("all");
    const [query, setQuery] = useState("");
    const [selectedId, setSelectedId] = useState(null);
    const [toast, setToast] = useState(null);
    const closeToast = useCallback(() => setToast(null), []);

    const counts = useMemo(
        () => ({
            all: users.length,
            pending: users.filter((u) => !u.onboarding).length,
            onboarded: users.filter((u) => u.onboarding).length,
            active: users.filter((u) => u.activePlan).length,
        }),
        [users]
    );

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return users.filter((u) => {
            if (filter === "pending" && u.onboarding) return false;
            if (filter === "onboarded" && !u.onboarding) return false;
            if (filter === "active" && !u.activePlan) return false;
            if (!q) return true;
            return [u.name, u.email, u.phone, u.instagram, u.activePlan?.itemName].some((v) => String(v || "").toLowerCase().includes(q));
        });
    }, [users, filter, query]);

    const selected = users.find((u) => u.id === selectedId) || null;

    const onCopy = async (text, label) => {
        try {
            await navigator.clipboard.writeText(text);
            setToast({ message: `${label} copied` });
        } catch {
            setToast({ type: "error", message: "Couldn't copy to clipboard" });
        }
    };

    const detail = selected && <UserDetail u={selected} onCopy={onCopy} />;

    return (
        <div>
            <PageHeader
                title="Users"
                description="Customers with a dashboard login: their plan, onboarding answers and contact details."
                actions={
                    <button type="button" onClick={() => mutate()} disabled={isValidating} className={secondaryBtn}>
                        <RefreshCw size={15} className={isValidating ? "animate-spin" : ""} />
                        Refresh
                    </button>
                }
            />

            {isLoading ? (
                <Skeleton className="h-[74px] mb-5 rounded-lg" />
            ) : (
                <Card className="mb-5 grid grid-cols-2 sm:grid-cols-4 overflow-hidden">
                    <Stat label="Total users" value={counts.all} />
                    <Stat label="Onboarded" value={counts.onboarded} className="border-l" />
                    <Stat label="Waiting for onboarding" value={counts.pending} className="border-t sm:border-t-0 sm:border-l" />
                    <Stat label="Active plans" value={counts.active} className="border-t border-l sm:border-t-0" />
                </Card>
            )}

            {error && !data ? (
                <EmptyState
                    icon={AlertCircle}
                    title="Couldn't load users"
                    description={friendlyError(error)}
                    action={
                        <button type="button" onClick={() => mutate()} className={secondaryBtn}>
                            <RefreshCw size={15} />
                            Try again
                        </button>
                    }
                />
            ) : !isLoading && users.length === 0 ? (
                <EmptyState title="No users yet" description="Customers appear here after you send them their dashboard login from Payment requests." />
            ) : (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
                    <Card className="overflow-hidden min-w-0">
                        <div className="p-3 pb-0">
                            <div className="relative">
                                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                                <input
                                    type="search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search name, email, plan"
                                    aria-label="Search users"
                                    className={`${inputClass} pl-9 pr-9`}
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => setQuery("")}
                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-stone-400 hover:text-stone-700 cursor-pointer"
                                        aria-label="Clear search"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>
                        </div>
                        <FilterTabs filters={FILTERS} active={filter} counts={counts} onChange={setFilter} label="Filter users" />

                        {isLoading ? (
                            <ListSkeleton />
                        ) : visible.length === 0 ? (
                            <p className="px-4 py-10 text-center text-sm text-stone-500">Nothing matches this filter.</p>
                        ) : (
                            <ul className="divide-y divide-stone-100">
                                {visible.map((u) => (
                                    <ListItem key={u.id} u={u} active={u.id === selectedId} onSelect={setSelectedId} />
                                ))}
                            </ul>
                        )}
                    </Card>

                    {isDesktop && (
                        <Card className="p-5 min-w-0 lg:sticky lg:top-6">
                            {detail || <p className="py-16 text-center text-sm text-stone-500">Select a user to see their plan, onboarding answers and contact details.</p>}
                        </Card>
                    )}
                </div>
            )}

            {!isDesktop && selected && (
                <Modal onClose={() => setSelectedId(null)} className="sm:max-w-lg">
                    <div className={modalPanel}>
                        <ModalHeader title="User" onClose={() => setSelectedId(null)} />
                        <ModalBody>{detail}</ModalBody>
                    </div>
                </Modal>
            )}

            <Snackbar toast={toast} onClose={closeToast} />
        </div>
    );
}
