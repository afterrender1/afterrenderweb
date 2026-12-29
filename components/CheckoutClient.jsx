"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, AtSign, Check, ChevronRight, Loader2, Lock, House, MonitorPlay, Repeat, Smartphone, Sparkles, X } from "lucide-react";
import { BILLING_PERIODS } from "@/app/lib/pricingPlans";
import { checkoutHref, formatUsd, resolveCheckoutItem, validateCustomer } from "@/app/lib/checkout";
import { applyTestCredit } from "@/app/lib/testEdit";
import { PLANS } from "@/app/lib/planDetails";
import { trackLead, trackPurchase } from "@/app/lib/metaPixel";
import { ADS_PAGE, ADS_SOURCE, adsTierOf } from "@/app/lib/adsPlans";
import { ActivePill, usePillGroup } from "@/components/ui/motion";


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

// Only the periods this plan is sold with (the ads page plans: Monthly and Quarterly, Dedicated Editor: Monthly)
function PeriodSwitch({ planId, periods, activeId, onChange, pricingOpts, disabled }) {
  const pillGroup = usePillGroup();
  const list = BILLING_PERIODS.filter((p) => !periods || periods.includes(p.id));
  if (list.length < 2) return null;
  return (
    <div role="radiogroup" aria-label="Billing period" className={`grid ${list.length === 2 ? "grid-cols-2" : "grid-cols-3"} rounded-lg border border-gray-200 p-0.5 bg-gray-50`}>
      {list.map((p) => {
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
            className={`relative isolate flex flex-col items-center justify-center h-11 rounded-md text-[12.5px] font-semibold leading-tight transition-colors duration-200 cursor-pointer disabled:cursor-not-allowed border border-transparent ${
              active ? "text-gray-950" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            {active && <ActivePill layoutId={pillGroup} className="absolute -inset-px -z-10 rounded-md bg-white border border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.06)]" />}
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
  const adsTier = item.source === ADS_SOURCE ? adsTierOf(item.id) : null;
  if (!plan && !adsTier) return null;
  const rows = adsTier
    ? adsTier.features.slice(0, 4)
    : [`${plan.output[0].count} short-form or ${plan.output[1].count} long-form videos a month (average)`, "Unlimited requests and revisions", plan.description];
  return (
    <ul className="space-y-1.5">
      {rows.map((label) => (
        <li key={label} className="flex items-start gap-2 text-[13px] text-gray-600">
          <Check className="mt-[3px] w-3.5 h-3.5 shrink-0 text-gray-900" strokeWidth={2.5} aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  );
}

const Row = ({ label, children, strong, muted }) => (
  <div className={`flex items-baseline justify-between gap-3 ${strong ? "text-[16px]" : "text-[14px]"}`}>
    <span className={strong ? "font-semibold text-gray-950" : "text-gray-500"}>{label}</span>
    <span className={`text-right tabular-nums ${strong ? "font-bold text-gray-950" : muted ? "text-gray-500" : "text-gray-900"}`}>{children}</span>
  </div>
);

// Subtotal (before any offer), the offer discount, and the total: all from the real price.
// `item.credit` is the $15 test edit credit, shown on its own line.
const totalsOf = (item) => {
  const isSub = item.type === "subscription";
  const credit = item.credit || 0;
  const subtotal = isSub ? item.basePrice * item.months : item.total + credit;
  return { subtotal, discount: Math.max(0, subtotal - item.total - credit), credit };
};

const CreditRow = ({ credit, label }) =>
  credit > 0 ? (
    <div className="flex items-baseline justify-between gap-3 text-[14px]">
      <span className="text-emerald-700 font-medium">{label || "Test edit credit"}</span>
      <span className="text-emerald-700 font-semibold tabular-nums">−{formatUsd(credit)}</span>
    </div>
  ) : null;

// Left panel: what's being bought. The billing period can be changed here.
function OrderSummary({ item, plan, pricingOpts, onPeriodChange, submitting }) {
  const isSub = item.type === "subscription";
  const Icon = isSub ? Repeat : PACKAGE_ICONS[item.kind] || Sparkles;
  const { subtotal, discount, credit } = totalsOf(item);
  const description = isSub ? plan?.description || item.description : item.description;

  return (
    <div>
      <div className="flex items-center gap-3">
        <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-gray-950">Order summary</h1>
        <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-gray-200/70 text-[12px] font-medium text-gray-600">1 item</span>
      </div>

      <div className="mt-5 rounded-xl bg-white border border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-4 sm:p-5">
        <div className="flex gap-4">
          <span className="grid place-items-center size-14 sm:size-16 shrink-0 rounded-xl bg-gradient-to-br from-[#48A2FF] to-[#C9E4FF] text-[#0A2540]">
            <Icon className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-[16px] sm:text-[17px] font-semibold text-gray-950 leading-snug">{item.name}</h2>
              <div className="text-right shrink-0">
                {item.discountPercent > 0 && (
                  <p className="text-[12.5px] text-gray-400 line-through tabular-nums">
                    <span className="sr-only">Regular price </span>
                    {formatUsd(item.basePrice)}
                  </p>
                )}
                <p className="text-[17px] sm:text-[18px] font-bold text-gray-950 tabular-nums leading-tight">{formatUsd(item.unitPrice)}</p>
                <p className="text-[12px] text-gray-500">{isSub ? "per month" : "one-time"}</p>
              </div>
            </div>
            {description && <p className="mt-0.5 text-[13px] text-gray-500">{description}</p>}
            {item.discountPercent > 0 && (
              <span className="mt-2 inline-flex items-center h-5 px-2 rounded-md bg-emerald-50 text-[11.5px] font-semibold text-emerald-700">{item.discountPercent}% off</span>
            )}
          </div>
        </div>

        {isSub && (item.periods?.length ?? 3) > 1 && (
          <div className="mt-4">
            <p className="mb-1.5 text-[12.5px] font-medium text-gray-600">Billing period</p>
            <PeriodSwitch planId={item.id} periods={item.periods} activeId={item.periodId} onChange={onPeriodChange} pricingOpts={pricingOpts} disabled={submitting} />
          </div>
        )}

        <div className="mt-4 pt-4 border-t border-gray-100">
          <Includes item={item} />
        </div>
      </div>

      {/* Totals */}
      <div className="mt-4 rounded-xl bg-white border border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-4 sm:p-5 space-y-2.5">
        {isSub && item.months > 1 && <Row label={`${formatUsd(item.unitPrice)} × ${item.months} months`}>{formatUsd(item.unitPrice * item.months)}</Row>}
        <Row label="Subtotal">{formatUsd(subtotal)}</Row>
        {discount > 0 && <Row label={`Discount (${item.discountPercent}% off)`}>−{formatUsd(discount)}</Row>}
        <CreditRow credit={credit} label={item.creditLabel} />
        <Row label="Billing" muted>
          {item.billingCycle}
        </Row>
        <div className="pt-3 mt-1 border-t border-gray-100">
          <Row label="Total" strong>
            {formatUsd(item.total)}
          </Row>
        </div>
      </div>

      <div className="mt-5 rounded-xl bg-white/70 border border-gray-200 px-4 py-3.5">
        <p className="text-[12.5px] font-semibold text-gray-800">About monthly averages</p>
        <p className="mt-1 text-[12.5px] leading-relaxed text-gray-600">{NOTICE}</p>
      </div>
    </div>
  );
}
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

export default function CheckoutClient({ initialPlan, initialPeriod, prices, discountPercent, account = null, conflict: initialConflict = null, credit = 0, creditLabel = "" }) {
  const router = useRouter();
  const pricingOpts = useMemo(() => ({ prices, discountPercent }), [prices, discountPercent]);

  const [period, setPeriod] = useState(initialPeriod);
  // `credit`: $15 off for a signed-in client after an approved test edit (the server checks it again on submit)
  const item = useMemo(() => {
    const it = applyTestCredit(resolveCheckoutItem({ plan: initialPlan, period }, pricingOpts), credit);
    return it?.credit ? { ...it, creditLabel } : it;
  }, [initialPlan, period, pricingOpts, credit, creditLabel]);

  // Signed-in customers: email, and the name and phone we already have, come from their account and can't be edited.
  // A part we don't have yet (e.g. no last name when they signed up with one word) stays editable so they can check out.
  const [values, setValues] = useState(() =>
    account
      ? { firstName: account.firstName, lastName: account.lastName, email: account.email, phone: account.phone, instagram: account.instagram }
      : EMPTY_FORM
  );
  const lockedFields = useMemo(
    () => new Set(account ? ["email", ...["firstName", "lastName", "phone"].filter((name) => account[name])] : []),
    [account]
  );
  const [conflict, setConflict] = useState(initialConflict);
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  // One id per plan + period on this page: a double-click or a retry after a lost response returns the order
  // already saved instead of placing a second one
  const checkoutKeys = useRef({});
  const checkoutKeyFor = (it) => {
    const k = `${it.id}:${it.periodId || ""}`;
    if (!checkoutKeys.current[k] && typeof crypto !== "undefined" && crypto.randomUUID) checkoutKeys.current[k] = crypto.randomUUID();
    return checkoutKeys.current[k];
  };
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
        body: JSON.stringify({ ...values, plan: item.id, period: item.periodId, ar_check: honeypot, elapsed: Date.now() - startedAt.current, checkoutKey: checkoutKeyFor(item) }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        if (data?.errors) setServerErrors(data.errors);
        if (data?.conflict) setConflict(data.conflict);
        throw new Error(data?.error || "Something went wrong. Please try again.");
      }
      // Ads page orders are leads until they are paid (by payment link); other checkouts keep Purchase
      if (item.source === ADS_SOURCE) trackLead((data.item || item)?.total);
      else trackPurchase((data.item || item)?.total);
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

  const shell = (children) => <section className="relative px-4 sm:px-6 lg:px-3 pt-4 sm:pt-6 pb-12 lg:pb-3 lg:pt-0">{children}</section>;

  if (!item) return shell(<div className="pt-2 lg:px-10 lg:pt-16 lg:pb-20"><NoPlanView /></div>);

  const plan = item.type === "subscription" ? PLANS.find((p) => p.id === item.id) : null;
  const isAds = item.source === ADS_SOURCE;
  const backHref = isAds ? `${ADS_PAGE}#pricing` : item.type === "subscription" ? "/pricing" : "/pricing/on-demand#packages";
  const locked = submitting || Boolean(result);
  const { subtotal, discount, credit: creditOff } = totalsOf(item);
  const field = (name) => ({
    id: name,
    name,
    value: values[name],
    onChange,
    onBlur,
    disabled: locked,
    readOnly: lockedFields.has(name),
    title: lockedFields.has(name) ? "From your AfterRender account" : undefined,
    "aria-invalid": Boolean(errorFor(name)) || undefined,
    "aria-describedby": errorFor(name) ? `${name}-error` : undefined,
  });

  return shell(
    <div className="lg:grid lg:grid-cols-2 lg:min-h-[calc(100vh-108px)]">
      {/* Left: order summary */}
      <div className="lg:flex lg:justify-end lg:px-10 xl:px-16 lg:pt-14 lg:pb-16">
        <div className="w-full lg:max-w-[540px]">
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-[13px]">
            <Link href={backHref} aria-label="Back to pricing" className="grid place-items-center size-8 rounded-full border border-gray-200 bg-white text-gray-600 hover:text-gray-950 hover:border-gray-300 transition-colors">
              <X className="w-4 h-4" aria-hidden="true" />
            </Link>
            <span className="h-4 w-px bg-gray-300" aria-hidden="true" />
            <Link href={backHref} className="text-gray-500 hover:text-gray-900 transition-colors">
              {isAds ? "Plans" : item.type === "subscription" ? "Pricing" : "On Demand"}
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
            <span className="font-medium text-gray-950">Checkout</span>
          </nav>

          <OrderSummary item={item} plan={plan} pricingOpts={pricingOpts} onPeriodChange={changePeriod} submitting={submitting} />
        </div>
      </div>

      {/* Right: details + pay */}
      <div className="mt-8 lg:mt-0 lg:bg-ar-surface lg:flex lg:justify-start lg:px-10 xl:px-16 lg:pt-14 lg:pb-16 lg:rounded-[28px] lg:border lg:border-white/[0.06]">
        <form id="checkout-form" onSubmit={onSubmit} noValidate className="relative w-full lg:max-w-[480px] rounded-xl lg:rounded-none bg-white lg:!bg-transparent border border-gray-200 lg:border-0 p-5 sm:p-6 lg:p-0">
          <h2 className="text-[20px] font-bold tracking-tight text-gray-950">Your details</h2>
          <p className="mt-1 text-[13.5px] text-gray-500">
            {account ? "These come from your AfterRender account." : "Add your details and we'll email you an invoice link."}
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field id="firstName" label="First name" required error={errorFor("firstName")}>
              <input {...field("firstName")} type="text" autoComplete="given-name" maxLength={60} className={inputClass(errorFor("firstName"))} />
            </Field>
            <Field id="lastName" label="Last name" required error={errorFor("lastName")}>
              <input {...field("lastName")} type="text" autoComplete="family-name" maxLength={60} className={inputClass(errorFor("lastName"))} />
            </Field>
            <div className="sm:col-span-2">
              <Field id="email" label="Email address" required error={errorFor("email")}>
                <input
                  {...field("email")}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  placeholder="you@company.com"
                  maxLength={200}
                  className={inputClass(errorFor("email"))}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field id="phone" label="Phone number" required error={errorFor("phone")}>
                <input {...field("phone")} type="tel" inputMode="tel" autoComplete="tel" placeholder="+1 555 123 4567" maxLength={30} className={inputClass(errorFor("phone"))} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field id="instagram" label="Instagram handle" optional error={errorFor("instagram")}>
                <div className="relative">
                  <AtSign className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
                  <input
                    {...field("instagram")}
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="yourbrand"
                    maxLength={100}
                    className={`${inputClass(errorFor("instagram"))} pl-9`}
                  />
                </div>
              </Field>
            </div>
          </div>

          {/* Honeypot for bots: hidden from people and screen readers. The name and label are deliberately
              nothing browsers autofill (a field called "company" got autofilled and blocked real orders). */}
          <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
            <label htmlFor="ar_check">Leave this empty</label>
            <input id="ar_check" name="ar_check" type="text" tabIndex={-1} autoComplete="one-time-code" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
          </div>

          <div className="mt-6 pt-5 border-t border-gray-100 space-y-2.5">
            <Row label="Subtotal">{formatUsd(subtotal)}</Row>
            {discount > 0 && <Row label={`Discount (${item.discountPercent}% off)`}>−{formatUsd(discount)}</Row>}
            <CreditRow credit={creditOff} label={item.creditLabel} />
            <Row label="Total" strong>
              {formatUsd(item.total)}
            </Row>
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-[13px] text-red-800">
              {error}
            </p>
          )}

          {conflict ? (
            <div className="mt-5 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-3">
              <p className="text-[13.5px] font-semibold text-amber-900">{conflict.type === "active_plan" ? "You already have this plan" : "This order is already in progress"}</p>
              <p className="mt-1 text-[13px] text-amber-900/85">{conflict.message}</p>
              <Link href="/dashboard/subscriptions" className="mt-3 inline-flex items-center justify-center h-9 px-3.5 rounded-lg bg-gray-950 text-white text-[13px] font-semibold hover:bg-black">
                Go to my dashboard
              </Link>
            </div>
          ) : (
            <>
              <button
                type="submit"
                disabled={!canSubmit || submitting || Boolean(result)}
                aria-describedby={!canSubmit ? "checkout-hint" : undefined}
                className="mt-5 flex items-center justify-center gap-2 w-full h-12 rounded-lg text-[15px] font-bold transition-all duration-200 bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[#0A2540] shadow-none hover:brightness-105 hover:-translate-y-px active:translate-y-0 active:scale-[0.99] disabled:bg-none disabled:bg-gray-200 disabled:text-gray-500 disabled:shadow-none disabled:translate-y-0 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Lock className="w-4 h-4" aria-hidden="true" />}
                {submitting ? "Placing your order…" : `Checkout · ${formatUsd(item.total)}`}
              </button>
              <p id="checkout-hint" className="mt-3 text-center text-[12.5px] text-gray-500">
                {canSubmit || submitting
                  ? "No payment now. We'll email you an invoice link."
                  : missing > 0
                    ? `Fill in ${missing} more required field${missing === 1 ? "" : "s"} to continue.`
                    : "Fix the highlighted fields to continue."}
              </p>
            </>
          )}
        </form>
      </div>

      {result && <SuccessModal result={result} />}
    </div>
  );
}
