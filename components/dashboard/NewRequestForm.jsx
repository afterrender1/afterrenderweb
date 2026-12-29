"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSWRConfig } from "swr";
import { Lock, Minus, Plus } from "lucide-react";
import { FORMATS, MAX_VIDEOS_PER_REQUEST } from "@/app/lib/videoPlans";
import { Field, TextInput, SubmitButton, Notice } from "@/components/auth/fields";
import { Panel } from "./ui";
import { useToast } from "./Toaster";
import { useVideos, KEYS } from "./swr";
import { PlanAccessCard } from "./videoUi";
import { ActiveTestEditCard, useActiveTestEdit } from "./TestEdit";
import { NewRequestSkeleton } from "./skeletons";

const TITLE_MAX = 120;
const BRIEF_MAX = 3000;
const isLink = (value) => /^https?:\/\/\S+\.\S+/i.test(value.trim());

// Room left for this format: unlimited on a subscription, the pack's remaining videos otherwise
function roomFor(access, format) {
    if (access.subscriptions.some((s) => s.formats.includes(format))) return MAX_VIDEOS_PER_REQUEST;
    const left = access.packages.filter((p) => p.formats.includes(format)).reduce((sum, p) => Math.max(sum, p.remaining), 0);
    return Math.min(MAX_VIDEOS_PER_REQUEST, left);
}

function RequestForm({ access }) {
    const router = useRouter();
    const toast = useToast();
    const { mutate } = useSWRConfig();
    const allowed = FORMATS.filter((f) => access.formats.includes(f.id));
    const [form, setForm] = useState({ title: "", format: allowed[0]?.id || "", count: 1, footageLink: "", referenceLink: "", brief: "" });
    const [errors, setErrors] = useState({});
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const max = form.format ? roomFor(access, form.format) : 1;
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const setCount = (n) => setForm((f) => ({ ...f, count: Math.max(1, Math.min(max, n)) }));

    const submit = async (e) => {
        e.preventDefault();
        const next = {};
        if (!form.title.trim()) next.title = "Give the request a title.";
        if (!form.format) next.format = "Choose a video type.";
        if (!isLink(form.footageLink)) next.footageLink = "Paste a full link to your footage (Google Drive, Dropbox…).";
        if (form.referenceLink.trim() && !isLink(form.referenceLink)) next.referenceLink = "Paste a full link, starting with https://";
        setErrors(next);
        setError("");
        if (Object.keys(next).length) return;

        setLoading(true);
        try {
            const res = await fetch("/api/dashboard/videos", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...form, count: Math.min(form.count, max) }),
            });
            const data = await res.json().catch(() => null);
            if (res.status === 401) {
                router.replace("/login");
                return;
            }
            if (!res.ok || !data?.success) {
                setError(data?.error || "We couldn't send your request. Please try again.");
                setLoading(false);
                return;
            }
            await mutate(KEYS.videos);
            toast.success(form.count > 1 ? `${form.count} videos requested. Your editor has been notified.` : "Request sent. Your editor has been notified.");
            router.push("/dashboard/edits");
        } catch {
            setError("We couldn't reach the server. Check your connection and try again.");
            setLoading(false);
        }
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-5 p-5">
            <Field id="title" label="Title" error={errors.title} hint="What is this video about? e.g. “Spring sale reel”">
                <TextInput id="title" value={form.title} onChange={set("title")} maxLength={TITLE_MAX} error={errors.title} autoComplete="off" disabled={loading} />
            </Field>

            <fieldset>
                <legend className="mb-1.5 text-[13px] font-medium text-gray-700">Video type</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                    {FORMATS.map((f) => {
                        const ok = allowed.some((a) => a.id === f.id);
                        const checked = form.format === f.id;
                        return (
                            <label
                                key={f.id}
                                className={`relative flex items-start gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-[#1747A6]/25 ${
                                    ok ? "cursor-pointer" : "cursor-not-allowed opacity-55"
                                } ${checked ? "border-[#1747A6] bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"}`}
                            >
                                <input
                                    type="radio"
                                    name="format"
                                    value={f.id}
                                    checked={checked}
                                    disabled={!ok || loading}
                                    onChange={() => setForm((x) => ({ ...x, format: f.id, count: Math.min(x.count, roomFor(access, f.id)) || 1 }))}
                                    className="mt-0.5 accent-[#1747A6]"
                                />
                                <span className="min-w-0">
                                    <span className="block text-[14px] font-semibold text-gray-950">{f.label}</span>
                                    <span className="block text-[12.5px] text-gray-500">{ok ? f.hint : "Not in your plan"}</span>
                                </span>
                                {!ok && <Lock className="ml-auto w-3.5 h-3.5 shrink-0 text-gray-400" aria-hidden="true" />}
                            </label>
                        );
                    })}
                </div>
                {errors.format && <p className="mt-1.5 text-[12.5px] text-red-600">{errors.format}</p>}
            </fieldset>

            <div>
                <p id="count-label" className="mb-1.5 text-[13px] font-medium text-gray-700">
                    How many videos?
                </p>
                <div className="flex items-center gap-3">
                    <div role="group" aria-labelledby="count-label" className="inline-flex items-center rounded-lg border border-gray-200 bg-white">
                        <button type="button" onClick={() => setCount(form.count - 1)} disabled={loading || form.count <= 1} className="grid place-items-center size-10 text-gray-700 disabled:opacity-40 cursor-pointer" aria-label="One less">
                            <Minus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <span className="w-10 text-center text-[15px] font-semibold tabular-nums text-gray-950" aria-live="polite">
                            {Math.min(form.count, max)}
                        </span>
                        <button type="button" onClick={() => setCount(form.count + 1)} disabled={loading || form.count >= max} className="grid place-items-center size-10 text-gray-700 disabled:opacity-40 cursor-pointer" aria-label="One more">
                            <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </div>
                    <p className="text-[12.5px] text-gray-500">{max < MAX_VIDEOS_PER_REQUEST ? `${max} left in your pack` : "Each video gets its own card"}</p>
                </div>
            </div>

            <Field id="footageLink" label="Footage link" error={errors.footageLink} hint="Google Drive, Dropbox or WeTransfer. Make sure anyone with the link can view it.">
                <TextInput id="footageLink" type="url" inputMode="url" value={form.footageLink} onChange={set("footageLink")} placeholder="https://drive.google.com/…" error={errors.footageLink} disabled={loading} />
            </Field>

            <Field id="referenceLink" label="Reference video (optional)" error={errors.referenceLink} hint="A video whose style you want us to follow.">
                <TextInput id="referenceLink" type="url" inputMode="url" value={form.referenceLink} onChange={set("referenceLink")} placeholder="https://" error={errors.referenceLink} disabled={loading} />
            </Field>

            <Field id="brief" label="Notes for your editor (optional)" hint={`${form.brief.length}/${BRIEF_MAX}`}>
                <textarea
                    id="brief"
                    value={form.brief}
                    onChange={set("brief")}
                    maxLength={BRIEF_MAX}
                    rows={5}
                    disabled={loading}
                    placeholder="Hook, captions, music, length, call to action…"
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-base sm:text-[14px] text-gray-950 placeholder:text-gray-400 outline-none transition-[border-color,box-shadow] duration-150 hover:border-gray-300 focus:border-gray-400 focus:ring-[3px] focus:ring-white/[0.06] resize-y"
                />
            </Field>

            {error && <Notice>{error}</Notice>}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Link href="/dashboard/edits" className="inline-flex items-center justify-center h-10 px-4 rounded-lg border border-gray-200 bg-white text-[14px] font-medium text-gray-900 hover:bg-gray-50 hover:border-gray-300 transition-[background-color,border-color,transform] duration-200 active:scale-[0.98]">
                    Cancel
                </Link>
                <SubmitButton loading={loading} loadingText="Sending…" className="sm:w-auto w-full">
                    {form.count > 1 ? `Request ${Math.min(form.count, max)} videos` : "Send request"}
                </SubmitButton>
            </div>
        </form>
    );
}

