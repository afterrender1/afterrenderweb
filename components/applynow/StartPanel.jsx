"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import DarkCalendly from "@/components/home/DarkCalendly";
import { OPEN_CONTACT_EVENT } from "@/components/home/contact";
import { CALENDLY_URL, Spark, btnGhost, btnPrimary } from "@/components/home/ui";
import { TEST_EDIT } from "@/app/lib/testEdit";
import { trackLead } from "@/app/lib/metaPixel";
import { BOX_ID, OPEN_BOX_EVENT } from "./BoxLink";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

const field =
  "mt-2 w-full border-0 border-b border-white/35 bg-transparent px-0 pb-3 pt-1 text-[17px] text-white outline-none transition-colors placeholder:text-white/45 hover:border-white/60 focus:border-white";

const isLink = (value) => /^https?:\/\/\S+\.\S+/i.test(value.trim());

// After the order: what happens next (payment link by email, then a login with this same email)
function Placed({ result }) {
  const pending = result.status === "pending";
  return (
    <div role="status" className="mt-8 border-t border-white/20 pt-7">
      <p className="text-[24px] font-light tracking-[-0.03em] sm:text-[28px]">{pending ? "You've already ordered" : "Order received"}</p>
      <p className="mt-3 text-[16px] leading-[1.55] text-white/80">
        {pending
          ? `Your $${TEST_EDIT.price} video is waiting for payment. We're emailing the payment link to ${result.email}.`
          : `We'll email a secure payment link to ${result.email}. Nothing is charged until you pay it.`}
      </p>
      <ol className="mt-7 border-t border-white/20">
        {[
          "Pay the link we email you",
          result.signedIn ? "Your order is already in your dashboard" : "Create your login with this same email",
          "Add your clip and a short brief: your 24 hours start",
        ].map((step, i) => (
          <li key={step} className="flex gap-4 border-b border-white/20 py-3.5 text-[15.5px] text-white/90">
            <span className="tabular-nums text-white/55">0{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <Link
        href={result.signedIn ? "/dashboard/test-edit" : `/signup?email=${encodeURIComponent(result.email)}`}
        className={`${btnGhost} mt-8 w-full`}
      >
        {result.signedIn ? "Open my dashboard" : "Create my login"}
      </Link>
    </div>
  );
}

// The card in "Send one clip": order the $15 video (no login needed), or book the free strategy call.
// Every "Book my free strategy call" button (and the navbar's "Book a call") opens the call tab, and every
// "Get my $15 video" button on the page opens the order tab.
export default function StartPanel() {
  const pillGroup = usePillGroup();
  const uid = useId();
  const [tab, setTab] = useState("start");
  const [form, setForm] = useState({ name: "", email: "", link: "", ar_check: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  // One id per order attempt: a retry (double click, lost response) is the same order. Plus when the form was shown
  const attempt = useRef({ key: "", shownAt: 0 });
  // Set synchronously: a fast double click can't send a second request before the button re-renders disabled
  const sending = useRef(false);

  useEffect(() => {
    attempt.current.shownAt = Date.now();
    const openCall = () => setTab("call");
    const openBox = () => setTab("start");
    if (window.location.hash === "#contact") openCall();
    window.addEventListener(OPEN_CONTACT_EVENT, openCall);
    window.addEventListener(OPEN_BOX_EVENT, openBox);
    return () => {
      window.removeEventListener(OPEN_CONTACT_EVENT, openCall);
      window.removeEventListener(OPEN_BOX_EVENT, openBox);
    };
  }, []);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    // A changed order is a new attempt
    attempt.current.key = "";
  };
  const submit = async (e) => {
    e.preventDefault();
    if (loading || sending.current) return;
    const next = {};
    if (!form.name.trim()) next.name = "Enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Enter a valid email address.";
    if (form.link.trim() && !isLink(form.link)) next.link = "Paste a full link, starting with https://";
    setErrors(next);
    setError("");
    if (Object.keys(next).length) return;
    if (!attempt.current.key) attempt.current.key = crypto.randomUUID();
    setLoading(true);
    sending.current = true;
    try {
      const res = await fetch("/api/apply/test-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          footageLink: form.link,
          ar_check: form.ar_check,
          checkoutKey: attempt.current.key,
          elapsed: Date.now() - attempt.current.shownAt,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) throw new Error(data?.error || "We couldn't place your order. Please try again.");
      if (data.status === "created") trackLead(TEST_EDIT.price);
      setResult(data);
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "We couldn't reach the server. Check your connection and try again." : err.message);
    } finally {
      sending.current = false;
      setLoading(false);
    }
  };
  const errorText = (k) =>
    errors[k] && (
      <span id={`${uid}-${k}-error`} className="mt-2 block text-[13.5px] text-ar-coral">
        {errors[k]}
      </span>
    );
  const aria = (k) => ({ "aria-invalid": Boolean(errors[k]) || undefined, "aria-describedby": errors[k] ? `${uid}-${k}-error` : undefined });

  const tabs = [
    { id: "start", label: "Start now" },
    { id: "call", label: "Free strategy call" },
  ];

  return (
    <div id={BOX_ID} className="scroll-mt-6 rounded-[28px] border border-white/25 bg-[linear-gradient(180deg,#24121e_0%,#2e1828_100%)] px-5 py-6 sm:rounded-[40px] sm:px-[44px] sm:py-[44px]">
      <div role="tablist" aria-label="How do you want to start?" className="flex h-[52px] rounded-full border border-white/35 p-1">
        {tabs.map((t) => {
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              id={`${uid}-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`${uid}-panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`relative isolate flex-1 cursor-pointer rounded-full text-[14.5px] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white ${
                on ? "font-medium text-[#0b0710]" : "text-white/90 hover:text-white"
              }`}
            >
              {on && <ActivePill layoutId={pillGroup} className="absolute inset-0 -z-10 rounded-full bg-white" />}
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "start" && result ? (
        <div id={`${uid}-panel-start`} role="tabpanel" aria-labelledby={`${uid}-tab-start`}>
          <Placed result={result} />
        </div>
      ) : tab === "start" ? (
        <form
          id={`${uid}-panel-start`}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-start`}
          onSubmit={submit}
          noValidate
          className="mt-8"
        >
          {/* Left empty by people; bots fill it */}
          <input type="text" name="ar_check" value={form.ar_check} onChange={set("ar_check")} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <div className="flex items-center justify-between gap-4 border-y border-white/20 py-6">
            <div>
              <p className="text-[17px] font-semibold">Premium demo video</p>
              <p className="mt-1 text-[15px] text-white/80">One video, one time</p>
            </div>
            <p className="text-[38px] font-light tracking-[-0.04em] sm:text-[44px]">${TEST_EDIT.price}</p>
          </div>

          <div className="mt-7 grid gap-7 sm:grid-cols-2 sm:gap-5">
            <label className="block text-[15px]">
              Name
              <input required autoComplete="name" value={form.name} onChange={set("name")} disabled={loading} className={field} {...aria("name")} />
              {errorText("name")}
            </label>
            <label className="block text-[15px]">
              Email
              <input required type="email" autoComplete="email" value={form.email} onChange={set("email")} disabled={loading} className={field} {...aria("email")} />
              {errorText("email")}
            </label>
          </div>
          <label className="mt-7 block text-[15px]">
            Link to your clip <span className="text-white/65">(optional, you can send it later)</span>
            <input type="url" inputMode="url" value={form.link} onChange={set("link")} disabled={loading} placeholder="Google Drive, Dropbox or WeTransfer" className={field} {...aria("link")} />
            {errorText("link")}
          </label>

          {error && (
            <p role="alert" className="mt-7 rounded-[16px] border border-ar-coral/40 bg-ar-coral/10 px-4 py-3 text-[14.5px] text-white">
              {error}
            </p>
          )}
          <button type="submit" disabled={loading} aria-busy={loading || undefined} className={`${btnPrimary} mt-8 w-full disabled:opacity-70`}>
            {loading ? "Placing your order…" : <>Get my ${TEST_EDIT.price} video</>}
            {!loading && <Spark />}
          </button>
          <p className="mt-5 text-[14px] leading-[1.55] text-white/65">
            Nothing is charged now: we email you a secure payment link. One ${TEST_EDIT.price} video per client.
          </p>
        </form>
      ) : (
        <div id={`${uid}-panel-call`} role="tabpanel" aria-labelledby={`${uid}-tab-call`} className="mt-8">
          <DarkCalendly
            url={`${CALENDLY_URL}?hide_landing_page_details=1&hide_gdpr_banner=1`}
            title="Book a free strategy call with AfterRender"
            className="h-[1000px] sm:h-[700px]"
          />
        </div>
      )}
    </div>
  );
}
