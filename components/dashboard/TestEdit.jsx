"use client";
// The $15 test edit for new clients: the dashboard card and the /dashboard/test-edit page
// (order → payment → editing → review with 1 revision → approve and choose a plan, or a manual refund)
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSWRConfig } from "swr";
import { ArrowRight, ArrowUpRight, Check, Clock, Loader2, MessageSquareText, MoreHorizontal, Play, Sparkles, Undo2, Wallet, X } from "lucide-react";
import { Field, TextInput, Notice } from "@/components/auth/fields";
import { localDate, localDateTime } from "@/app/lib/videoStatus";
import { REFUND_DETAILS_MAX, REFUND_METHODS, REFUND_REASON_MAX, TEST_EDIT, refundOpen } from "@/app/lib/testEdit";
import { formatUsd } from "@/app/lib/checkout";
import { useToast } from "./Toaster";
import { useBilling, useTestEdit, KEYS } from "./swr";
import { PlanGrid, hasPendingFirstOrder } from "./PlanPicker";
import { primaryCls, secondaryCls } from "./videoUi";
import { TestEditSkeleton } from "./skeletons";

const TITLE_MAX = 120;
const BRIEF_MAX = 3000;
const NOTE_MAX = 2000;
const isLink = (value) => /^https?:\/\/\S+\.\S+/i.test(value.trim());
const greenCls =
    "inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-[#1747A6] text-white text-[14px] font-semibold hover:bg-[#123C8F] transition-[background-color,transform] duration-200 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1747A6]/30";
const textareaCls =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-base sm:text-[14px] text-gray-950 placeholder:text-gray-400 outline-none transition-[border-color,box-shadow] duration-150 hover:border-gray-300 focus:border-gray-400 focus:ring-[3px] focus:ring-white/[0.06] resize-y";

// The dashboard's plans and packs (the ads page plans, see PlanGrid)
const PLANS_URL = "/dashboard/subscriptions";

// Where the client is: one of the stages below
export function testStage(t) {
    if (!t) return null;
    const { order: o, video: v } = t;
    if (!o) return t.eligible ? "offer" : "closed";
    if (o.status === "new" || o.status === "link_sent") return "payment";
    if (o.refund?.status === "refunded") return "refunded";
    if (o.refund?.status === "requested") return "refund_requested";
    if (!v && o.needsDetails) return "details";
    if (!v) return "setup";
    if (v.status === "review") return "review";
    if (v.status === "changes") return "revision";
    if (v.status === "delivered") return "approved";
    return "editing";
}

async function post(url, body) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    if (res.status === 401) {
        // Session ended: a full page load back to /login (drops the dashboard cache too)
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/login";
        return null;
    }
    if (!res.ok || !data?.success) throw new Error(data?.error || "Something went wrong. Please try again.");
    return data;
}

/* ---------- Dashboard card ---------- */

const CARD_TEXT = {
    payment: ["Your $15 test edit is waiting for payment", "We email you a secure payment link. Editing starts as soon as it's paid."],
    setup: ["Payment received", "Your test edit is being set up with an editor."],
    details: ["Send your clip to start", "Your $15 is paid. Add your clip and a short brief, and your 24 hours start."],
    editing: ["Your test edit is being edited", "You'll get an email when it's ready to review."],
    revision: ["Your revision is being made", "Your editor is working on the change you asked for."],
    review: ["Your test edit is ready", "Watch it, then approve it or ask for your 1 revision."],
    refund_requested: ["Refund requested", "We'll send your $15 back soon. You can keep the video."],
};