// "New request": the form when the plan allows it, otherwise what to do first (onboarding or a plan)
export default function NewRequestForm() {
    const { data, error, isLoading, mutate } = useVideos();
    const activeTest = useActiveTestEdit();

    if (isLoading && !data) return <NewRequestSkeleton />;
    if (error && !data) {
        return (
            <div className="rounded-2xl bg-white border border-gray-200 p-6 text-[14px] text-gray-600">
                We couldn&apos;t load your plan.{" "}
                <button type="button" onClick={() => mutate()} className="font-semibold text-[#1747A6] hover:underline cursor-pointer">
                    Try again
                </button>
            </div>
        );
    }

    // No plan or pack: choosing one comes first (onboarding only matters once they can request)
    if (!data.access.canRequest) {
        // No plan yet, but a $15 test edit in progress: show where it stands, with the way to a pack or plan
        if (activeTest && data.access.status === "none") return <ActiveTestEditCard stage={activeTest} upgradeHref="/dashboard/subscriptions" />;
        return <PlanAccessCard access={data.access} deliveredThisMonth={data.deliveredThisMonth} />;
    }

    if (!data.onboarded) {
        return (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-gray-200 bg-white px-5 py-4">
                <div className="flex items-start gap-3">
                    <Lock className="w-4 h-4 mt-0.5 shrink-0 text-gray-500" strokeWidth={1.75} aria-hidden="true" />
                    <div>
                        <p className="text-[14px] font-semibold text-gray-950">Finish onboarding first</p>
                        <p className="mt-0.5 text-[13px] text-gray-500">A few quick questions so your editor knows your style. You only do it once.</p>
                    </div>
                </div>
                <Link href="/dashboard/edits" className="inline-flex items-center justify-center h-9 px-3.5 rounded-lg bg-[#1747A6] text-white text-[13px] font-semibold hover:bg-[#123C8F] shrink-0">
                    Start onboarding
                </Link>
            </div>
        );
    }

    return (
        <div className="motion-enter grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <Panel title="Request details" description="Footage and the finished video are shared as links. Nothing is uploaded here.">
                <RequestForm access={data.access} />
            </Panel>
            <aside className="space-y-3 lg:sticky lg:top-6">
                <PlanAccessCard access={data.access} deliveredThisMonth={data.deliveredThisMonth} editorName={data.editorName} hideAction />
                <div className="rounded-2xl border border-gray-200 bg-white p-5 text-[13px] leading-relaxed text-gray-600">
                    <p className="font-semibold text-gray-900">How it works</p>
                    <ol className="mt-2 list-decimal space-y-1 pl-4">
                        <li>Your editor gets the request right away.</li>
                        <li>You get an email when each video is ready.</li>
                        <li>Approve it, or ask for changes as often as you need.</li>
                    </ol>
                </div>
            </aside>
        </div>
    );
}
