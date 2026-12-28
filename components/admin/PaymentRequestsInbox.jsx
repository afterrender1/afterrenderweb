"use client";
import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
    AlertCircle,
    Ban,
    Check,
    CircleDot,
    Clapperboard,
    Clock,
    DollarSign,
    Download,
    Inbox,
    KeyRound,
    Mail,
    MailCheck,
    MailOpen,
    Minus,
    Repeat,
    RotateCcw,
    Send,
    SearchX,
    Trash2,
    Undo2,
    UserCheck,
    UserPlus,
    UserRound,
    Wallet,
    X,
} from "lucide-react";
import {
    Panel,
    Avatar,
    PageTitle,
    RefreshButton,
    StatCard,
    StatGrid,
    StatGridSkeleton,
    SearchField,
    FilterPills,
    NoMatches,
    SelectPrompt,
    Block,
    Skeleton,
    EmptyState,
    Snackbar,
    Modal,
    ModalHeader,
    ModalBody,
    modalPanel,
    primaryBtn,
    secondaryBtn,
    ConfirmDialog,
    OverflowMenu,
    api,
    friendlyError,
} from "./ui";
import { useSWRConfig } from "swr";
import { useRouter } from "next/navigation";
import { KEYS, useActivePlans, usePaymentRequests, useUserPhotos, useUsers } from "./hooks";
import PlanBadge from "@/components/PlanBadge";
import { customerHref, formatFull, formatShort, formatRelative, useIsDesktop, useUrlState } from "./shared";
import { REQUEST_LABEL, RequestChip, RefundChip, AdsChip, Rows, CopyValue } from "./detail";
import SendPaymentLinkModal from "./SendPaymentLinkModal";
import SendAccessModal from "./SendAccessModal";
import { REQUEST_STATUSES, formatUsd, requestBillingText } from "@/app/lib/checkout";
import { refundMethodLabel } from "@/app/lib/testEdit";

/* ---------- Helpers ---------- */

const fullName = (r) => `${r.firstName} ${r.lastName}`.trim();
const num = (n) => Number(n || 0).toLocaleString("en-US");
const plural = (n, word) => `${num(n)} ${word}${n === 1 ? "" : "s"}`;
const last = (list) => (list?.length ? list[list.length - 1] : null);
const isTest = (r) => r.itemType === "test";
// Orders from the Apply for Ultimate Editing page (Standard, Premium, Dedicated)
const isAds = (r) => r.source === "ads";
const typeText = (r) =>
    (r.itemType === "subscription" ? "Subscription" : isTest(r) ? "$15 test edit" : isAds(r) ? "Video pack" : "On Demand package") + (isAds(r) ? " · Ads page" : "");

// New customer, existing customer or renewal. Paid orders use what was recorded when they were paid;
// open ones check for a dashboard account (by user id or the exact account email). null while accounts load.
const TYPE_META = {
    new: { label: "New customer", icon: UserPlus },
    existing: { label: "Existing customer", icon: UserCheck },
    renewal: { label: "Renewal", icon: Repeat },
};
const purchaseType = (r, hasAccount, accountsReady) => {
    if (r.kind === "renewal") return "renewal";
    if (r.status === "paid") {
        // Login instructions sent after a new login was created don't make it an existing customer
        const access = r.accessEmails || [];
        return r.existingAccount || (access.some((e) => e.confirmation) && !access.some((e) => !e.confirmation)) ? "existing" : "new";
    }
    if (hasAccount) return "existing";
    return accountsReady ? "new" : null;
};

const TypeLabel = ({ type, className = "" }) => {
    const meta = TYPE_META[type];
    if (!meta) return null;
    const Icon = meta.icon;
    return (
        <span className={`inline-flex items-center gap-1 font-medium text-stone-700 ${className}`}>
            <Icon size={13} strokeWidth={2} className="shrink-0 text-stone-500" aria-hidden="true" />
            {meta.label}
        </span>
    );
};

// Everything that happened to a request, oldest first
const activityOf = (r) => {
    const items = [
        { at: r.createdAt, text: isTest(r) ? `Ordered from the client dashboard (${formatUsd(r.total)})` : `Checkout submitted (${r.itemName}, ${formatUsd(r.total)})` },
        { at: r.createdAt, text: r.emailSent ? "Notification emailed to you" : "Notification email failed (saved here only)", warn: !r.emailSent },
        ...(r.linkEmails || []).map((e) => ({ at: e.sentAt, text: `Payment link sent to ${[e.to, ...(e.cc || [])].join(", ")}` })),
        ...(r.accessEmails || []).map((e) => ({
            at: e.sentAt,
            text: e.confirmation
                ? `Order confirmation emailed to ${e.to} (existing login)`
                : `${e.accountCreated ? "Dashboard account created, login sent" : "New login details sent"} to ${e.to}`,
        })),
    ];
    if (r.paidAt) items.push({ at: r.paidAt, text: isTest(r) ? "Marked as paid · test edit sent to Production" : "Marked as paid" });
    if (r.refund?.requestedAt) items.push({ at: r.refund.requestedAt, text: `Client asked for a refund (${refundMethodLabel(r.refund.method)})`, warn: r.refund.status === "requested" });
    if (r.refund?.refundedAt) items.push({ at: r.refund.refundedAt, text: "Marked as refunded · client emailed" });
    if (r.creditApplied > 0) items.push({ at: r.createdAt, text: `${formatUsd(r.creditApplied)} ${isAds(r) ? "credit" : "test edit credit"} applied${r.creditFrom ? ` (from ${r.creditFrom})` : ""}` });
    return items.sort((a, b) => new Date(a.at) - new Date(b.at));
};

