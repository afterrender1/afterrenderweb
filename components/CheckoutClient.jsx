"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, AtSign, Check, Loader2, Lock, House, MonitorPlay, Smartphone, Sparkles } from "lucide-react";
import { Plus_Jakarta_Sans } from "@/app/lib/fonts";
import { BILLING_PERIODS } from "@/app/lib/pricingPlans";
import { checkoutHref, formatUsd, resolveCheckoutItem, validateCustomer } from "@/app/lib/checkout";
import { PLANS } from "./PricingHero";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

const NOTICE =
  "Please keep in mind that the averages listed on our website reflect what clients typically receive each month. This isn’t a hard count—it could be fewer videos if your specific editing needs require more time. That said, we’ll continue working on your queue without interruption as long as your membership is active. This service is designed for continuous editing that can accommodate any type of video, at any level of complexity, with the understanding that more complex edits may result in fewer completed videos.";

const PACKAGE_ICONS = { short: Smartphone, realEstate: House, youtube: MonitorPlay };
const EMPTY_FORM = { firstName: "", lastName: "", email: "", phone: "", instagram: "" };
const REQUIRED = ["firstName", "lastName", "email", "phone"];

const billingLine = (item) => (item.type === "subscription" ? `${item.periodLabel} · ${item.billingCycle}` : item.billingCycle);

/* ---------- Form pieces ---------- */

const inputClass = (hasError) =>
  `w-full h-10 rounded-lg border bg-white px-3 text-base sm:text-[14px] text-gray-950 placeholder:text-gray-400 outline-none transition-[border-color,box-shadow] duration-150 disabled:bg-gray-50 read-only:bg-gray-50 read-only:text-gray-600 read-only:cursor-default read-only:hover:border-gray-300 ${
    hasError
      ? "border-red-400 focus:ring-[3px] focus:ring-red-500/15"
      : "border-gray-300 hover:border-gray-400 focus:border-gray-900 focus:ring-[3px] focus:ring-gray-900/10"
  }`;

