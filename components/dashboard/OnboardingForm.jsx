"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AtSign } from "lucide-react";
import { YES_NO_QUESTIONS, ONBOARDING_LIMITS, validateOnboarding } from "@/app/lib/onboarding";
import { Field, TextInput, SubmitButton, Notice } from "@/components/auth/fields";
import { useSWRConfig } from "swr";
import { useToast } from "./Toaster";
import { KEYS } from "./swr";

function YesNo({ question, value, onChange, error, disabled }) {
    const errorId = `${question.id}-error`;
    const labelId = `${question.id}-label`;
    return (
        <div className="py-3.5 first:pt-0">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div id={labelId}>
                    <p className="text-[14px] font-medium text-gray-900">{question.label}</p>
                    <p className="text-[12.5px] text-gray-500">{question.hint}</p>
                </div>
                <div
                    role="radiogroup"
                    aria-labelledby={labelId}
                    aria-describedby={error ? errorId : undefined}
                    className={`grid grid-cols-2 w-full sm:w-44 shrink-0 rounded-xl border p-1 bg-gray-100 ${error ? "border-red-400" : "border-transparent"}`}
                >
                    {[
                        { v: "yes", label: "Yes" },
                        { v: "no", label: "No" },
                    ].map(({ v, label }) => {
                        const checked = value === v;
                        return (
                            <label
                                key={v}
                                className={`flex items-center justify-center h-8 rounded-lg text-[13.5px] font-medium cursor-pointer transition-colors duration-200 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-[#1747A6]/25 ${
                                    checked ? "bg-gray-200 text-gray-950 border border-white/[0.06] shadow-[0_1px_2px_rgba(0,0,0,0.4)]" : "text-gray-500 hover:text-gray-900 border border-transparent"
                                } ${disabled ? "pointer-events-none opacity-60" : ""}`}
                            >
                                <input type="radio" name={question.id} value={v} checked={checked} onChange={() => onChange(v)} disabled={disabled} className="sr-only" />
                                {label}
                            </label>
                        );
                    })}
                </div>
            </div>
            {error && (
                <p id={errorId} className="mt-2 text-[12.5px] text-red-600">
                    {error}
                </p>
            )}
        </div>
    );
}

export default function OnboardingForm({ defaultInstagram = "" }) {
    const router = useRouter();
    const { mutate } = useSWRConfig();
    const toast = useToast();
    const [values, setValues] = useState({
        wantsShorts: "",
        wantsLongForm: "",
        wantsShortsFromLong: "",
        driveLink: "",
        inspirationLink: "",
        colorTheme: "",
        instagram: defaultInstagram,
    });
    const [errors, setErrors] = useState({});
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const update = (name, value) => {
        setValues((v) => ({ ...v, [name]: value }));
        if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
        if (error) setError("");
    };
    const input = (name) => ({ id: name, value: values[name], onChange: (e) => update(name, e.target.value), disabled: loading, error: errors[name] });

    const onSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;
        const { errors: errs } = validateOnboarding(values);
        setErrors(errs);
        if (Object.keys(errs).length) {
            setError("Some answers need a second look. They're marked below.");
            return;
        }
        setLoading(true);
        setError("");
        try {
            const res = await fetch("/api/dashboard/onboarding", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(values),
            });
            const data = await res.json().catch(() => null);
            if (res.status === 401) {
                router.replace("/login");
                return;
            }
            if (res.status === 409) {
                // Already on file: show the unlocked page
                mutate(KEYS.edits);
                mutate(KEYS.videos);
                router.refresh();
                return;
            }
            if (!res.ok || !data?.success) {
                if (data?.errors) setErrors(data.errors);
                setError(data?.error || "We couldn't save your answers. Please try again.");
                setLoading(false);
                return;
            }
            // Re-renders the page and the sidebar: "My videos" unlocks
            toast.success("Thanks! Your brief is in and My videos is unlocked.");
            mutate(KEYS.edits);
            mutate(KEYS.videos);
            router.refresh();
        } catch {
            setError("We couldn't reach the server. Check your connection and try again.");
            setLoading(false);
        }
    };

    return (
        <form onSubmit={onSubmit} noValidate>
            <div className="p-5">
                {error && (
                    <div className="mb-4">
                        <Notice>{error}</Notice>
                    </div>
                )}

                <h3 className="text-[13px] font-semibold text-gray-700">What should we edit?</h3>
                <div className="mt-3 divide-y divide-gray-100">
                    {YES_NO_QUESTIONS.map((q) => (
                        <YesNo key={q.id} question={q} value={values[q.id]} onChange={(v) => update(q.id, v)} error={errors[q.id]} disabled={loading} />
                    ))}
                </div>
            </div>

            <div className="p-5 border-t border-gray-100">
                <h3 className="text-[13px] font-semibold text-gray-700">Footage and style</h3>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                        <Field id="driveLink" label="Google Drive link" error={errors.driveLink} hint="The folder with your raw footage. Set sharing to “Anyone with the link”.">
                            <TextInput {...input("driveLink")} type="url" inputMode="url" placeholder="https://drive.google.com/drive/folders/…" maxLength={ONBOARDING_LIMITS.url} />
                        </Field>
                    </div>
                    <Field id="inspirationLink" label="Inspiration video (optional)" error={errors.inspirationLink} hint="A video whose editing style you like.">
                        <TextInput {...input("inspirationLink")} type="url" inputMode="url" placeholder="https://…" maxLength={ONBOARDING_LIMITS.url} />
                    </Field>
                    <Field id="colorTheme" label="Color theme (optional)" error={errors.colorTheme} hint="Brand colors or a mood, e.g. navy and gold, warm and bright.">
                        <TextInput {...input("colorTheme")} placeholder="e.g. #0A2540 and white" maxLength={ONBOARDING_LIMITS.colorTheme} />
                    </Field>
                    <div className="sm:col-span-2">
                        <Field id="instagram" label="Instagram handle (optional)" error={errors.instagram} hint="So we can look at your latest posts and edits.">
                            <div className="relative">
                                <AtSign className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
                                <TextInput {...input("instagram")} autoCapitalize="none" spellCheck={false} placeholder="yourbrand" maxLength={100} className="pl-9" />
                            </div>
                        </Field>
                    </div>
                </div>
            </div>

            <div className="px-5 py-4 border-t border-gray-100 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[12.5px] text-gray-500">You can send changes later through Messages.</p>
                <SubmitButton loading={loading} loadingText="Saving…" className="w-full sm:w-auto">
                    Submit and unlock
                </SubmitButton>
            </div>
        </form>
    );
}