// Where the request is in the flow, from data the request already carries (display only)
const progressOf = (r, type) => {
    const access = r.accessEmails || [];
    const links = r.linkEmails || [];
    const paid = r.status === "paid";
    const linkSent = links.length > 0 || r.status === "link_sent";
    const confirmations = access.filter((e) => e.confirmation);
    const logins = access.filter((e) => !e.confirmation);

    const final = isTest(r)
        ? { label: "Test edit started", done: paid && Boolean(r.videoId), at: paid ? r.paidAt : null }
        : type === "renewal"
            ? { label: "Plan extended", done: paid, at: paid ? r.paidAt : null }
            : type === "existing"
              ? { label: "Confirmation sent", done: confirmations.length > 0, at: last(confirmations)?.sentAt }
              : { label: "Login sent", done: logins.length > 0, at: last(logins)?.sentAt };
    return [
        { label: "Request received", done: true, at: r.createdAt },
        // Paid without a link (paid some other way): the step was skipped, not done
        paid && !linkSent ? { label: "Payment link sent", skipped: true } : { label: "Payment link sent", done: linkSent || paid, at: last(links)?.sentAt },
        { label: "Paid", done: paid, at: r.paidAt },
        final,
    ];
};

// What to do next: one primary action (or none) plus secondary ones, by stage
const stageOf = (r, type, hasAccount) => {
    const access = r.accessEmails || [];
    const links = r.linkEmails || [];
    const lastLink = last(links);
    if (r.status === "cancelled") {
        return { title: "Cancelled", text: "This request was cancelled. Reopen it to continue.", primary: { id: "reopen", label: "Reopen request", icon: RotateCcw } };
    }
    if (r.status === "new") {
        return {
            title: "Next step",
            text: "Send the customer a payment link.",
            primary: { id: "link", label: "Send payment link", icon: Send },
            secondary: [{ id: "paid", label: "Mark as paid", icon: Check }],
        };
    }
    if (r.status === "link_sent") {
        return {
            title: "Waiting for payment",
            text: lastLink ? `Payment link sent ${formatShort(lastLink.sentAt)} to ${lastLink.to}. Mark it paid once the payment comes in.` : "Marked as awaiting payment. Mark it paid once the payment comes in.",
            primary: { id: "paid", label: "Mark as paid", icon: Check },
            secondary: [{ id: "link", label: links.length ? "Resend payment link" : "Send payment link", icon: Send }],
        };
    }
    // Paid
    if (isTest(r)) {
        if (r.refund?.status === "requested") {
            return {
                title: "Refund requested",
                text: `The client asked for their ${formatUsd(r.total)} back by ${refundMethodLabel(r.refund.method)} (details below). Send it, then mark it refunded: they're emailed and their payout details are deleted.`,
                primary: { id: "refund", label: "Mark refunded", icon: Check },
            };
        }
        if (r.refund?.status === "refunded") return { title: "Refunded", text: `Refunded ${formatShort(r.refund.refundedAt)}. The client was emailed and keeps the video.` };
        // Paid but not started yet (ads page box orders): no login linked, or no clip / brief yet
        if (!r.videoId && !r.userId) {
            const login = last(r.accessEmails || []);
            if (login) return { title: "Paid, waiting for the customer", text: `Login sent ${formatShort(login.sentAt)} to ${login.to}. The video starts once they sign in.`, secondary: [{ id: "access", label: "Resend login", icon: KeyRound }] };
            return hasAccount
                ? { title: "Paid, waiting for the customer", text: "This email already has a login. The video starts the next time they open their dashboard." }
                : {
                      title: "Paid, waiting for the customer's login",
                      text: "They were emailed a link to sign up with this email. The video starts once they do. You can also send them a login now.",
                      primary: { id: "access", label: "Send login & confirmation", icon: KeyRound },
                  };
        }
        if (!r.videoId && (!r.testEdit?.footageLink || !r.testEdit?.brief)) {
            return { title: "Paid, waiting for the clip", text: "The customer was asked to add their clip and brief in the dashboard. The 24 hours start when they do." };
        }
        return {
            title: "Test edit in Production",
            text: `Paid ${formatShort(r.paidAt)}. The video is in Production, due 24 hours after payment. Pick its editor there.`,
            primary: { id: "production", label: "Open Production", icon: Clapperboard },
        };
    }
    if (type === "renewal") {
        return { title: "Complete", text: `Paid ${formatShort(r.paidAt)}. The subscription was extended automatically and the customer got a confirmation email.` };
    }
    if (type === "existing") {
        const sent = last(access.filter((e) => e.confirmation));
        return sent
            ? { title: "Complete", text: `The customer already had a login. Order confirmation emailed ${formatShort(sent.sentAt)}.`, secondary: [{ id: "confirm", label: "Resend confirmation", icon: MailCheck }] }
            : { title: "Next step", text: "The customer already has a login, but the confirmation email didn't go out.", primary: { id: "confirm", label: "Send confirmation", icon: MailCheck } };
    }
    const login = last(access.filter((e) => !e.confirmation));
    // An existing login is never changed by resending: the server offers login instructions instead
    return login
        ? { title: "Complete", text: `Login sent ${formatShort(login.sentAt)} to ${login.to}.`, secondary: [{ id: "access", label: "Resend login", icon: KeyRound }] }
        : {
              title: "Next step",
              text: hasAccount ? "Payment received. This email already has a login: send login instructions (their password stays the same)." : "Payment received. Send the customer their login.",
              primary: { id: "access", label: hasAccount ? "Send login instructions" : "Send login & confirmation", icon: KeyRound },
          };
};

/* ---------- Pieces ---------- */