function Field({ id, label, required, optional, error, children }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="flex items-baseline gap-1 mb-1.5 text-[13px] font-medium text-gray-700">
        {label}
        {required && (
          <span className="text-red-500" aria-hidden="true">
            *
          </span>
        )}
        {optional && <span className="ml-auto text-[12px] font-normal text-gray-400">Optional</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[12.5px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- Order summary ---------- */

// Savings of a longer billing period vs. paying monthly (same plan), e.g. 10
const savingsPercent = (plan, periodId, opts) => {
  if (periodId === "monthly") return 0;
  const monthly = resolveCheckoutItem({ plan, period: "monthly" }, opts);
  const other = resolveCheckoutItem({ plan, period: periodId }, opts);
  return monthly && other ? Math.round((1 - other.unitPrice / monthly.unitPrice) * 100) : 0;
};

function PeriodSwitch({ planId, activeId, onChange, pricingOpts, disabled }) {
  return (
    <div role="radiogroup" aria-label="Billing period" className="grid grid-cols-3 rounded-lg border border-gray-200 p-0.5 bg-gray-50">
      {BILLING_PERIODS.map((p) => {
        const active = p.id === activeId;
        const save = savingsPercent(planId, p.id, pricingOpts);
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(p.id)}
            className={`flex flex-col items-center justify-center h-11 rounded-md text-[12.5px] font-semibold leading-tight transition-colors cursor-pointer disabled:cursor-not-allowed ${
              active ? "bg-white text-gray-950 border border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.06)]" : "text-gray-500 hover:text-gray-900 border border-transparent"
            }`}
          >
            {p.label}
            {save > 0 && <span className={`text-[10.5px] font-medium ${active ? "text-emerald-600" : "text-gray-400"}`}>Save {save}%</span>}
          </button>
        );
      })}
    </div>
  );
}

function Includes({ item }) {
  if (item.type === "package") {
    const Icon = PACKAGE_ICONS[item.kind] || Sparkles;
    return (
      <p className="flex items-center gap-2 text-[13px] text-gray-600">
        <Icon className="w-4 h-4 shrink-0 text-gray-400" aria-hidden="true" />
        {item.description} · pre-paid, no subscription
      </p>
    );
  }
  const plan = PLANS.find((p) => p.id === item.id);
  if (!plan) return null;
  return (
    <ul className="space-y-1.5">
      {[
        `${plan.output[0].count} short-form or ${plan.output[1].count} long-form videos a month (average)`,
        "Unlimited requests and revisions",
        plan.description,
      ].map((label) => (
        <li key={label} className="flex items-start gap-2 text-[13px] text-gray-600">
          <Check className="mt-[3px] w-3.5 h-3.5 shrink-0 text-gray-900" strokeWidth={2.5} aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  );
}

@@SUMMARY@@
/* ---------- After checkout ---------- */

function SuccessModal({ result }) {
  const { item, firstName, email } = result;

  // Keep the page behind the dialog still
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="order-done-title">
      <div className="absolute inset-0 bg-gray-950/45 checkout-fade" />
      <div className="checkout-pop relative w-full sm:max-w-[440px] max-h-[92dvh] overflow-y-auto bg-white rounded-t-2xl sm:rounded-xl shadow-xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-7">
        <span className="checkout-check grid place-items-center w-10 h-10 rounded-full bg-emerald-50 text-emerald-600">
          <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" />
        </span>
        <h2 id="order-done-title" className="mt-4 text-[20px] font-bold tracking-tight text-gray-950">
          Thanks, {firstName}. Your order is in.
        </h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-gray-600">
          We&apos;ll send a secure payment link to <span className="font-semibold text-gray-950 break-all">{email}</span> shortly.
        </p>

        <dl className="mt-5 rounded-lg border border-gray-200 divide-y divide-gray-100 text-[13.5px]">
          <div className="flex justify-between gap-3 px-3.5 py-2.5">
            <dt className="text-gray-500">Plan</dt>
            <dd className="text-right text-gray-900">{item.name}</dd>
          </div>
          <div className="flex justify-between gap-3 px-3.5 py-2.5">
            <dt className="text-gray-500">Billing</dt>
            <dd className="text-right text-gray-900">{billingLine(item)}</dd>
          </div>
          <div className="flex justify-between gap-3 px-3.5 py-2.5">
            <dt className="font-semibold text-gray-950">Total</dt>
            <dd className="text-right font-semibold text-gray-950 tabular-nums">{formatUsd(item.total)}</dd>
          </div>
        </dl>

        <h3 className="mt-5 text-[13px] font-semibold text-gray-950">What happens next</h3>
        <ol className="mt-2 space-y-2 text-[13.5px] text-gray-600">
          <li className="flex gap-2.5">
            <span className="grid place-items-center w-5 h-5 shrink-0 rounded-full bg-gray-100 text-[11px] font-semibold text-gray-700">1</span>
            Pay securely using the link in your email.
          </li>
          <li className="flex gap-2.5">
            <span className="grid place-items-center w-5 h-5 shrink-0 rounded-full bg-gray-100 text-[11px] font-semibold text-gray-700">2</span>
            We confirm your payment and send your dashboard login.
          </li>
          <li className="flex gap-2.5">
            <span className="grid place-items-center w-5 h-5 shrink-0 rounded-full bg-gray-100 text-[11px] font-semibold text-gray-700">3</span>
            Your editor gets started on your first video.
          </li>
        </ol>
        <p className="mt-4 text-[12.5px] text-gray-500">Can&apos;t find the email? Check your spam or promotions folder.</p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Link
            href="/"
            autoFocus
            className="inline-flex items-center justify-center h-10 rounded-lg bg-gray-950 text-white text-[14px] font-semibold hover:bg-black transition-colors"
          >
            Back to home
          </Link>
          <Link
            href="/our-work"
            className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg border border-gray-300 bg-white text-[14px] font-semibold text-gray-900 hover:bg-gray-50 transition-colors"
          >
            See our work
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function NoPlanView() {
  const options = [
    { href: "/pricing", title: "Unlimited plans", text: "Monthly subscription: Basic, Plus and Ultra." },
    { href: "/pricing/on-demand#packages", title: "On Demand packages", text: "Pay per project, no subscription." },
  ];
  return (
    <div className="mx-auto w-full max-w-lg">
      <h1 className="text-[24px] font-bold tracking-tight text-gray-950">Choose a plan first</h1>
      <p className="mt-1.5 text-[14px] text-gray-600">We couldn&apos;t find that plan. Pick one to continue to checkout.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {options.map((o) => (
          <Link key={o.href} href={o.href} className="group rounded-xl bg-white border border-gray-200 p-4 hover:border-gray-400 transition-colors">
            <p className="flex items-center justify-between text-[15px] font-semibold text-gray-950">
              {o.title}
              <ArrowRight className="w-4 h-4 text-gray-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
            </p>
            <p className="mt-1 text-[13px] text-gray-500">{o.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

/* ---------- Page ---------- */

export default function CheckoutClient({ initialPlan, initialPeriod, prices, discountPercent, account = null, conflict: initialConflict = null }) {
  const router = useRouter();
  const pricingOpts = useMemo(() => ({ prices, discountPercent }), [prices, discountPercent]);

  const [period, setPeriod] = useState(initialPeriod);
  const item = useMemo(() => resolveCheckoutItem({ plan: initialPlan, period }, pricingOpts), [initialPlan, period, pricingOpts]);

  // Signed-in customers: name, email (and phone when we have it) come from their account and can't be edited
  const [values, setValues] = useState(() =>
    account
      ? { firstName: account.firstName, lastName: account.lastName, email: account.email, phone: account.phone, instagram: account.instagram }
      : EMPTY_FORM
  );
  const lockedFields = useMemo(
    () => new Set(account ? ["firstName", "lastName", "email", ...(account.phone ? ["phone"] : [])] : []),
    [account]
  );
  const [conflict, setConflict] = useState(initialConflict);
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const { errors } = validateCustomer(values);
  const canSubmit = Object.keys(errors).length === 0;
  const missing = REQUIRED.filter((k) => !values[k].trim()).length;
  const errorFor = (name) => serverErrors[name] || (touched[name] ? errors[name] : undefined);

  const onChange = (e) => {
    const { name, value } = e.target;
    if (lockedFields.has(name)) return;
    setValues((v) => ({ ...v, [name]: value }));
    if (serverErrors[name]) {
      setServerErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (error) setError("");
  };
  const onBlur = (e) => {
    const { name } = e.target;
    // An empty optional field shouldn't show an error
    if (name === "instagram" && !values.instagram.trim()) return;
    setTouched((t) => ({ ...t, [name]: true }));
  };

  const changePeriod = (id) => {
    setPeriod(id);
    router.replace(checkoutHref(initialPlan, id), { scroll: false });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit || submitting || !item) {
      setTouched({ firstName: true, lastName: true, email: true, phone: true, instagram: Boolean(values.instagram.trim()) });
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, plan: item.id, period: item.periodId, ar_check: honeypot, elapsed: Date.now() - startedAt.current }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        if (data?.errors) setServerErrors(data.errors);
        if (data?.conflict) setConflict(data.conflict);
        throw new Error(data?.error || "Something went wrong. Please try again.");
      }
      setResult({
        item: data.item || item,
        firstName: data.firstName || values.firstName.trim(),
        email: data.email || values.email.trim(),
      });
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "We couldn't reach the server. Check your connection and try again." : err.message);
    } finally {
      setSubmitting(false);
    }
  };

@@PAGE@@
