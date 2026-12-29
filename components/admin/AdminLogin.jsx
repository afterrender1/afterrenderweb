"use client";
import React, { useState } from "react";
import Image from "next/image";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { inputClass, labelClass, primaryBtn } from "./ui";

const AdminLogin = ({ onSuccess }) => {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        try {
            const res = await fetch("/api/admin/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password }),
            });
            if (res.ok) {
                onSuccess();
            } else if (res.status === 429) {
                // Locked out after too many failed attempts: show how long to wait
                const data = await res.json().catch(() => null);
                setError(data?.error || "Too many failed attempts. Please try again later.");
            } else {
                setError("Access denied. Check your email and password.");
            }
        } catch {
            setError("Something went wrong. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="theme-dark theme-admin min-h-dvh flex flex-col items-center justify-center bg-[#efefed] px-4 py-10 font-[family-name:var(--font-jakarta)] antialiased">
            <div className="w-full max-w-[420px]">
                <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-[0_24px_48px_-24px_rgba(28,25,23,0.25),0_2px_6px_rgba(28,25,23,0.04)]">
                    {/* Brand band: the wordmark is made for dark backgrounds */}
                    <div className="relative bg-[#0c0a09] px-6 sm:px-8 pt-7 pb-6">
                        <div className="flex items-center gap-2">
                            <Image src="/logos/arlogo.png" alt="AfterRender" width={1932} height={490} priority className="-ml-2.5 h-auto w-[172px]" />
                            <span className="h-5 px-1.5 inline-flex items-center rounded-md bg-white/10 ring-1 ring-inset ring-white/15 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/70">
                                Admin
                            </span>
                        </div>
                        <p className="mt-3 text-[13px] text-white/55">Creator Studio</p>
                    </div>

                    <form onSubmit={handleLogin} className="px-6 sm:px-8 pt-7 pb-8 space-y-5">
                        <div>
                            <h1 className="text-[22px] font-semibold tracking-tight text-stone-900">Welcome back</h1>
                            <p className="mt-1 text-sm text-stone-500">Sign in to manage your site.</p>
                        </div>

                        <div>
                            <label htmlFor="admin-email" className={labelClass}>
                                Email
                            </label>
                            <input
                                id="admin-email"
                                type="email"
                                autoComplete="username"
                                autoFocus
                                placeholder="admin@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className={`${inputClass} !h-11`}
                                required
                            />
                        </div>

                        <div>
                            <div className="flex items-center justify-between gap-2">
                                <label htmlFor="admin-key" className={labelClass}>
                                    Password
                                </label>
                                <a href="/forgot-password" className="mb-1.5 text-[13px] font-medium text-stone-500 hover:text-stone-900 underline-offset-2 hover:underline">
                                    Forgot password?
                                </a>
                            </div>
                            <div className="relative">
                                <input
                                    id="admin-key"
                                    type={showPassword ? "text" : "password"}
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className={`${inputClass} !h-11 pr-11`}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((s) => !s)}
                                    className="absolute right-1 top-1/2 -translate-y-1/2 size-9 grid place-items-center rounded-md text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                    title={showPassword ? "Hide" : "Show"}
                                >
                                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                        </div>

                        {error && (
                            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
                                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                                <span className="min-w-0 break-words">{error}</span>
                            </div>
                        )}

                        <button disabled={loading} className={`${primaryBtn} w-full !h-11`}>
                            {loading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
                            {loading ? "Signing in…" : "Sign in"}
                            {!loading && <ArrowRight size={16} aria-hidden="true" />}
                        </button>
                    </form>
                </div>

                <p className="mt-5 flex items-start justify-center gap-2 px-4 text-center text-[12.5px] leading-relaxed text-stone-500">
                    <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>Protected area. Admin sessions end after 24 hours, and every sign-in is emailed to the admin.</span>
                </p>
            </div>
        </div>
    );
};

export default AdminLogin;
