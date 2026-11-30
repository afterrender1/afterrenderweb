"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  Info,
  Loader2,
  Lock,
  Mail,
  House,
  MonitorPlay,
  Smartphone,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { Plus_Jakarta_Sans, Playfair_Display } from "@/app/lib/fonts";
import { BILLING_PERIODS } from "@/app/lib/pricingPlans";
import { checkoutHref, formatUsd, resolveCheckoutItem, validateCustomer } from "@/app/lib/checkout";
import { PLANS } from "./PricingHero";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
const playfair = Playfair_Display({ subsets: ["latin"], style: ["italic", "normal"], weight: ["400", "600", "700"] });

const NOTICE =
  "Please keep in mind that the averages listed on our website reflect what clients typically receive each month. This isn’t a hard count—it could be fewer videos if your specific editing needs require more time. That said, we’ll continue working on your queue without interruption as long as your membership is active. This service is designed for continuous editing that can accommodate any type of video, at any level of complexity, with the understanding that more complex edits may result in fewer completed videos.";

const PACKAGE_ICONS = { short: Smartphone, realEstate: House, youtube: MonitorPlay };

const EMPTY_FORM = { firstName: "", lastName: "", email: "", phone: "", instagram: "" };
const REQUIRED = ["firstName", "lastName", "email", "phone"];

/* ---------- Form pieces ---------- */

const inputBase =
  "w-full h-11 rounded-[10px] border bg-white px-3.5 text-base sm:text-[14px] text-gray-950 placeholder:text-gray-400 outline-none transition-[border-color,box-shadow] duration-150 disabled:opacity-60";
const inputState = (hasError) =>
  hasError
    ? "border-red-300 focus:border-red-400 focus:ring-4 focus:ring-red-500/10"
    : "border-gray-200 hover:border-gray-300 focus:border-[#48A2FF] focus:ring-4 focus:ring-[#48A2FF]/15";

