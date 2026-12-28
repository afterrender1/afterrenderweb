"use client";

import { useEffect, useId, useState } from "react";
import DarkCalendly from "@/components/home/DarkCalendly";
import { OPEN_CONTACT_EVENT } from "@/components/home/contact";
import { CALENDLY_URL, Spark, btnPrimary } from "@/components/home/ui";
import { TEST_EDIT } from "@/app/lib/testEdit";
import { CONTACT_EMAIL } from "./data";

const field =
  "mt-2 w-full border-0 border-b border-white/35 bg-transparent px-0 pb-3 pt-1 text-[17px] text-white outline-none transition-colors placeholder:text-white/45 hover:border-white/60 focus:border-white";

// The card in "Send one clip": order the $15 video by email, or book the free strategy call.
// Every "Book my free strategy call" button (and the navbar's "Book a call") opens the call tab.
export default function StartPanel() {
  const uid = useId();
  const [tab, setTab] = useState("start");
  const [form, setForm] = useState({ name: "", email: "", link: "" });

  useEffect(() => {
    const openCall = () => setTab("call");
    if (window.location.hash === "#contact") openCall();
    window.addEventListener(OPEN_CONTACT_EVENT, openCall);
    return () => window.removeEventListener(OPEN_CONTACT_EVENT, openCall);
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    const subject = `$${TEST_EDIT.price} video order`;
    const body = [
      `Hi AfterRender, I'd like my $${TEST_EDIT.price} video.`,
      "",
      `Name: ${form.name.trim()}`,
      `Email: ${form.email.trim()}`,
      `Clip: ${form.link.trim() || "I'll send it later"}`,
    ].join("\n");
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const tabs = [
    { id: "start", label: "Start now" },
    { id: "call", label: "Free strategy call" },
  ];

  return (
    <div className="rounded-[28px] border border-white/25 bg-[linear-gradient(180deg,#24121e_0%,#2e1828_100%)] px-5 py-6 sm:rounded-[40px] sm:px-[44px] sm:py-[44px]">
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
              className={`flex-1 cursor-pointer rounded-full text-[14.5px] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white ${
                on ? "bg-white font-medium text-[#0b0710]" : "text-white/90 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "start" ? (
        <form
          id={`${uid}-panel-start`}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-start`}
          onSubmit={submit}
          className="mt-8"
        >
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
              <input required autoComplete="name" value={form.name} onChange={set("name")} className={field} />
            </label>
            <label className="block text-[15px]">
              Email
              <input required type="email" autoComplete="email" value={form.email} onChange={set("email")} className={field} />
            </label>
          </div>
          <label className="mt-7 block text-[15px]">
            Link to your clip <span className="text-white/65">(optional, you can send it later)</span>
            <input type="url" inputMode="url" value={form.link} onChange={set("link")} placeholder="Google Drive, Dropbox or WeTransfer" className={field} />
          </label>

          <button type="submit" className={`${btnPrimary} mt-8 w-full`}>
            Get my ${TEST_EDIT.price} video
            <Spark />
          </button>
          <p className="mt-5 text-[14px] leading-[1.55] text-white/65">
            This opens your email app with the order filled in. Press send and we&apos;ll reply with the next step.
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
