"use client";
// Self sign-up in three steps: email → 6-digit code from the email → name + password. Rules live on the
// server (app/lib/signup.js); the checks here only save a round trip.
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { authClient } from "@/app/lib/authClient";
import { EMAIL_RE } from "@/app/lib/checkout";
import { PASSWORD_MIN, passwordProblem } from "@/app/lib/account";
import { Field, Notice, PasswordInput, PrimaryButton, inputCls } from "./darkFields";
import GoogleButton, { GoogleIcon, OrDivider } from "./GoogleButton";

const CODE_LENGTH = 6;

const post = async (body) => {
    const res = await fetch("/api/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data.success, status: res.status, data };
};

const loginLink = (
    <Link href="/login" className="font-semibold text-white underline underline-offset-2">
        Log in
    </Link>
);

// initialEmail: from /signup?email= (the link in the "create your login" email). Only fills the field: the code step still verifies it.
export default function SignupForm({ googleEnabled = false, initialEmail = "" }) {
    const router = useRouter();
    const [step, setStep] = useState("email"); // email → code → password
    const [email, setEmail] = useState(initialEmail);
    const [code, setCode] = useState("");
    const [name, setName] = useState("");
    const [password, setPassword] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [error, setError] = useState(null);
    const [googleNote, setGoogleNote] = useState(false);
    const [loading, setLoading] = useState(false);
    const [resendAt, setResendAt] = useState(0);
    const [now, setNow] = useState(() => Date.now());

    // Ticks the "Resend in 42s" countdown while the code step is open
    useEffect(() => {
        if (step !== "code" || resendAt <= Date.now()) return undefined;
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, [step, resendAt]);
    const resendIn = Math.max(0, Math.ceil((resendAt - now) / 1000));

    const go = (next) => {
        setError(null);
        setFieldErrors({});
        setStep(next);
    };

    // Shared handling of server answers that move the user to another step or page
    const handleFailure = ({ status, data }) => {
        if (data.signedIn) return router.replace("/dashboard");
        if (data.restart) {
            go("email");
            return setError(data.error);
        }
        if (data.exists) return setError(<>{data.error} {loginLink}</>);
        if (data.expired) setCode("");
        if (data.retryAfter) setResendAt(Date.now() + data.retryAfter * 1000);
        if (data.errors) return setFieldErrors(data.errors);
        if (data.field) return setFieldErrors({ [data.field]: data.error });
        setError(data.error || (status >= 500 ? "Something went wrong on our side. Please try again." : "Please try again."));
    };

    const run = async (task) => {
        if (loading) return;
        setLoading(true);
        setError(null);
        try {
            await task();
        } catch {
            setError("We couldn't reach the server. Check your internet connection and try again.");
        }
        setLoading(false);
    };

    const sendCode = (target = email) =>
        run(async () => {
            const res = await post({ step: "send", email: target });
            if (!res.ok) return handleFailure(res);
            setEmail(res.data.email);
            setCode("");
            setResendAt(Date.now() + res.data.resendIn * 1000);
            setNow(Date.now());
            go("code");
        });

    const onEmail = (e) => {
        e.preventDefault();
        const clean = email.trim().toLowerCase();
        if (!clean) return setFieldErrors({ email: "Enter your email." });
        if (!EMAIL_RE.test(clean)) return setFieldErrors({ email: "That doesn't look like an email address (name@example.com)." });
        sendCode(clean);
    };

    const verify = (value) =>
        run(async () => {
            const res = await post({ step: "verify", email, code: value });
            if (!res.ok) return handleFailure(res);
            go("password");
        });

    const onCode = (e) => {
        e.preventDefault();
        if (code.length !== CODE_LENGTH) return setFieldErrors({ code: `Enter the ${CODE_LENGTH}-digit code from the email.` });
        verify(code);
    };

    const onCodeChange = (e) => {
        const value = e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
        setCode(value);
        if (fieldErrors.code) setFieldErrors({});
        // A full code (typed or pasted) is checked right away
        if (value.length === CODE_LENGTH && value !== code) verify(value);
    };

    const onCreate = (e) => {
        e.preventDefault();
        const errs = {};
        if (!name.trim()) errs.name = "Enter your name.";
        const badPassword = passwordProblem(password);
        if (badPassword) errs.password = `${badPassword}.`;
        setFieldErrors(errs);
        if (Object.keys(errs).length) return;

        run(async () => {
            const res = await post({ step: "create", email, code, name, password });
            if (!res.ok) {
                if (res.data.field === "code") go("code");
                return handleFailure(res);
            }
            // The account exists now: if signing in fails for any reason (even a network error), the login page takes over
            let signedIn = false;
            try {
                signedIn = !(await authClient.signIn.email({ email, password })).error;
            } catch {}
            router.replace(signedIn ? "/dashboard" : "/login?created=1");
            router.refresh();
            await new Promise(() => {}); // keep the button busy while the next page loads
        });
    };

    if (step === "code") {
        return (
            <form onSubmit={onCode} noValidate className="space-y-5">
                <button type="button" onClick={() => go("email")} className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-white/55 hover:text-white">
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Use a different email
                </button>
                <div>
                    <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">Check your email</h1>
                    <p className="mt-2 text-[14px] leading-relaxed text-white/55">
                        We sent a {CODE_LENGTH}-digit code to <span className="font-semibold text-white/90 break-all">{email}</span>. It expires in 10 minutes.
                    </p>
                </div>
                {error && <Notice>{error}</Notice>}
                <Field id="code" label="Code" error={fieldErrors.code}>
                    <input
                        key="code"
                        id="code"
                        name="code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]*"
                        maxLength={CODE_LENGTH}
                        autoFocus
                        placeholder="••••••"
                        value={code}
                        onChange={onCodeChange}
                        disabled={loading}
                        aria-invalid={Boolean(fieldErrors.code) || undefined}
                        aria-describedby={fieldErrors.code ? "code-error" : undefined}
                        className={`${inputCls(fieldErrors.code)} h-14 text-center text-[24px] sm:text-[24px] font-semibold tracking-[0.5em] placeholder:tracking-[0.5em]`}
                    />
                </Field>
                <PrimaryButton loading={loading} loadingText="Checking…">
                    Verify code
                </PrimaryButton>
                <p className="text-center text-[13px] text-white/55">
                    Didn&apos;t get it? Check spam, or{" "}
                    {resendIn > 0 ? (
                        <span className="tabular-nums">resend in {resendIn}s</span>
                    ) : (
                        <button type="button" onClick={() => sendCode()} disabled={loading} className="cursor-pointer font-semibold text-white underline underline-offset-2 disabled:cursor-wait">
                            resend the code
                        </button>
                    )}
                </p>
            </form>
        );
    }

    if (step === "password") {
        return (
            <form onSubmit={onCreate} noValidate className="space-y-5">
                <div>
                    <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">Create your password</h1>
                    <p className="mt-2 text-[14px] leading-relaxed text-white/55">
                        Email confirmed. Signing up as <span className="font-semibold text-white/90 break-all">{email}</span>.
                    </p>
                </div>
                {error && <Notice>{error}</Notice>}
                <Field id="name" label="Your name" error={fieldErrors.name}>
                    <input
                        id="name"
                        name="name"
                        autoComplete="name"
                        autoFocus
                        maxLength={80}
                        placeholder="Jane Cooper"
                        value={name}
                        onChange={(e) => {
                            setName(e.target.value);
                            if (fieldErrors.name) setFieldErrors((f) => ({ ...f, name: undefined }));
                        }}
                        disabled={loading}
                        aria-invalid={Boolean(fieldErrors.name) || undefined}
                        aria-describedby={fieldErrors.name ? "name-error" : undefined}
                        className={inputCls(fieldErrors.name)}
                    />
                </Field>
                <Field id="password" label="Password" error={fieldErrors.password} hint={`At least ${PASSWORD_MIN} characters.`}>
                    <PasswordInput
                        id="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                            setPassword(e.target.value);
                            if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
                        }}
                        disabled={loading}
                        error={fieldErrors.password}
                    />
                </Field>
                <PrimaryButton loading={loading} loadingText="Creating your account…">
                    Create account
                </PrimaryButton>
            </form>
        );
    }

    return (
        <form onSubmit={onEmail} noValidate>
            <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.02em] sm:text-[32px]">Welcome to AfterRender</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-white/55">Create your account to order edits and follow every project in one place.</p>

            <div className="mt-6">
                {googleEnabled ? (
                    <GoogleButton />
                ) : (
                    <>
                        <button
                            type="button"
                            aria-disabled="true"
                            onClick={() => setGoogleNote(true)}
                            className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-white/15 bg-white/[0.04] text-[14px] font-semibold text-white transition hover:border-white/30 hover:bg-white/[0.08]"
                        >
                            <GoogleIcon /> Continue with Google
                        </button>
                        {googleNote && (
                            <p role="status" className="mt-2 text-center text-[12.5px] text-white/50">
                                Google sign-up is coming soon. Please use your email for now.
                            </p>
                        )}
                    </>
                )}
            </div>

            <OrDivider />

            <div className="space-y-4">
                {error && <Notice>{error}</Notice>}
                <Field id="email" label="Your email" error={fieldErrors.email}>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        autoFocus
                        placeholder="you@company.com"
                        value={email}
                        onChange={(e) => {
                            setEmail(e.target.value);
                            if (fieldErrors.email) setFieldErrors({});
                        }}
                        disabled={loading}
                        aria-invalid={Boolean(fieldErrors.email) || undefined}
                        aria-describedby={fieldErrors.email ? "email-error" : undefined}
                        className={inputCls(fieldErrors.email)}
                    />
                </Field>
                <PrimaryButton loading={loading} loadingText="Sending code…">
                    Continue with email
                </PrimaryButton>
            </div>

            <p className="mt-5 text-center text-[13px] text-white/55">Already a client? {loginLink}</p>
        </form>
    );
}