function Field({ id, label, required, optional, error, children }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="flex items-center gap-1 mb-1.5 text-[13px] font-medium text-gray-800">
        {label}
        {required && (
          <span className="text-red-500" aria-hidden="true">
            *
          </span>
        )}
        {optional && <span className="ml-1 text-[12px] font-normal text-gray-400">Optional</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1 text-[12.5px] text-red-600">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- Order summary ---------- */

// Savings of a longer billing period vs. paying monthly (same plan), e.g. 10
const savingsPercent = (plan, periodId, opts) => {
  const monthly = resolveCheckoutItem({ plan, period: "monthly" }, opts);
  const other = resolveCheckoutItem({ plan, period: periodId }, opts);
  if (!monthly || !other || periodId === "monthly") return 0;
  return Math.round((1 - other.unitPrice / monthly.unitPrice) * 100);
};

function PeriodSwitch({ planId, activeId, onChange, pricingOpts, disabled }) {
  return (
    <div role="radiogroup" aria-label="Billing period" className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-gray-100/80 border border-gray-200/70">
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
            className={`flex flex-col items-center justify-center min-h-[46px] px-1 rounded-lg text-[12.5px] font-semibold leading-tight transition-all duration-200 cursor-pointer disabled:cursor-not-allowed ${
              active ? "bg-white text-gray-950 shadow-[0_1px_2px_rgba(16,24,40,0.08),0_2px_8px_-2px_rgba(16,24,40,0.1)]" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            {p.label}
            <span className={`mt-0.5 text-[10.5px] font-medium ${save > 0 ? "text-emerald-600" : "text-gray-400"}`}>
              {save > 0 ? `Save ${save}%` : "Flexible"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const Row = ({ label, children, muted }) => (
  <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
    <span className="text-gray-500">{label}</span>
    <span className={`text-right tabular-nums ${muted ? "text-gray-500" : "font-medium text-gray-900"}`}>{children}</span>
  </div>
);

function PlanHighlights({ item }) {
  if (item.type === "package") {
    const Icon = PACKAGE_ICONS[item.kind] || Sparkles;
    return (
      <div className="flex items-center gap-3 rounded-xl bg-gray-50 ring-1 ring-inset ring-gray-200/70 px-3.5 py-3">
        <span className="grid place-items-center w-9 h-9 rounded-lg bg-white border border-gray-200 text-gray-700 shrink-0">
          <Icon className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[13.5px] font-medium text-gray-900">{item.description}</p>
          <p className="text-[12px] text-gray-500">Pre-paid package · no subscription</p>
        </div>
      </div>
    );
  }

  const plan = PLANS.find((p) => p.id === item.id);
  if (!plan) return null;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[1fr_auto_1fr] rounded-xl bg-gray-50 ring-1 ring-inset ring-gray-200/70">
        {[plan.output[0], null, plan.output[1]].map((o, i) =>
          o ? (
            <div key={o.label} className="px-2 py-2.5 text-center">
              <p className="text-[17px] font-bold text-gray-950 tabular-nums leading-none">{o.count}</p>
              <p className="mt-1 text-[11.5px] text-gray-500">{o.label} / mo</p>
            </div>
          ) : (
            <span key={`or-${i}`} className="self-center text-[11px] font-medium text-gray-400">
              or
            </span>
          )
        )}
      </div>
      <ul className="space-y-1.5">
        {["Unlimited requests and revisions", plan.description, "Same editor & post-production manager"].map((label) => (
          <li key={label} className="flex items-start gap-2 text-[13px] text-gray-700">
            <Check className="mt-[3px] w-3.5 h-3.5 shrink-0 text-[#48A2FF]" strokeWidth={3} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function OrderSummary({ item, pricingOpts, onPeriodChange, canSubmit, submitting, error, missing }) {
  const isSub = item.type === "subscription";

  return (
    <div className="relative overflow-hidden rounded-[20px] bg-white border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_18px_44px_-18px_rgba(16,24,40,0.18)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-40"
        style={{ background: "radial-gradient(110% 80% at 100% 0%, rgba(150,205,255,0.4) 0%, rgba(205,230,255,0.18) 45%, rgba(255,255,255,0) 75%)" }}
      />
      <div className="relative p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-gray-500">Order summary</p>
            <h2 className="mt-1 text-[19px] font-bold tracking-tight text-gray-950">{item.name}</h2>
          </div>
          <span className="shrink-0 inline-flex items-center h-6 px-2.5 rounded-full bg-white/80 border border-gray-200 text-[10.5px] font-bold tracking-[0.06em] text-gray-600">
            {isSub ? "SUBSCRIPTION" : "ONE-TIME"}
          </span>
        </div>

        {isSub && (
          <div className="mt-4">
            <PeriodSwitch planId={item.id} activeId={item.periodId} onChange={onPeriodChange} pricingOpts={pricingOpts} disabled={submitting} />
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          {item.discountPercent > 0 && (
            <span className="text-[15px] font-semibold text-gray-400 line-through decoration-2 decoration-red-400 tabular-nums">
              <span className="sr-only">Regular price </span>
              {formatUsd(item.basePrice)}
            </span>
          )}
          <span className="text-[34px] leading-none font-bold tracking-tight text-gray-950 tabular-nums">{formatUsd(item.unitPrice)}</span>
          <span className="text-[13px] font-medium text-gray-500">{isSub ? "USD / month" : "USD one-time"}</span>
          {item.discountPercent > 0 && (
            <span className="inline-flex items-center h-5 px-2 rounded-full bg-red-50 text-[11px] font-bold text-red-600">-{item.discountPercent}%</span>
          )}
        </div>

        <div className="mt-5">
          <PlanHighlights item={item} />
        </div>

        <div className="mt-5 pt-4 border-t border-dashed border-gray-200 space-y-2">
          {isSub ? (
            <>
              <Row label="Monthly price">{formatUsd(item.unitPrice)}</Row>
              <Row label="Billing">{item.billingCycle}</Row>
              {item.months > 1 && (
                <Row label="Calculation" muted>
                  {formatUsd(item.unitPrice)} × {item.months} months
                </Row>
              )}
            </>
          ) : (
            <>
              <Row label="Package">{item.name}</Row>
              <Row label="Billing">One-time payment</Row>
            </>
          )}
        </div>

        <div className="mt-4 pt-4 border-t border-gray-200 flex items-end justify-between gap-3">
          <div>
            <p className="text-[14px] font-semibold text-gray-950">Total</p>
            <p className="text-[12px] text-gray-500">{item.billingCycle}</p>
          </div>
          <p className="text-[24px] font-bold tracking-tight text-gray-950 tabular-nums">{formatUsd(item.total)}</p>
        </div>

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 border border-red-100 px-3.5 py-2.5 text-[13px] text-red-700">
            <AlertCircle className="w-4 h-4 mt-px shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          form="checkout-form"
          disabled={!canSubmit || submitting}
          aria-describedby={!canSubmit ? "checkout-hint" : undefined}
          className={`relative overflow-hidden isolate mt-5 flex items-center justify-center gap-2 w-full h-12 rounded-xl text-[15px] font-semibold transition-all duration-200 ${
            canSubmit || submitting
              ? "bg-gray-950 text-white hover:bg-black active:scale-[0.99] shadow-[0_1px_2px_rgba(16,24,40,0.1),0_10px_22px_-10px_rgba(16,24,40,0.55)] cursor-pointer"
              : "bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed"
          } disabled:active:scale-100`}
        >
          {canSubmit && !submitting && <span aria-hidden="true" className="btn-shine btn-shine-light" />}
          {submitting ? (
            <>
              <Loader2 className="relative w-4 h-4 animate-spin" aria-hidden="true" />
              <span className="relative">Processing…</span>
            </>
          ) : (
            <>
              <Lock className="relative w-4 h-4" aria-hidden="true" />
              <span className="relative">Checkout</span>
            </>
          )}
        </button>

        {!canSubmit && !submitting && (
          <p id="checkout-hint" className="mt-2.5 text-center text-[12.5px] text-gray-500">
            {missing > 0
              ? `Fill in ${missing} more required field${missing === 1 ? "" : "s"} to continue`
              : "Fix the highlighted fields to continue"}
          </p>
        )}

        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-sky-50/70 border border-sky-100 px-3.5 py-3">
          <Mail className="w-4 h-4 mt-0.5 shrink-0 text-sky-600" aria-hidden="true" />
          <p className="text-[12.5px] leading-relaxed text-sky-900">
            No payment is taken now. After checkout we’ll email you a secure payment link.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------- States ---------- */

function SuccessView({ result }) {
  const { item, firstName, email } = result;
  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="checkout-pop relative overflow-hidden rounded-[24px] bg-white border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_24px_60px_-24px_rgba(16,24,40,0.22)] px-5 py-9 sm:px-10 sm:py-12 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-48"
          style={{ background: "radial-gradient(80% 90% at 50% 0%, rgba(110,231,183,0.28) 0%, rgba(186,230,253,0.2) 45%, rgba(255,255,255,0) 75%)" }}
        />
        <div className="relative">
          <div className="mx-auto grid place-items-center w-16 h-16 rounded-full bg-emerald-500 text-white shadow-[0_10px_30px_-8px_rgba(16,185,129,0.65)] checkout-check">
            <Check className="w-8 h-8" strokeWidth={3} aria-hidden="true" />
          </div>
          <h1 className="mt-6 text-[26px] sm:text-[32px] font-extrabold tracking-tight text-gray-950 leading-tight">
            Thank you, <span className={`${playfair.className} italic font-normal`}>{firstName}!</span>
          </h1>
          <p className="mt-3 text-[14.5px] sm:text-[15px] leading-relaxed text-gray-600">
            Your order has been received. We’ll send a secure payment link to{" "}
            <span className="font-semibold text-gray-950 break-all">{email}</span> very soon.
          </p>
          <p className="mt-1.5 text-[13px] text-gray-500">Keep an eye on your inbox, and check your spam folder just in case.</p>

          <div className="mt-7 rounded-2xl bg-gray-50 ring-1 ring-inset ring-gray-200/70 px-4 py-3.5 text-left space-y-2">
            <Row label="Plan">{item.name}</Row>
            <Row label="Billing">{item.type === "subscription" ? `${item.periodLabel} · ${item.billingCycle}` : item.billingCycle}</Row>
            <div className="pt-2 border-t border-gray-200">
              <Row label="Total">
                <span className="text-[15px] font-bold text-gray-950">{formatUsd(item.total)}</span>
              </Row>
            </div>
          </div>

          <div className="mt-7 flex flex-col sm:flex-row items-stretch justify-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-gray-950 text-white text-sm font-semibold hover:bg-black transition-colors"
            >
              Back to home
            </Link>
            <Link
              href="/our-work"
              className="inline-flex items-center justify-center gap-1.5 h-11 px-5 rounded-xl bg-white border border-gray-200 text-sm font-semibold text-gray-900 hover:bg-gray-50 transition-colors"
            >
              See our work
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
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
    <div className="mx-auto w-full max-w-xl text-center">
      <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-tight text-gray-950">
        Choose a <span className={`${playfair.className} italic font-normal`}>plan</span> first
      </h1>
      <p className="mt-2 text-[14.5px] text-gray-600">We couldn’t find that plan. Pick one to continue to checkout.</p>
      <div className="mt-7 grid gap-3 sm:grid-cols-2 text-left">
        {options.map((o) => (
          <Link
            key={o.href}
            href={o.href}
            className="group rounded-2xl bg-white border border-gray-200 p-4 hover:border-gray-300 hover:shadow-[0_10px_30px_-16px_rgba(16,24,40,0.25)] transition-all"
          >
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

export default function CheckoutClient({ initialPlan, initialPeriod, prices, discountPercent }) {
  const router = useRouter();
  const pricingOpts = useMemo(() => ({ prices, discountPercent }), [prices, discountPercent]);

  const [period, setPeriod] = useState(initialPeriod);
  const item = useMemo(() => resolveCheckoutItem({ plan: initialPlan, period }, pricingOpts), [initialPlan, period, pricingOpts]);

  const [values, setValues] = useState(EMPTY_FORM);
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
    // Untouched-but-empty optional field shouldn't nag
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
        body: JSON.stringify({ ...values, plan: item.id, period: item.periodId, company: honeypot }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        if (data?.errors) setServerErrors(data.errors);
        throw new Error(data?.error || "Something went wrong. Please try again.");
      }
      setResult({
        item: data.item || item,
        firstName: data.firstName || values.firstName.trim(),
        email: data.email || values.email.trim(),
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "Network error. Check your connection and try again." : err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const shell = (children) => (
    <section className={`${jakarta.className} relative px-4 sm:px-6 lg:px-8 pt-28 sm:pt-32 pb-16 sm:pb-24`}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 w-full max-w-5xl h-80 bg-gradient-to-b from-[#eaf4ff]/60 via-[#f5f8ff]/30 to-transparent blur-3xl -z-0"
      />
      <div className="relative">{children}</div>
    </section>
  );

  if (result) return shell(<SuccessView result={result} />);
  if (!item) return shell(<NoPlanView />);

  const backHref = item.type === "subscription" ? "/pricing" : "/pricing/on-demand#packages";
  const field = (name) => ({
    id: name,
    name,
    value: values[name],
    onChange,
    onBlur,
    disabled: submitting,
    "aria-invalid": Boolean(errorFor(name)) || undefined,
    "aria-describedby": errorFor(name) ? `${name}-error` : undefined,
  });

  return shell(
    <div className="mx-auto w-full max-w-[1080px]">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-gray-500 hover:text-gray-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to pricing
      </Link>

      <div className="mt-4 mb-6 sm:mb-8">
        <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-tight text-gray-950 leading-[1.15]">
          Complete your <span className={`${playfair.className} italic font-normal`}>order</span>
        </h1>
        <p className="mt-2 text-[14px] sm:text-[15px] text-gray-600">Tell us who you are and we’ll take it from there.</p>
      </div>

      {/* Phones: what's being bought, before the form (the full summary sits below it) */}
      <div className="lg:hidden mb-4 flex items-center justify-between gap-3 rounded-2xl bg-white border border-gray-200 px-4 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-gray-950 truncate">{item.name}</p>
          <p className="text-[12px] text-gray-500 truncate">
            {item.type === "subscription" ? `${item.periodLabel} · ${item.billingCycle}` : item.billingCycle}
          </p>
        </div>
        <p className="text-[18px] font-bold text-gray-950 tabular-nums shrink-0">{formatUsd(item.total)}</p>
      </div>

      <div className="grid gap-5 lg:gap-8 lg:grid-cols-[minmax(0,1fr)_400px] items-start">
        <form
          id="checkout-form"
          onSubmit={onSubmit}
          noValidate
          className="relative rounded-[20px] bg-white border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_14px_36px_-16px_rgba(16,24,40,0.14)] p-5 sm:p-7"
        >
          <div className="flex items-center gap-3">
            <span className="grid place-items-center w-7 h-7 rounded-full bg-gray-950 text-white text-[12px] font-bold">1</span>
            <div>
              <h2 className="text-[16px] font-semibold tracking-tight text-gray-950">Your information</h2>
              <p className="text-[12.5px] text-gray-500">Fields marked * are required</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field id="firstName" label="First name" required error={errorFor("firstName")}>
              <input {...field("firstName")} type="text" autoComplete="given-name" placeholder="John" maxLength={60} className={`${inputBase} ${inputState(errorFor("firstName"))}`} />
            </Field>
            <Field id="lastName" label="Last name" required error={errorFor("lastName")}>
              <input {...field("lastName")} type="text" autoComplete="family-name" placeholder="Smith" maxLength={60} className={`${inputBase} ${inputState(errorFor("lastName"))}`} />
            </Field>
            <Field id="email" label="Email" required error={errorFor("email")}>
              <input {...field("email")} type="email" inputMode="email" autoComplete="email" placeholder="john@company.com" maxLength={200} className={`${inputBase} ${inputState(errorFor("email"))}`} />
            </Field>
            <Field id="phone" label="Phone number" required error={errorFor("phone")}>
              <input {...field("phone")} type="tel" inputMode="tel" autoComplete="tel" placeholder="+1 (555) 123-4567" maxLength={30} className={`${inputBase} ${inputState(errorFor("phone"))}`} />
            </Field>
            <div className="sm:col-span-2">
              <Field id="instagram" label="Instagram handle" optional error={errorFor("instagram")}>
                <div className="relative">
                  <AtSign className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
                  <input
                    {...field("instagram")}
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="yourbrand"
                    maxLength={100}
                    className={`${inputBase} pl-10 ${inputState(errorFor("instagram"))}`}
                  />
                </div>
              </Field>
            </div>
          </div>

          {/* Honeypot for bots: hidden from people and screen readers */}
          <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
            <label htmlFor="company">Company</label>
            <input id="company" name="company" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
          </div>

          <div className="mt-6 flex gap-3 rounded-2xl bg-gray-50 ring-1 ring-inset ring-gray-200/70 p-4">
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-gray-500" aria-hidden="true" />
            <div>
              <p className="text-[13px] font-semibold text-gray-900">Good to know</p>
              <p className="mt-1 text-[12.5px] sm:text-[13px] leading-relaxed text-gray-600">{NOTICE}</p>
            </div>
          </div>
        </form>

        <aside className="lg:sticky lg:top-24">
          <OrderSummary
            item={item}
            pricingOpts={pricingOpts}
            onPeriodChange={changePeriod}
            canSubmit={canSubmit}
            submitting={submitting}
            error={error}
            missing={missing}
          />
        </aside>
      </div>
    </div>
  );
}