// Dashboard home and My videos: the offer for new clients, then where their test edit stands.
// `prices` / `offer`: live plan prices for the plans step of the start modal.
export function TestEditCard({ prices = null, offer = null }) {
    const { data } = useTestEdit();
    const { data: billing } = useBilling();
    const [modal, setModal] = useState(null); // null | "test" | "plans"
    const t = data?.testEdit;
    const stage = testStage(t);
    if (!stage || stage === "closed" || stage === "refunded" || (stage === "approved" && !t.credit)) return null;
    if (stage === "offer" && hasPendingFirstOrder(billing)) return null;
    const startModal = modal && <StartModal view={modal} onView={setModal} onClose={() => setModal(null)} price={t.price} eligible={stage === "offer"} credit={t.credit || 0} prices={prices} offer={offer} />;

    if (stage === "offer") {
        return (
            <section className="mb-6 overflow-hidden rounded-2xl border border-white/10 bg-[#111111] p-5 sm:p-6 text-white">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold">
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            New client offer
                        </p>
                        <h2 className="mt-3 text-[19px] sm:text-[21px] font-bold tracking-tight">Try one edit for $15</h2>
                        <p className="mt-1 max-w-xl text-[14px] text-white/85">
                            Send one clip and get a finished short-form video in 24 hours, with 1 revision. Love it? The $15 comes off your first plan.
                        </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
                        <button
                            type="button"
                            onClick={() => setModal("test")}
                            className="inline-flex cursor-pointer items-center justify-center gap-1.5 h-11 px-5 rounded-full bg-[#ffffff] text-[#0a0a0a] text-[14px] font-semibold hover:bg-[#e5e5e5] transition-[background-color,transform] duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/50"
                        >
                            Start my $15 test edit
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button type="button" onClick={() => setModal("plans")} className="cursor-pointer text-[13px] font-medium text-white/70 hover:text-white">
                            Or see video packs and plans
                        </button>
                    </div>
                </div>
                {startModal}
            </section>
        );
    }

    const [title, text] =
        stage === "approved" ? [`${formatUsd(t.credit)} off your first plan`, "You approved your test edit. The credit is applied at checkout."] : CARD_TEXT[stage];
    const highlight = stage === "review" || stage === "approved";
    return (
        <section className={`mb-6 rounded-2xl border bg-white p-5 ${highlight ? "border-[#1747A6]" : "border-gray-200"}`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3 min-w-0">
                    <span className="grid place-items-center size-10 shrink-0 rounded-full bg-blue-50 text-[#1747A6]">
                        {stage === "payment" ? <Wallet className="w-[18px] h-[18px]" aria-hidden="true" /> : <Sparkles className="w-[18px] h-[18px]" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-gray-950">{title}</p>
                        <p className="mt-0.5 text-[13.5px] text-gray-500">{text}</p>
                    </div>
                </div>
                {stage === "approved" ? (
                    <button type="button" onClick={() => setModal("plans")} className={`${primaryCls} sm:shrink-0`}>
                        Choose a plan
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                ) : (
                    <Link href="/dashboard/test-edit" className={`${highlight ? primaryCls : secondaryCls} sm:shrink-0`}>
                        {stage === "review" ? "Review it" : "Open test edit"}
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                )}
            </div>
            {startModal}
        </section>
    );
}

// A paid $15 test edit still in progress (waiting for the clip, being edited, in review or revision): the client
// has something active even with no plan yet. null otherwise (unpaid, approved, refunded, none).
const ACTIVE_STAGES = new Set(["details", "setup", "editing", "revision", "review"]);
export function useActiveTestEdit() {
    const { data } = useTestEdit();
    const stage = testStage(data?.testEdit);
    return ACTIVE_STAGES.has(stage) ? stage : null;
}

// Shown where a client without a plan would otherwise see "no subscription": their $15 test edit, its stage and
// the way to it. upgradeHref: where packs and plans are (left out when they're listed right below).
// `plain`: no icon, and the plans are behind "View plans" above (Subscriptions page).
export function ActiveTestEditCard({ stage, upgradeHref = null, plain = false }) {
    const [title, text] = CARD_TEXT[stage];
    const review = stage === "review";
    return (
        <section aria-labelledby="active-test-heading" className={`rounded-2xl border bg-white p-5 ${review ? "border-[#1747A6]" : "border-gray-200"}`}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3 min-w-0">
                    {!plain && (
                        <span className="grid place-items-center size-10 shrink-0 rounded-full bg-blue-50 text-[#1747A6]">
                            <Sparkles className="w-[18px] h-[18px]" aria-hidden="true" />
                        </span>
                    )}
                    <div className="min-w-0">
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-700">
                            <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                            Active $15 test edit
                        </p>
                        <h2 id="active-test-heading" className="mt-1.5 text-[15px] font-semibold text-gray-950">
                            {title}
                        </h2>
                        <p className="mt-0.5 text-[13.5px] text-gray-500">{text}</p>
                    </div>
                </div>
                <Link href="/dashboard/test-edit" className={`${review ? primaryCls : secondaryCls} sm:shrink-0`}>
                    {review ? "Review it" : stage === "details" ? "Send your clip" : "Open test edit"}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
            </div>
            <p className="mt-4 border-t border-gray-100 pt-3.5 text-[13px] text-gray-500">
                {upgradeHref ? (
                    <>
                        Ready for more?{" "}
                        <Link href={upgradeHref} className="font-semibold text-gray-900 underline underline-offset-2 hover:text-[#1747A6]">
                            See video packs and monthly plans
                        </Link>
                    </>
                ) : plain ? (
                    "When you're ready for more, open View plans for video packs and monthly plans."
                ) : (
                    "When you're ready for more, pick a video pack or a monthly plan below."
                )}
            </p>
        </section>
    );
}

// Pages that already show the test edit card above (My videos): only the way to packs and plans, instead of
// "Choose a plan to start"
export function TestEditUpgradeNote({ href }) {
    return (
        <p className="flex flex-col gap-1 rounded-2xl border border-gray-200 bg-white px-5 py-4 text-[13px] text-gray-500 sm:flex-row sm:items-center sm:justify-between">
            <span>Your $15 test edit is active. Your plan&apos;s videos show up here too once you have one.</span>
            <Link href={href} className="font-semibold text-gray-900 underline underline-offset-2 hover:text-[#1747A6] sm:shrink-0">
                See video packs and monthly plans
            </Link>
        </p>
    );
}

/* ---------- Start modal (dashboard) ---------- */

const START_POINTS = (price) => ["1 short-form video", "Delivered in 24 hours", "1 revision included", `${formatUsd(price)} off your first plan`];

// "Start my $15 test edit": the order form in a modal, with "Skip" to the plans (each plan goes to the
// normal checkout). `view`: "test" or "plans". `eligible`: the $15 offer can still be ordered.
function StartModal({ view, onView, onClose, price, eligible, credit, prices, offer }) {
    const router = useRouter();
    const { mutate } = useSWRConfig();
    const panelRef = useRef(null);
    const showTest = eligible && view === "test";

    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [onClose]);

    // Back to the top when switching between the $15 offer and the plans
    useEffect(() => {
        panelRef.current?.scrollTo({ top: 0 });
    }, [view]);

    // Order sent: refresh what shows the test edit, then its page (payment link and next steps)
    const ordered = async (fresh) => {
        if (fresh?.testEdit) await mutate(KEYS.testEdit, { success: true, testEdit: fresh.testEdit }, { revalidate: false });
        mutate(KEYS.billing);
        onClose();
        router.push("/dashboard/test-edit");
    };

    return (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="start-modal-title">
            <div className="absolute inset-0 bg-gray-950/45 checkout-fade" onClick={onClose} />
            <div ref={panelRef} className="motion-pop relative w-full sm:max-w-[1040px] max-h-[94dvh] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-2xl border border-white/10 bg-[#0d0d0d] text-white shadow-xl">
                <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-white/10 bg-[#0d0d0d]/95 px-5 py-4 backdrop-blur sm:px-7">
                    <div className="min-w-0">
                        <p className="text-[12.5px] font-medium text-white/55">{showTest ? "New client offer" : credit ? `${formatUsd(credit)} credit applied at checkout` : "Monthly plans"}</p>
                        <h2 id="start-modal-title" className="mt-0.5 text-[19px] sm:text-[21px] font-semibold tracking-tight">
                            {showTest ? `Start with a ${formatUsd(price)} test edit` : "Choose your plan"}
                        </h2>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        {showTest ? (
                            <button type="button" onClick={() => onView("plans")} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-white/25 px-3.5 sm:px-4 text-[13px] font-semibold hover:border-white/50 hover:bg-white/[0.06]">
                                <span className="sm:hidden">Skip</span>
                                <span className="hidden sm:inline">Skip, show me plans</span>
                                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                        ) : (
                            eligible && (
                                <button type="button" onClick={() => onView("test")} className="hidden sm:inline-flex h-9 cursor-pointer items-center rounded-full border border-white/25 px-4 text-[13px] font-semibold hover:border-white/50 hover:bg-white/[0.06]">
                                    Back to {formatUsd(price)} test edit
                                </button>
                            )
                        )}
                        <button type="button" onClick={onClose} className="grid size-9 cursor-pointer place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white" aria-label="Close">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                <div className="px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 sm:px-7 sm:pb-7">
                    {showTest ? (
                        <>
                            <ul className="mb-5 flex flex-wrap gap-x-6 gap-y-2">
                                {START_POINTS(price).map((p) => (
                                    <li key={p} className="flex items-center gap-2 text-[13.5px] text-white/80">
                                        <Check className="w-4 h-4 text-white" aria-hidden="true" />
                                        {p}
                                    </li>
                                ))}
                            </ul>
                            <OrderForm price={price} onDone={ordered} />
                            <div className="mt-5 flex flex-col items-center gap-1 border-t border-white/10 pt-5 text-center">
                                <p className="text-[13.5px] text-white/60">Already know what you need?</p>
                                <button type="button" onClick={() => onView("plans")} className="inline-flex cursor-pointer items-center gap-1.5 text-[14px] font-semibold text-white underline-offset-4 hover:underline">
                                    Skip the test edit and see our plans
                                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            <PlanGrid prices={prices} offer={offer} credit={credit} compact />
                            {eligible && (
                                <button type="button" onClick={() => onView("test")} className="mt-5 inline-flex cursor-pointer items-center gap-1.5 text-[13.5px] font-semibold text-white/75 hover:text-white sm:hidden">
                                    Back to {formatUsd(price)} test edit
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

/* ---------- Page ---------- */

const STEPS = ["Sign up", "Test edit $15", "Review", "Choose plan"];
const STEP_OF = { offer: 1, payment: 1, details: 1, setup: 1, editing: 1, revision: 2, review: 2, approved: 3, refund_requested: 4, refunded: 4 };

function Steps({ current }) {
    return (
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2" aria-label="Test edit progress">
            {STEPS.map((label, i) => {
                const done = i < current;
                const active = i === current;
                return (
                    <li
                        key={label}
                        aria-current={active ? "step" : undefined}
                        className={`inline-flex items-center gap-2 h-8 rounded-full pl-1 pr-3 text-[13px] font-semibold ${active ? "bg-blue-50 text-gray-950" : done ? "text-emerald-700" : "text-gray-500"}`}
                    >
                        <span
                            className={`grid place-items-center size-6 rounded-full text-[11.5px] ${
                                done ? "bg-gray-200 text-gray-800" : active ? "bg-[#ffffff] text-[#0a0a0a]" : "bg-gray-100 text-gray-500"
                            }`}
                        >
                            {done ? <Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden="true" /> : i + 1}
                        </span>
                        {label}
                        <span className="sr-only">{done ? " (done)" : active ? " (current)" : ""}</span>
                    </li>
                );
            })}
        </ol>
    );
}

const Card = ({ children, className = "" }) => <section className={`rounded-2xl border border-gray-200 bg-white ${className}`}>{children}</section>;

// Step 2: the brief and the order summary. With `details` (an order placed from the ads page box without them):
// only the clip and brief for that order; no phone, nothing new is ordered.
function OrderForm({ price, onDone, details = null }) {
    const toast = useToast();
    const [form, setForm] = useState({ footageLink: details?.footageLink || "", brief: "", referenceLink: "", title: "", phone: "" });
    const paid = details?.status === "paid";
    const [errors, setErrors] = useState({});
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        const next = {};
        if (!isLink(form.footageLink)) next.footageLink = "Paste a full link to your clip (Google Drive, Dropbox…).";
        if (!form.brief.trim()) next.brief = "Tell us what the edit should do.";
        if (form.referenceLink.trim() && !isLink(form.referenceLink)) next.referenceLink = "Paste a full link, starting with https://";
        if (!details && form.phone.replace(/\D/g, "").length < 7) next.phone = "Enter a valid phone number.";
        setErrors(next);
        setError("");
        if (Object.keys(next).length) return;
        setLoading(true);
        try {
            const data = await post(KEYS.testEdit, details ? { action: "details", ...form } : { action: "order", ...form });
            if (!data) return;
            await onDone(data);
            toast.success(details ? (paid ? "Got it. Your 24 hours start now." : "Saved. We start as soon as it's paid.") : "Order sent. We'll email you the payment link.");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={submit} noValidate className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            <Card className="p-5 sm:p-6">
                <h2 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-gray-950">Send your test clip</h2>
                <p className="mt-1 text-[13.5px] text-gray-500">One clip, up to 60 seconds of finished short-form video. Share it as a link: nothing is uploaded here.</p>
                <div className="mt-5 space-y-5">
                    <Field id="te-footage" label="Link to your clip" error={errors.footageLink} hint="Google Drive, Dropbox or any link. Make sure anyone with the link can view it.">
                        <TextInput id="te-footage" type="url" inputMode="url" value={form.footageLink} onChange={set("footageLink")} placeholder="https://drive.google.com/…" error={errors.footageLink} disabled={loading} />
                    </Field>
                    <Field id="te-brief" label="What should the edit do?" error={errors.brief} hint={`${form.brief.length}/${BRIEF_MAX}`}>
                        <textarea
                            id="te-brief"
                            value={form.brief}
                            onChange={set("brief")}
                            maxLength={BRIEF_MAX}
                            rows={4}
                            disabled={loading}
                            aria-invalid={Boolean(errors.brief) || undefined}
                            aria-describedby={errors.brief ? "te-brief-error" : undefined}
                            placeholder="e.g. Instagram reel for my coaching offer, strong hook, captions"
                            className={textareaCls}
                        />
                    </Field>
                    <Field id="te-reference" label="Reference video you like (optional)" error={errors.referenceLink}>
                        <TextInput id="te-reference" type="url" inputMode="url" value={form.referenceLink} onChange={set("referenceLink")} placeholder="https://" error={errors.referenceLink} disabled={loading} />
                    </Field>
                    <div className={`grid gap-5 ${details ? "" : "sm:grid-cols-2"}`}>
                        <Field id="te-title" label="Title (optional)">
                            <TextInput id="te-title" value={form.title} onChange={set("title")} maxLength={TITLE_MAX} placeholder="Coaching offer reel" autoComplete="off" disabled={loading} />
                        </Field>
                        {!details && (
                            <Field id="te-phone" label="Phone number" error={errors.phone} hint="For your invoice, in case we need to reach you.">
                                <TextInput id="te-phone" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} placeholder="+1 555 123 4567" error={errors.phone} disabled={loading} />
                            </Field>
                        )}
                    </div>
                </div>
            </Card>

            <Card className="p-5 sm:p-6 lg:sticky lg:top-6">
                <h2 className="text-[16px] font-semibold text-gray-950">Order summary</h2>
                <div className="mt-4 flex items-baseline justify-between gap-3 text-[14px]">
                    <span className="text-gray-600">Test edit · short-form</span>
                    <span className="tabular-nums text-gray-950">{formatUsd(price)}</span>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-gray-100 pt-3">
                    <span className="text-[17px] font-bold text-gray-950">{details ? (paid ? "Paid" : "Due") : "Today"}</span>
                    <span className={`text-[20px] font-bold tabular-nums ${paid ? "text-emerald-700" : "text-gray-950"}`}>{formatUsd(details?.total ?? price)}</span>
                </div>
                {error && (
                    <div className="mt-4">
                        <Notice>{error}</Notice>
                    </div>
                )}
                <button type="submit" disabled={loading} className={`${primaryCls} mt-4 w-full !h-12 !text-[15px]`}>
                    {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    {loading ? "Sending…" : details ? (paid ? "Start my video" : "Save my clip") : `Pay ${formatUsd(price)} and send clip`}
                </button>
                <p className="mt-3 rounded-lg bg-blue-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-gray-700">
                    {details
                        ? "Delivered within 24 hours of payment and your clip · 1 revision included"
                        : `Delivered within 24 hours of payment · 1 revision included · the ${formatUsd(price)} comes off your first plan`}
                </p>
                {!details && <p className="mt-3 text-[12px] leading-relaxed text-gray-500">No payment now: we email you a secure payment link. One test edit per client.</p>}
            </Card>
        </form>
    );
}

// Paid order not settled yet: the payment link (once sent) and a cancel with an "are you sure"
function PaymentStep({ order, onChanged }) {
    const toast = useToast();
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const cancel = async () => {
        setBusy(true);
        setError("");
        try {
            const data = await post(KEYS.testEdit, { action: "cancel" });
            if (!data) return;
            await onChanged(data);
            toast.success("Your test edit order was cancelled.");
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <Card className="mx-auto max-w-xl p-6 sm:p-8 text-center">
            <span className="mx-auto grid place-items-center size-12 rounded-full bg-blue-50 text-[#1747A6]">
                <Wallet className="w-5 h-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-[20px] font-bold tracking-tight text-gray-950">Waiting for payment</h2>
            <p className="mx-auto mt-1.5 max-w-md text-[14px] leading-relaxed text-gray-600">
                {order.paymentLink
                    ? `Your payment link for ${formatUsd(order.total)} is ready. Editing starts as soon as it's paid, and your video is due within 24 hours.`
                    : `We'll email you a secure payment link for ${formatUsd(order.total)} shortly. Editing starts as soon as it's paid.`}
            </p>
            <p className="mt-2 text-[12.5px] text-gray-500">
                {order.invoiceNumber ? `Invoice ${order.invoiceNumber} · ` : ""}Ordered {localDate(order.createdAt)}
            </p>
            {order.paymentLink && (
                <a href={order.paymentLink} target="_blank" rel="noopener noreferrer" className={`${primaryCls} mt-5 !h-11 !px-6`}>
                    Pay {formatUsd(order.total)} now
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>
            )}
            {error && (
                <div className="mt-4 text-left">
                    <Notice>{error}</Notice>
                </div>
            )}
            {confirming ? (
                <div className="mt-5 rounded-lg border border-gray-200 bg-gray-50 p-4 text-left" role="alertdialog" aria-labelledby="cancel-q">
                    <p id="cancel-q" className="text-[14px] font-semibold text-gray-950">
                        Are you sure you want to cancel?
                    </p>
                    <p className="mt-1 text-[13px] text-gray-600">Your order and the clip you sent are dropped. Don&apos;t pay the link after cancelling.</p>
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                        <button type="button" onClick={() => setConfirming(false)} disabled={busy} className={secondaryCls}>
                            Keep my order
                        </button>
                        <button type="button" onClick={cancel} disabled={busy} className={`${primaryCls} !bg-red-600 hover:!bg-red-700`}>
                            {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <X className="w-4 h-4" aria-hidden="true" />}
                            Yes, cancel it
                        </button>
                    </div>
                </div>
            ) : (
                <button type="button" onClick={() => setConfirming(true)} className="mt-5 block mx-auto text-[13px] font-semibold text-gray-500 hover:text-gray-900 hover:underline cursor-pointer">
                    Cancel order
                </button>
            )}
        </Card>
    );
}

// The finished video as a big link (footage and deliveries live on Drive / Dropbox, never here)
function VideoPanel({ v, badge }) {
    const link = v?.deliveryLink;
    const inner = (
        <>
            <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#1747A6]">{badge}</span>
            <span className="grid place-items-center size-16 rounded-full bg-white/15 ring-1 ring-white/25 transition-transform group-hover:scale-105">
                {link ? <Play className="w-7 h-7 translate-x-0.5 text-white" fill="currentColor" aria-hidden="true" /> : <Clock className="w-7 h-7 text-white" aria-hidden="true" />}
            </span>
        </>
    );
    return (
        <Card className="overflow-hidden">
            {link ? (
                <a href={link} target="_blank" rel="noopener noreferrer" className="group relative grid aspect-video place-items-center bg-[#0d0d0d] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1747A6]/40" aria-label={`Open ${v.title}`}>
                    {inner}
                </a>
            ) : (
                <div className="relative grid aspect-video place-items-center bg-[#0d0d0d]">{inner}</div>
            )}
            <div className="p-4 sm:p-5">
                <p className="text-[16px] font-semibold text-gray-950 break-words">{v?.title && v.title !== "Test edit" ? `Your test edit: ${v.title}` : "Your test edit"}</p>
                <p className="mt-1 text-[13px] text-gray-500">
                    Short-form{v?.editorName ? ` · Edited by ${v.editorName}` : ""}
                    {v?.versions?.length > 1 ? ` · Version ${v.versions.length}` : ""}
                    {v?.revisionsLeft === 0 ? " · revision used" : " · 1 revision included"}
                </p>
                {link && (
                    <a href={link} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#1747A6] hover:underline">
                        Open the video
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                )}
            </div>
        </Card>
    );
}

// "⋯" next to the review buttons: Not for me, apply for refund
export function MoreMenu({ onRefund, compact = false }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
        const onKey = (e) => e.key === "Escape" && setOpen(false);
        document.addEventListener("pointerdown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("pointerdown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);
    return (
        <div ref={ref} className="relative">
            <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="More options" className={`${secondaryCls} ${compact ? "!h-9 !px-2" : "!h-11 !px-3"}`}>
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
            </button>
            {open && (
                <div role="menu" className="motion-drop absolute right-0 z-20 mt-1.5 w-60 rounded-xl border border-gray-200 bg-white p-1 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.8)]">
                    <button
                        type="button"
                        role="menuitem"
                        autoFocus
                        onClick={() => {
                            setOpen(false);
                            onRefund();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-[13.5px] font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                        <Undo2 className="w-4 h-4" aria-hidden="true" />
                        Not for me, apply for refund
                    </button>
                </div>
            )}
        </div>
    );
}

function RefundForm({ v, price, onBack, onDone }) {
    const [form, setForm] = useState({ method: "paypal", details: "", reason: "" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const detailsLabel = { paypal: "PayPal email", wise: "Wise email or account", bank: "Bank details (name, account, bank)", other: "Where should we send it?" }[form.method];

    const submit = async (e) => {
        e.preventDefault();
        if (!form.details.trim()) return setError("Tell us where to send your refund.");
        setBusy(true);
        setError("");
        try {
            const data = await post(`/api/dashboard/videos/${v.id}`, { action: "refund", ...form });
            if (data) await onDone();
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <div>
                <h3 className="text-[16px] font-semibold text-gray-950">Not for you? Get your {formatUsd(price)} back</h3>
                <p className="mt-1 text-[13px] text-gray-500">We refund by hand, usually within a few days. You can keep the video.</p>
            </div>
            <fieldset>
                <legend className="mb-1.5 text-[13px] font-medium text-gray-700">Refund to</legend>
                <div className="grid grid-cols-2 gap-2">
                    {REFUND_METHODS.map((m) => (
                        <label
                            key={m.id}
                            className={`flex items-center gap-2 rounded-lg border px-3 h-10 text-[13.5px] font-medium cursor-pointer has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-[#1747A6]/25 ${
                                form.method === m.id ? "border-[#1747A6] bg-blue-50 text-gray-950" : "border-gray-200 text-gray-700 hover:border-gray-300"
                            }`}
                        >
                            <input type="radio" name="refund-method" value={m.id} checked={form.method === m.id} onChange={set("method")} disabled={busy} className="accent-[#1747A6]" />
                            {m.label}
                        </label>
                    ))}
                </div>
            </fieldset>
            <Field id="rf-details" label={detailsLabel} hint="Only our team sees this. It's deleted once your refund is sent.">
                <TextInput id="rf-details" value={form.details} onChange={set("details")} maxLength={REFUND_DETAILS_MAX} disabled={busy} autoComplete="off" />
            </Field>
            <Field id="rf-reason" label="What didn't work for you? (optional)">
                <textarea id="rf-reason" value={form.reason} onChange={set("reason")} maxLength={REFUND_REASON_MAX} rows={3} disabled={busy} className={textareaCls} />
            </Field>
            {error && <Notice>{error}</Notice>}
            <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={onBack} disabled={busy} className={secondaryCls}>
                    Back
                </button>
                <button type="submit" disabled={busy} className={`${primaryCls} !bg-red-600 hover:!bg-red-700`}>
                    {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    Request refund
                </button>
            </div>
        </form>
    );
}

// Step 3: approve (and choose a plan), ask for the 1 revision, or "Not for me" → refund
function ReviewStep({ t, onChanged }) {
    const router = useRouter();
    const toast = useToast();
    const v = t.video;
    // My videos links here with ?refund=1 from its "Not for me" menu
    const params = useSearchParams();
    // Refunds only within 3 days of the first delivery (the server checks it too)
    const canRefund = refundOpen(v);
    const [mode, setMode] = useState(() => (params.get("refund") === "1" && canRefund ? "refund" : null)); // "changes" | "refund"
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");

    const act = async (action, body = {}, after) => {
        setBusy(action === "approve" && after ? "approve-plan" : action);
        setError("");
        try {
            const data = await post(`/api/dashboard/videos/${v.id}`, { action, ...body });
            if (!data) return;
            await onChanged();
            after?.();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy("");
        }
    };

    return (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            <VideoPanel v={v} badge={`Ready · version ${v.versions.length}`} />
            <Card className="p-5 sm:p-6">
                {mode === "refund" && canRefund ? (
                    <RefundForm
                        v={v}
                        price={t.order.total}
                        onBack={() => setMode(null)}
                        onDone={async () => {
                            await onChanged();
                            toast.success("Refund requested. We'll be in touch.");
                        }}
                    />
                ) : mode === "changes" ? (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            act("changes", { note: note.trim() }, () => toast.success("Sent to your editor."));
                        }}
                        className="space-y-3"
                    >
                        <h3 className="text-[16px] font-semibold text-gray-950">Your 1 revision</h3>
                        <label htmlFor="te-note" className="block text-[13px] font-medium text-gray-700">
                            What should your editor change?
                        </label>
                        <textarea
                            id="te-note"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            maxLength={NOTE_MAX}
                            rows={5}
                            autoFocus
                            placeholder="e.g. Shorter intro, the second hook, bigger captions"
                            className={textareaCls}
                        />
                        <p className="text-[12.5px] text-gray-500">Put every change in this one note: the test edit includes 1 revision.</p>
                        {error && <Notice>{error}</Notice>}
                        <div className="flex flex-wrap justify-end gap-2">
                            <button type="button" onClick={() => setMode(null)} disabled={Boolean(busy)} className={secondaryCls}>
                                Back
                            </button>
                            <button type="submit" disabled={Boolean(busy) || !note.trim()} className={primaryCls}>
                                {busy === "changes" && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                                Send revision
                            </button>
                        </div>
                    </form>
                ) : (
                    <>
                        <h3 className="text-[18px] font-bold tracking-tight text-gray-950">How did we do?</h3>
                        <div className="mt-4 space-y-2.5">
                            <button type="button" onClick={() => act("approve", {}, () => router.push(PLANS_URL))} disabled={Boolean(busy)} className={`${greenCls} w-full`}>
                                {busy === "approve-plan" ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Check className="w-4 h-4" aria-hidden="true" />}
                                Love it, approve &amp; choose a plan
                            </button>
                            <div className="flex gap-2">
                                <button type="button" onClick={() => act("approve", {}, () => toast.success("Approved. Thanks!"))} disabled={Boolean(busy)} className={`${secondaryCls} !h-11 flex-1`}>
                                    {busy === "approve" && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                                    Approve
                                </button>
                                {v.revisionsLeft > 0 && (
                                    <button type="button" onClick={() => setMode("changes")} disabled={Boolean(busy)} className={`${secondaryCls} !h-11 flex-1`}>
                                        <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                                        Ask for 1 revision
                                    </button>
                                )}
                                {canRefund && <MoreMenu onRefund={() => setMode("refund")} />}
                            </div>
                        </div>
                        {error && (
                            <div className="mt-3">
                                <Notice>{error}</Notice>
                            </div>
                        )}
                        <p className="mt-4 text-[12.5px] leading-relaxed text-gray-500">
                            Approving takes {formatUsd(t.order.total)} off your first plan. {v.revisionsLeft > 0 ? "You have 1 revision left." : "Your revision has been used."}
                            {v.autoDeliverAt ? ` If we don't hear back, it's approved on ${localDate(v.autoDeliverAt)}.` : ""}
                            {canRefund ? ` Not for you? Ask for a refund by ${localDateTime(v.refundUntil)} (${TEST_EDIT.refundDays} days from delivery).` : ""}
                        </p>
                    </>
                )}
            </Card>
        </div>
    );
}

// A centered status message (editing, revision, refunds, not available)
function Message({ icon: Icon = Clock, tone = "blue", title, children, action }) {
    const tones = { blue: "bg-blue-50 text-[#1747A6]", green: "bg-emerald-50 text-emerald-700", gray: "bg-gray-100 text-gray-600" };
    return (
        <Card className="mx-auto max-w-xl p-6 sm:p-8 text-center">
            <span className={`mx-auto grid place-items-center size-12 rounded-full ${tones[tone]}`}>
                <Icon className="w-5 h-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-[20px] font-bold tracking-tight text-gray-950">{title}</h2>
            <div className="mx-auto mt-1.5 max-w-md text-[14px] leading-relaxed text-gray-600">{children}</div>
            {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
        </Card>
    );
}

const Skeleton = () => (
    <div aria-busy="true">
        <span className="sr-only" role="status">
            Loading your test edit
        </span>
        <div aria-hidden="true">
            <TestEditSkeleton />
        </div>
    </div>
);

export default function TestEditView() {
    const { data, error, isLoading, mutate } = useTestEdit();
    const { mutate: globalMutate } = useSWRConfig();
    const t = data?.testEdit;
    const stage = testStage(t);

    if (isLoading && !data) return <Skeleton />;
    if (error && !data) {
        return (
            <div className="rounded-2xl bg-white border border-gray-200 p-6 text-[14px] text-gray-600">
                We couldn&apos;t load your test edit.{" "}
                <button type="button" onClick={() => mutate()} className="font-semibold text-[#1747A6] hover:underline cursor-pointer">
                    Try again
                </button>
            </div>
        );
    }

    // Fresh state from a POST, plus the video lists that show the test edit too
    const refresh = async (fresh) => {
        if (fresh?.testEdit) await mutate({ success: true, testEdit: fresh.testEdit }, { revalidate: false });
        else await mutate();
        globalMutate(KEYS.videos);
        globalMutate(KEYS.videoHistory);
        globalMutate(KEYS.billing);
    };
    const v = t.video;
    const plans = (
        <>
            <Link href={PLANS_URL} className={`${primaryCls} !h-11 !px-5`}>
                See video packs and plans
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
        </>
    );

    let body;
    if (stage === "offer") body = <OrderForm price={t.price} onDone={refresh} />;
    else if (stage === "payment")
        body = (
            <>
                <PaymentStep order={t.order} onChanged={refresh} />
                {t.order.needsDetails && <OrderForm price={t.price} details={t.order} onDone={refresh} />}
            </>
        );
    else if (stage === "details") body = <OrderForm price={t.price} details={t.order} onDone={refresh} />;
    else if (stage === "review") body = <ReviewStep t={t} onChanged={() => refresh()} />;
    else if (stage === "editing" || stage === "setup")
        body = (
            <Message title={stage === "setup" ? "Payment received" : v?.status === "editing" ? "Your editor is on it" : "Payment received, you're in the queue"}>
                {v ? `“${v.title}” is due ${localDateTime(v.dueAt)}. We'll email you when it's ready to review.` : "We're setting up your test edit with an editor. You'll get an email when it's ready."}
            </Message>
        );
    else if (stage === "revision")
        body = (
            <Message icon={MessageSquareText} title="Your revision is being made">
                Your editor is working on the change you asked for. You&apos;ll get an email when the new version is ready.
            </Message>
        );
    else if (stage === "approved")
        body = t.credit ? (
            <Message icon={Check} tone="green" title="You approved your test edit" action={plans}>
                <p>
                    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-[12.5px] font-semibold text-emerald-700">
                        {formatUsd(t.credit)} credit on your first plan
                    </span>
                </p>
                <p className="mt-3">Pick a monthly plan or an On Demand pack. The credit comes off at checkout automatically.</p>
                {v?.deliveryLink && (
                    <a href={v.deliveryLink} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#1747A6] hover:underline">
                        Open your test edit <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                )}
            </Message>
        ) : (
            <Message icon={Check} tone="green" title="Your test edit is approved" action={<Link href="/dashboard/edits" className={`${primaryCls} !h-11`}>Go to My videos</Link>}>
                {t.purchased ? "Your plan is active, so your next videos are requested from My videos." : "Thanks for trying us. Your credit has already been used on an order."}
            </Message>
        );
    else if (stage === "refund_requested")
        body = (
            <Message icon={Undo2} title="Refund requested">
                We&apos;ll send your {formatUsd(t.order.total)} to your {t.order.refund.method} soon. You can keep the video.
                {v?.deliveryLink && (
                    <a href={v.deliveryLink} target="_blank" rel="noopener noreferrer" className="mt-3 flex justify-center items-center gap-1 text-[13.5px] font-semibold text-[#1747A6] hover:underline">
                        Open your test edit <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                )}
            </Message>
        );
    else if (stage === "refunded")
        body = (
            <Message icon={Check} tone="green" title={`Your ${formatUsd(t.order.total)} is on its way back`} action={<Link href="/dashboard" className={`${secondaryCls} !h-11`}>Back to dashboard</Link>}>
                We refunded your test edit to your {t.order.refund.method}
                {t.order.refund.refundedAt ? ` on ${localDate(t.order.refund.refundedAt)}` : ""}. It can take a few days to show. You can keep the video. Thanks for trying us.
            </Message>
        );
    else
        body = (
            <Message icon={Sparkles} tone="gray" title="The $15 test edit is for new clients" action={<Link href="/dashboard/edits" className={`${primaryCls} !h-11`}>Go to My videos</Link>}>
                Your account already has a plan or package, so your videos are requested from My videos.
            </Message>
        );

    return (
        <div className="motion-enter space-y-6">
            {stage !== "closed" && <Steps current={STEP_OF[stage] ?? 1} />}
            {body}
        </div>
    );
}