const ListItem = ({ r, type, active, onSelect, photo, plan }) => {
    const name = fullName(r);
    return (
        <li>
            <button
                type="button"
                onClick={() => onSelect(r._id)}
                aria-current={active ? "true" : undefined}
                className={`w-full text-left flex gap-3 px-3 py-3 rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 ${
                    active ? "bg-stone-100" : "hover:bg-stone-50"
                }`}
            >
                <span className="relative">
                    <Avatar text={name || r.email} src={photo} />
                    {!r.read && <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-blue-600 ring-2 ring-white" />}
                </span>
                <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2">
                        {!r.read && <span className="sr-only">Unread: </span>}
                        <span className="flex-1 min-w-0 flex items-center gap-1.5">
                            <span className={`min-w-0 truncate text-sm ${r.read ? "font-medium text-stone-700" : "font-semibold text-stone-900"}`}>{name}</span>
                            {plan && <PlanBadge planName={plan.planName} size={14} />}
                        </span>
                        <time dateTime={r.createdAt} title={formatFull(r.createdAt)} className="shrink-0 text-xs text-stone-400 tabular-nums">
                            {formatRelative(r.createdAt)}
                        </time>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-3">
                        <span className="truncate text-xs text-stone-500">
                            {r.itemName}
                            {r.itemType === "subscription" ? ` · ${r.periodLabel}` : ""}
                        </span>
                        <span className="shrink-0 text-sm font-semibold text-stone-900 tabular-nums">{formatUsd(r.total)}</span>
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <RequestChip status={r.status} />
                        <RefundChip refund={r.refund} />
                        <AdsChip r={r} />
                        {!isTest(r) && <TypeLabel type={type} className="text-xs" />}
                    </span>
                </span>
            </button>
        </li>
    );
};

// Horizontal steps: done steps are filled, the first open one is "current"
const Progress = ({ r, type }) => {
    if (r.status === "cancelled") {
        return (
            <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-600">
                <X size={16} className="text-stone-400" aria-hidden="true" />
                This request was cancelled. Nothing more happens unless you reopen it.
            </div>
        );
    }
    const steps = progressOf(r, type);
    const current = steps.findIndex((s) => !s.done && !s.skipped);
    return (
        <ol className="grid grid-cols-2 sm:grid-cols-4 gap-x-2 gap-y-4" aria-label="Progress">
            {steps.map((s, i) => {
                const isCurrent = i === current;
                const filled = s.done || s.skipped;
                return (
                    <li key={s.label} className="relative flex flex-col gap-2 min-w-0">
                        <span className="flex items-center gap-2">
                            <span
                                className={`size-6 shrink-0 grid place-items-center rounded-full text-[11px] font-semibold ${
                                    s.done ? "bg-stone-900 text-white" : s.skipped ? "bg-stone-200 text-stone-500" : isCurrent ? "bg-white text-stone-900 ring-2 ring-stone-900" : "bg-stone-100 text-stone-400"
                                }`}
                            >
                                {s.done ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : s.skipped ? <Minus size={13} strokeWidth={3} aria-hidden="true" /> : i + 1}
                            </span>
                            {i < steps.length - 1 && <span aria-hidden="true" className={`hidden sm:block h-0.5 flex-1 rounded-full ${filled ? "bg-stone-900" : "bg-stone-200"}`} />}
                        </span>
                        <span className="min-w-0">
                            <span className={`block text-xs leading-snug ${s.done ? "text-stone-900 font-semibold" : isCurrent ? "text-stone-900 font-medium" : "text-stone-400"}`}>
                                {s.label}
                                <span className="sr-only">{s.done ? " (done)" : s.skipped ? " (skipped)" : isCurrent ? " (current)" : ""}</span>
                            </span>
                            <span className="block mt-0.5 text-[11px] text-stone-400 tabular-nums truncate">
                                {s.skipped ? "Skipped" : s.done && s.at ? formatShort(s.at) : isCurrent ? "Current step" : " "}
                            </span>
                        </span>
                    </li>
                );
            })}
        </ol>
    );
};

const Summary = ({ items }) => (
    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200">
        {items.map(([label, value]) => (
            <div key={label} className="min-w-0 bg-white px-4 py-3">
                <dt className="text-xs text-stone-500 truncate">{label}</dt>
                <dd className="mt-1 text-sm font-semibold text-stone-900 truncate">{value}</dd>
            </div>
        ))}
    </dl>
);

function RequestDetail({ r, type, customerId, hasAccount, photo, plan, busy, onAction, onCopy }) {
    const link = r.paymentLink || last(r.linkEmails)?.paymentUrl;
    const tel = r.phone.replace(/[^\d+]/g, "");
    const name = fullName(r);
    const activity = activityOf(r);
    const stage = stageOf(r, type, hasAccount);
    const sub = r.itemType === "subscription";

    const menu = [
        { label: r.read ? "Mark as unread" : "Mark as read", icon: r.read ? Mail : MailOpen, onClick: () => onAction("read", r) },
        r.status === "new" && { label: "Mark as awaiting payment", icon: Clock, onClick: () => onAction("awaiting", r) },
        r.status === "link_sent" && { label: "Move back to Needs link", icon: Undo2, onClick: () => onAction("toNew", r) },
        "divider",
        r.status === "paid" && { label: "Reverse payment…", icon: Undo2, danger: true, onClick: () => onAction("revert", r) },
        (r.status === "new" || r.status === "link_sent") && { label: "Cancel request…", icon: Ban, danger: true, onClick: () => onAction("cancel", r) },
        // Paid requests carry a subscription or package: they're reversed first, never deleted directly
        r.status !== "paid" && { label: "Delete request…", icon: Trash2, danger: true, onClick: () => onAction("delete", r) },
    ];

    return (
        <div>
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                    <Avatar text={name || r.email} src={photo} className="size-12 text-base" />
                    <div className="min-w-0">
                        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-stone-900 min-w-0">
                            {customerId ? (
                                <Link href={customerHref(customerId)} className="truncate hover:underline underline-offset-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20">
                                    {name}
                                </Link>
                            ) : (
                                <span className="truncate">{name}</span>
                            )}
                            {plan && <PlanBadge planName={plan.planName} size={18} />}
                        </h2>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-stone-500">
                            <RequestChip status={r.status} />
                            <RefundChip refund={r.refund} />
                            <AdsChip r={r} />
                            {isTest(r) ? <span className="text-[13px] font-medium text-stone-700">$15 test edit</span> : <TypeLabel type={type} className="text-[13px]" />}
                            <span>
                                {r.kind === "renewal" ? "Renewal requested" : "Requested"} <time dateTime={r.createdAt}>{formatShort(r.createdAt)}</time>
                            </span>
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {customerId && (
                        <Link href={customerHref(customerId)} className={`${secondaryBtn} !h-10 flex-1 sm:flex-none`}>
                            <UserRound size={15} aria-hidden="true" />
                            View customer
                        </Link>
                    )}
                    <a href={`/api/admin/payment-requests/${r._id}/invoice`} download className={`${secondaryBtn} !h-10 flex-1 sm:flex-none`} title="Download invoice PDF">
                        <Download size={15} aria-hidden="true" />
                        Invoice
                    </a>
                    <OverflowMenu label="More actions for this request" items={menu} />
                </div>
            </div>

            <div className="mt-6">
                <Summary
                    items={[
                        ["Plan", r.itemName],
                        ["Billing", sub ? r.periodLabel || requestBillingText(r) : "One-time"],
                        ["Total", <span key="t" className="tabular-nums">{formatUsd(r.total)}</span>],
                        ["Invoice", r.invoiceNumber ? <span key="i" className="font-mono text-[13px]">{r.invoiceNumber}</span> : <span key="i" className="text-stone-400 font-normal">Not numbered</span>],
                    ]}
                />
            </div>

            <div className="mt-6">
                <Progress r={r} type={type} />
            </div>

            {/* Next step */}
            <div className="mt-6 rounded-xl bg-stone-50 border border-stone-200 p-4 sm:p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">{stage.title}</p>
                <p className="mt-1 text-sm text-stone-800">{stage.text}</p>
                {(stage.primary || stage.secondary?.length) && (
                    <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                        {stage.primary && (
                            <button type="button" disabled={busy} onClick={() => onAction(stage.primary.id, r, stage.primary)} className={`${primaryBtn} !h-11 !px-5 w-full sm:w-auto sm:order-first`}>
                                <stage.primary.icon size={16} aria-hidden="true" />
                                {busy && stage.primary.id === "confirm" ? "Sending…" : stage.primary.label}
                            </button>
                        )}
                        {stage.secondary?.map((a) => (
                            <button key={a.id} type="button" disabled={busy} onClick={() => onAction(a.id, r, a)} className={`${secondaryBtn} !h-11 w-full sm:w-auto`}>
                                <a.icon size={15} aria-hidden="true" />
                                {busy && a.id === "confirm" ? "Sending…" : a.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-2">
                <Block title="Customer">
                    <Rows
                        rows={[
                            ["Email", <CopyValue key="e" value={r.email} label="Email" href={`mailto:${r.email}`} onCopy={onCopy} />],
                            ["Phone", <CopyValue key="p" value={r.phone} label="Phone" href={`tel:${tel}`} onCopy={onCopy} />],
                            [
                                "Instagram",
                                r.instagram ? (
                                    <a key="i" href={`https://www.instagram.com/${r.instagram}/`} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                        @{r.instagram}
                                    </a>
                                ) : (
                                    <span key="i" className="text-stone-400">
                                        Not provided
                                    </span>
                                ),
                            ],
                            ["Account", customerId ? "Dashboard login exists" : <span key="a" className="text-stone-400">No dashboard login yet</span>],
                        ]}
                    />
                </Block>
                <Block title="Pricing">
                    <Rows
                        rows={[
                            ["Type", typeText(r)],
                            ["Billing", requestBillingText(r)],
                            sub && r.discountPercent > 0 && ["Regular price", `${formatUsd(r.basePrice)}/mo (${r.discountPercent}% off)`],
                            sub && ["Monthly price", `${formatUsd(r.unitPrice)}/mo`],
                            sub && r.months > 1 && ["Calculation", `${formatUsd(r.unitPrice)} × ${r.months} months`],
                            r.creditApplied > 0 && [isAds(r) ? "Credit" + (r.creditFrom ? ` (${r.creditFrom})` : "") : "Test edit credit", <span key="c" className="text-emerald-700 tabular-nums">−{formatUsd(r.creditApplied)}</span>],
                            ["Total", <span key="t" className="font-semibold tabular-nums">{formatUsd(r.total)}</span>],
                            link && ["Payment link", <CopyValue key="l" value={link} label="Payment link" href={link} onCopy={onCopy} mono />],
                        ]}
                    />
                </Block>
            </div>

            {isTest(r) && r.testEdit && (
                <div className="mt-4">
                    <Block title="Test edit brief">
                        <Rows
                            rows={[
                                ["Title", r.testEdit.title || "Test edit"],
                                ["Footage", r.testEdit.footageLink ? <CopyValue key="f" value={r.testEdit.footageLink} label="Footage link" href={r.testEdit.footageLink} onCopy={onCopy} mono /> : <span key="n" className="text-stone-400">Not sent yet</span>],
                                r.testEdit.referenceLink && ["Reference", <CopyValue key="rl" value={r.testEdit.referenceLink} label="Reference link" href={r.testEdit.referenceLink} onCopy={onCopy} mono />],
                                ["Brief", r.testEdit.brief ? <span key="b" className="whitespace-pre-line break-words">{r.testEdit.brief}</span> : <span key="n" className="text-stone-400">Not sent yet</span>],
                            ]}
                        />
                    </Block>
                </div>
            )}

            {r.refund && (
                <div className="mt-4">
                    <Block title="Refund">
                        <Rows
                            rows={[
                                ["Status", r.refund.status === "requested" ? <span key="s" className="font-semibold text-red-700">Waiting for you</span> : `Refunded ${formatShort(r.refund.refundedAt)}`],
                                ["Send to", refundMethodLabel(r.refund.method)],
                                r.refund.details
                                    ? ["Payout details", <CopyValue key="d" value={r.refund.details} label="Payout details" onCopy={onCopy} mono />]
                                    : ["Payout details", <span key="d" className="text-stone-400">Deleted after the refund</span>],
                                r.refund.reason && ["Reason", <span key="r" className="whitespace-pre-line break-words">{r.refund.reason}</span>],
                                ["Requested", formatShort(r.refund.requestedAt)],
                            ]}
                        />
                    </Block>
                </div>
            )}

            <div className="mt-4">
                <Block title="Activity">
                    <ol className="relative">
                        {activity.map((a, i) => (
                            <li key={`${a.at}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
                                {i < activity.length - 1 && <span aria-hidden="true" className="absolute left-[5px] top-4 bottom-0 w-px bg-stone-200" />}
                                <span aria-hidden="true" className={`relative mt-1.5 size-[11px] shrink-0 rounded-full ring-[3px] ring-white ${a.warn ? "bg-amber-500" : "bg-stone-300"}`} />
                                <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-4">
                                    <span className={`text-sm ${a.warn ? "text-amber-700" : "text-stone-700"}`}>{a.text}</span>
                                    <time dateTime={a.at} className="shrink-0 text-xs text-stone-400 tabular-nums">
                                        {formatShort(a.at)}
                                    </time>
                                </div>
                            </li>
                        ))}
                    </ol>
                </Block>
            </div>
        </div>
    );
}

// Linked from another page, but not in the loaded list
const MissingRequest = ({ onClear }) => (
    <div className="py-20 flex flex-col items-center text-center">
        <span className="size-12 grid place-items-center rounded-full bg-stone-100 text-stone-500">
            <SearchX size={20} strokeWidth={1.75} />
        </span>
        <p className="mt-4 text-sm font-semibold text-stone-900">Request not found</p>
        <p className="mt-1 max-w-xs text-sm text-stone-500">It may have been deleted, or it&apos;s older than the latest 500 requests shown here.</p>
        <button type="button" onClick={onClear} className={`${secondaryBtn} mt-4`}>
            Close
        </button>
    </div>
);

/* ---------- Page ---------- */

const FILTERS = [
    { id: "all", label: "All" },
    { id: "unread", label: "Unread" },
    ...REQUEST_STATUSES.map((s) => ({ id: s.id, label: REQUEST_LABEL[s.id] })),
    { id: "refunds", label: "Refunds" },
];
const FILTER_IDS = new Set(FILTERS.map((f) => f.id));

export default function PaymentRequestsInbox() {
    const { data, error, isLoading, isValidating, mutate } = usePaymentRequests();
    const { data: usersData } = useUsers();
    const photoOf = useUserPhotos();
    const planOf = useActivePlans();
    const { mutate: globalMutate } = useSWRConfig();
    const router = useRouter();
    const requests = useMemo(() => data?.requests ?? [], [data]);
    const isDesktop = useIsDesktop();

    // Selected request and filter live in the URL (?request=…&filter=…), so other pages can link here
    const [params, setParams] = useUrlState();
    const selectedId = params.get("request");
    const filter = FILTER_IDS.has(params.get("filter")) ? params.get("filter") : "all";
    const setFilter = (id) => setParams({ filter: id === "all" ? null : id });
    const setSelectedId = (id) => setParams({ request: id });

    const [query, setQuery] = useState("");
    const [busyId, setBusyId] = useState(null);
    const [confirm, setConfirm] = useState(null); // { type: "paid" | "revert" | "cancel" | "delete", r }
    const [sendFor, setSendFor] = useState(null);
    const [accessFor, setAccessFor] = useState(null);
    const [toast, setToast] = useState(null);
    const closeToast = useCallback(() => setToast(null), []);

    // Dashboard accounts, to link a request to its customer: by user id, or by the exact account email
    const accounts = useMemo(() => {
        const byId = new Set();
        const byEmail = new Map();
        for (const u of usersData?.users || []) {
            byId.add(String(u.id));
            byEmail.set(String(u.email || "").toLowerCase(), String(u.id));
        }
        return { byId, byEmail, ready: Boolean(usersData) };
    }, [usersData]);
    const customerIdOf = useCallback((r) => (r.userId ? String(r.userId) : accounts.byEmail.get(String(r.email || "").toLowerCase()) || null), [accounts]);
    const typeOf = useCallback((r) => purchaseType(r, Boolean(customerIdOf(r)), accounts.ready), [customerIdOf, accounts.ready]);

    const { counts, paidRevenue, outstanding } = useMemo(() => {
        const c = { all: requests.length, unread: 0, refunds: 0 };
        for (const s of REQUEST_STATUSES) c[s.id] = 0;
        let paid = 0;
        let open = 0;
        for (const r of requests) {
            if (!r.read) c.unread += 1;
            c[r.status] = (c[r.status] || 0) + 1;
            if (r.refund) c.refunds += 1;
            // A refunded test edit isn't money collected
            if (r.status === "paid" && r.refund?.status !== "refunded") paid += r.total || 0;
            if (r.status === "link_sent") open += r.total || 0;
        }
        return { counts: c, paidRevenue: paid, outstanding: open };
    }, [requests]);

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return requests.filter((r) => {
            if (filter === "unread" && r.read) return false;
            if (filter === "refunds" && !r.refund) return false;
            if (!["all", "unread", "refunds"].includes(filter) && r.status !== filter) return false;
            if (!q) return true;
            return [fullName(r), r.email, r.phone, r.instagram, r.itemName, r.invoiceNumber].some((v) => String(v || "").toLowerCase().includes(q));
        });
    }, [requests, filter, query]);
    const selected = requests.find((r) => r._id === selectedId) || null;

    // Swaps one request in the cache; keeps the global unread count in step
    const replaceLocal = (id, next) =>
        mutate(
            (d) => {
                if (!d) return d;
                let unread = d.unread || 0;
                const list = d.requests.map((r) => {
                    if (r._id !== id) return r;
                    const merged = typeof next === "function" ? next(r) : next;
                    if (merged.read !== r.read) unread += merged.read ? -1 : 1;
                    return merged;
                });
                return { ...d, requests: list, unread: Math.max(0, unread) };
            },
            { revalidate: false }
        );
    // `message` is a toast ({ title, message }) or a function of the API response returning one
    const save = async (r, changes, message) => {
        const previous = data;
        setBusyId(r._id);
        replaceLocal(r._id, (cur) => ({ ...cur, ...changes }));
        try {
            const res = await api(`/api/admin/payment-requests/${r._id}`, { method: "PATCH", body: JSON.stringify(changes) });
            if (res.request) replaceLocal(r._id, res.request);
            if (message) setToast({ type: "success", ...(typeof message === "function" ? message(res) : message) });
        } catch (err) {
            mutate(previous, { revalidate: false });
            setToast({ type: "error", title: "Update failed", message: friendlyError(err, "Couldn't update the request. Nothing was changed.") });
        } finally {
            setBusyId(null);
        }
    };

    const select = (id) => {
        setSelectedId(id);
        const r = requests.find((x) => x._id === id);
        // Opening a request marks it read (quietly; failures roll back)
        if (r && !r.read) save(r, { read: true });
    };

    const onStatus = async (r, status) => {
        const sub = r.itemType === "subscription";
        const label = REQUEST_LABEL[status];
        const message =
            status === "paid" && isTest(r)
                ? { title: "Payment received", message: "The test edit is in Production and the client was emailed. Pick its editor there." }
                : status === "paid" && sub
                ? r.kind === "renewal"
                    ? { title: "Payment received", message: "The subscription is extended and the customer was emailed." }
                    : { title: "Payment received", message: "Marked as Paid. The subscription has started." }
                : r.status === "paid" && sub
                  ? { title: `Moved to “${label}”`, message: "The subscription change was undone." }
                  : status === "paid"
                    ? { title: "Payment received", message: `${fullName(r)}'s request is marked as Paid.` }
                    : { title: `Status updated`, message: `${fullName(r)}'s request is now “${label}”.` };
        // Paid first orders from customers who already have a login get their confirmation automatically
        await save(r, { status }, (res) =>
            res?.waiting === "account"
                ? { title: "Payment received", message: "Marked as Paid. The video starts once the customer signs up with this email." }
                : res?.confirmation?.existing
                ? res.confirmation.emailed
                    ? { title: "Payment received", message: "The customer already had a login, so their order confirmation was emailed." }
                    : res.confirmation.failed
                      ? { type: "error", title: "Paid, but email failed", message: "The customer already has a login, but the confirmation email failed. Use Send confirmation." }
                      : { title: "Payment received", message: "Marked as Paid. The customer already has a login." }
                : message
        );
        // Subscriptions changed: refresh the Users and Renewals lists too
        globalMutate(KEYS.users);
        globalMutate(KEYS.renewals);
    };
    const onToggleRead = (r) =>
        save(r, { read: !r.read }, r.read ? { title: "Marked as unread", message: "It's back at the top of your Unread list." } : { title: "Marked as read" });
    const onCopy = async (text, label) => {
        try {
            await navigator.clipboard.writeText(text);
            setToast({ type: "success", title: `${label} copied`, message: "Ready to paste." });
        } catch {
            setToast({ type: "error", title: "Copy failed", message: "Your browser blocked the clipboard. Select the text and copy it manually." });
        }
    };
    const onLinkSent = (updated, to) => {
        replaceLocal(updated._id, updated);
        setSendFor(null);
        setToast({ type: "success", title: "Payment link sent", message: `Emailed to ${to}. Mark it Paid once the payment comes in.` });
    };
    const onConfirm = async (r) => {
        setBusyId(r._id);
        try {
            const res = await api(`/api/admin/payment-requests/${r._id}/send-confirmation`, { method: "POST" });
            replaceLocal(r._id, res.request);
            setToast({ type: "success", title: "Confirmation sent", message: `Order confirmation emailed to ${r.email}.` });
        } catch (err) {
            setToast({ type: "error", title: "Email not sent", message: friendlyError(err, "The email couldn't be sent. Try again in a moment.") });
        } finally {
            setBusyId(null);
        }
    };
    const onAccessSent = (updated, to, created, mode) => {
        replaceLocal(updated._id, updated);
        setAccessFor(null);
        setToast(
            created
                ? { type: "success", title: "Account created", message: `Login details sent to ${to}. They can sign in now.` }
                : mode === "instructions"
                  ? { type: "success", title: "Login instructions sent", message: `Emailed to ${to}. Their password didn't change.` }
                  : { type: "success", title: "Password reset", message: `New login details emailed to ${to}. Their other sessions were signed out.` }
        );
    };

    const doDelete = async (r) => {
        setBusyId(r._id);
        try {
            await api(`/api/admin/payment-requests/${r._id}`, { method: "DELETE" });
            mutate(
                (d) =>
                    d && {
                        ...d,
                        requests: d.requests.filter((x) => x._id !== r._id),
                        total: Math.max(0, (d.total || 1) - 1),
                        unread: Math.max(0, (d.unread || 0) - (r.read ? 0 : 1)),
                    },
                { revalidate: false }
            );
            if (selectedId === r._id) setSelectedId(null);
            setConfirm(null);
            setToast({ type: "success", title: "Request deleted", message: `${fullName(r)}'s request was removed.` });
        } catch (err) {
            setToast({ type: "error", title: "Delete failed", message: friendlyError(err, "Couldn't delete the request.") });
        } finally {
            setBusyId(null);
        }
    };

    // $15 test edit: the team sent the money back by hand
    const doRefund = async (r) => {
        setBusyId(r._id);
        try {
            const res = await api(`/api/admin/payment-requests/${r._id}/refund`, { method: "POST" });
            replaceLocal(r._id, res.request);
            setConfirm(null);
            setToast({ type: "success", title: "Marked as refunded", message: `${fullName(r)} was emailed. Their payout details were deleted.` });
            globalMutate(KEYS.users);
        } catch (err) {
            setToast({ type: "error", title: "Not saved", message: friendlyError(err, "Couldn't mark it refunded. Try again.") });
        } finally {
            setBusyId(null);
        }
    };

    // Where an unpaid request goes back to: awaiting payment if a link went out, otherwise Needs link
    const openStatusOf = (r) => ((r.linkEmails || []).length ? "link_sent" : "new");

    // Every button in the detail pane comes through here
    const onAction = (id, r, meta) => {
        if (id === "link") return setSendFor(r);
        if (id === "access") return setAccessFor(r);
        if (id === "confirm") return onConfirm(r);
        if (id === "read") return onToggleRead(r);
        if (id === "awaiting") return onStatus(r, "link_sent");
        if (id === "toNew") return onStatus(r, "new");
        if (id === "reopen") return onStatus(r, openStatusOf(r));
        if (id === "production") return router.push("/admin/production");
        if (["paid", "revert", "cancel", "delete", "refund"].includes(id)) setConfirm({ type: id, r });
    };

    // Confirmed status changes close the dialog when done (errors show as a toast)
    const confirmStatus = async (status) => {
        await onStatus(confirm.r, status);
        setConfirm(null);
    };

    const refresh = async () => {
        try {
            const res = await mutate();
            if (res) setToast({ type: "success", title: "Up to date", message: `${plural(res.total ?? res.requests?.length ?? 0, "request")} loaded.` });
            else setToast({ type: "error", title: "Refresh failed", message: "Couldn't reach the server. Showing the last loaded list." });
        } catch (err) {
            setToast({ type: "error", title: "Refresh failed", message: friendlyError(err) });
        }
    };

    // Stat cards double as quick filters (click again to clear)
    const toggleFilter = (id) => setFilter(filter === id ? "all" : id);

    const detail = selected && (
        <RequestDetail
            r={selected}
            type={typeOf(selected)}
            customerId={customerIdOf(selected)}
            hasAccount={Boolean(customerIdOf(selected))}
            photo={photoOf(selected)}
            plan={customerIdOf(selected) ? planOf(customerIdOf(selected), selected.email) : null}
            busy={busyId === selected._id}
            onAction={onAction}
            onCopy={onCopy}
        />
    );
    const missing = !selected && selectedId && data && <MissingRequest onClear={() => setSelectedId(null)} />;

    const refreshButton = (label = "Refresh") => <RefreshButton onClick={refresh} spinning={isValidating} label={label} />;
    const c = confirm?.r;
    const confirmBusy = Boolean(c) && busyId === c._id;

    return (
        <div>
            <PageTitle
                title="Payment requests"
                description="Orders from the checkout page. Send the payment link, mark it paid, then send the customer's login or confirmation."
                actions={refreshButton()}
            />
            {/* Totals (click to filter) */}
            {isLoading ? (
                <StatGridSkeleton />
            ) : (
                data && (
                    <StatGrid>
                        <StatCard
                            icon={Inbox}
                            label="Unread"
                            value={num(data.unread ?? counts.unread)}
                            note={counts.unread ? "Not opened yet" : "All caught up"}
                            active={filter === "unread"}
                            onClick={() => toggleFilter("unread")}
                        />
                        <StatCard
                            icon={Send}
                            label="Needs payment link"
                            value={num(counts.new)}
                            note={counts.new ? "Send these a payment link" : "Nothing waiting"}
                            active={filter === "new"}
                            onClick={() => toggleFilter("new")}
                        />
                        <StatCard
                            icon={Wallet}
                            label="Awaiting payment"
                            value={num(counts.link_sent)}
                            note={counts.link_sent ? `${formatUsd(outstanding)} outstanding` : "No open links"}
                            active={filter === "link_sent"}
                            onClick={() => toggleFilter("link_sent")}
                        />
                        <StatCard icon={DollarSign} label="Paid" value={num(counts.paid)} note={`${formatUsd(paidRevenue)} collected`} active={filter === "paid"} onClick={() => toggleFilter("paid")} />
                    </StatGrid>
                )
            )}
            {error && !data ? (
                <EmptyState icon={AlertCircle} title="Couldn't load payment requests" description={friendlyError(error)} action={refreshButton("Try again")} />
            ) : !isLoading && requests.length === 0 ? (
                <EmptyState title="No payment requests yet" description="When a customer completes the checkout form, the request shows up here and in your email." />
            ) : (
                <div className="grid gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] items-start">
                    {/* List */}
                    <Panel className="overflow-hidden min-w-0">
                        <div className="p-4 pb-3 border-b border-stone-100">
                            <SearchField value={query} onChange={setQuery} placeholder="Search name, email, phone, plan, invoice" label="Search payment requests" />
                            <FilterPills filters={FILTERS} active={filter} counts={counts} onChange={setFilter} label="Filter payment requests" />
                        </div>
                        {isLoading ? (
                            <div className="p-3 space-y-2" aria-hidden="true">
                                {Array.from({ length: 6 }, (_, i) => (
                                    <Skeleton key={i} className="h-[92px] rounded-xl" />
                                ))}
                            </div>
                        ) : visible.length === 0 ? (
                            <NoMatches
                                hint={query ? "Try a different search." : "No requests with this status."}
                                onClear={
                                    query || filter !== "all"
                                        ? () => {
                                              setQuery("");
                                              setFilter("all");
                                          }
                                        : null
                                }
                            />
                        ) : (
                            <ul className="p-2 space-y-0.5">
                                {visible.map((r) => (
                                    <ListItem key={r._id} r={r} type={typeOf(r)} photo={photoOf(r)} plan={customerIdOf(r) ? planOf(customerIdOf(r), r.email) : null} active={r._id === selectedId} onSelect={select} />
                                ))}
                            </ul>
                        )}
                    </Panel>
                    {/* Detail (desktop) */}
                    {isDesktop && (
                        <Panel className="p-6 min-w-0 lg:sticky lg:top-6">
                            {detail || missing || <SelectPrompt icon={CircleDot} title="Select a request" description="See the customer, the order and the next step, all in one place." />}
                        </Panel>
                    )}
                </div>
            )}
            {/* Detail (phones / tablets) */}
            {!isDesktop && (selected || missing) && (
                <Modal onClose={() => setSelectedId(null)} className="sm:max-w-2xl">
                    <div className={modalPanel}>
                        <ModalHeader title="Payment request" onClose={() => setSelectedId(null)} />
                        <ModalBody>{detail || missing}</ModalBody>
                    </div>
                </Modal>
            )}
            {sendFor && <SendPaymentLinkModal request={sendFor} onClose={() => setSendFor(null)} onSent={onLinkSent} />}
            {accessFor && <SendAccessModal request={accessFor} onClose={() => setAccessFor(null)} onSent={onAccessSent} />}

            {confirm?.type === "paid" && (
                <ConfirmDialog
                    title="Mark as paid?"
                    icon={Check}
                    confirmLabel="Mark as paid"
                    busyLabel="Saving…"
                    busy={confirmBusy}
                    onClose={() => setConfirm(null)}
                    onConfirm={() => confirmStatus("paid")}
                >
                    <p>
                        <span className="font-medium text-stone-900">{fullName(c)}</span> · {c.itemName}
                        {c.itemType === "subscription" ? ` · ${c.periodLabel}` : ""} · <span className="font-medium text-stone-900 tabular-nums">{formatUsd(c.total)}</span>
                        {c.invoiceNumber ? ` · ${c.invoiceNumber}` : ""}
                    </p>
                    <ul className="list-disc pl-4 space-y-1">
                        {c.itemType === "subscription" && c.kind === "renewal" && <li>Extends the customer&apos;s subscription for another {c.periodLabel || "period"} and emails them a confirmation.</li>}
                        {c.itemType === "subscription" && c.kind !== "renewal" && <li>Starts the subscription now.</li>}
                        {c.itemType === "package" && <li>Records the On Demand package as paid.</li>}
                        {isTest(c) && <li>Creates the test edit in Production, due 24 hours from now. Pick its editor there.</li>}
                        {isTest(c) && <li>Emails the client that their payment came in.</li>}
                        {c.kind !== "renewal" &&
                            !isTest(c) &&
                            (typeOf(c) === "existing" ? (
                                <li>The customer already has a login, so their order confirmation is emailed automatically.</li>
                            ) : (
                                <li>Next, you&apos;ll send the customer their login.</li>
                            ))}
                        <li>The payment date is set to now. Only confirm once the money has arrived.</li>
                    </ul>
                </ConfirmDialog>
            )}
            {confirm?.type === "revert" && (
                <ConfirmDialog
                    title="Reverse this payment?"
                    tone="danger"
                    icon={Undo2}
                    confirmLabel={`Move to ${REQUEST_LABEL[openStatusOf(c)]}`}
                    busyLabel="Reversing…"
                    busy={confirmBusy}
                    onClose={() => setConfirm(null)}
                    onConfirm={() => confirmStatus(openStatusOf(c))}
                >
                    <p>
                        {c.invoiceNumber || "This request"} for <span className="font-medium text-stone-900">{fullName(c)}</span> goes back to “{REQUEST_LABEL[openStatusOf(c)]}” and its
                        payment date is cleared.
                    </p>
                    {isTest(c) && (
                        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                            The test edit video is cancelled. If an editor has already started on it, cancel it in Production first.
                        </p>
                    )}
                    {c.itemType === "subscription" && (
                        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                            {c.kind === "renewal" ? "The extension this renewal gave the subscription is undone." : "The subscription this payment started is undone."}
                        </p>
                    )}
                    <p>Emails already sent can&apos;t be unsent. Only do this if the payment didn&apos;t go through.</p>
                </ConfirmDialog>
            )}
            {confirm?.type === "cancel" && (
                <ConfirmDialog
                    title="Cancel this request?"
                    tone="danger"
                    icon={Ban}
                    confirmLabel="Cancel request"
                    busyLabel="Cancelling…"
                    busy={confirmBusy}
                    onClose={() => setConfirm(null)}
                    onConfirm={() => confirmStatus("cancelled")}
                >
                    <p>
                        <span className="font-medium text-stone-900">{fullName(c)}</span>&apos;s request for {c.itemName} is marked Cancelled. Nothing is emailed to the customer, and you can
                        reopen it later.
                    </p>
                    {(c.linkEmails || []).length > 0 && <p>A payment link was already sent. If they pay it anyway, reopen the request and mark it paid.</p>}
                </ConfirmDialog>
            )}
            {confirm?.type === "delete" && (
                <ConfirmDialog
                    title="Delete payment request?"
                    tone="danger"
                    icon={Trash2}
                    confirmLabel="Delete"
                    busyLabel="Deleting…"
                    busy={confirmBusy}
                    onClose={() => setConfirm(null)}
                    onConfirm={() => doDelete(c)}
                >
                    <p>
                        The request from <span className="font-medium text-stone-900">{fullName(c)}</span> for <span className="font-medium text-stone-900">{c.itemName}</span> will be
                        removed permanently. Emails already sent and the customer&apos;s dashboard account are not affected.
                    </p>
                </ConfirmDialog>
            )}
            {confirm?.type === "refund" && (
                <ConfirmDialog
                    title="Mark as refunded?"
                    icon={Check}
                    confirmLabel="Mark refunded"
                    busyLabel="Saving…"
                    busy={confirmBusy}
                    onClose={() => setConfirm(null)}
                    onConfirm={() => doRefund(c)}
                >
                    <p>
                        <span className="font-medium text-stone-900">{fullName(c)}</span> · {c.itemName} · <span className="font-medium text-stone-900 tabular-nums">{formatUsd(c.total)}</span>
                        {c.refund?.method ? ` · ${refundMethodLabel(c.refund.method)}` : ""}
                    </p>
                    <ul className="list-disc pl-4 space-y-1">
                        <li>Only confirm once you&apos;ve sent the money back.</li>
                        <li>The client is emailed and sees &ldquo;Your $15 is on its way back&rdquo; on their dashboard.</li>
                        <li>The payout details they gave are deleted.</li>
                    </ul>
                </ConfirmDialog>
            )}
            <Snackbar toast={toast} onClose={closeToast} />
        </div>
    );
}
