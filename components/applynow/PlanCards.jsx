"use client";

import { useState } from "react";
import Link from "next/link";
import { CALENDLY_URL, btnGhost, btnPrimary } from "@/components/home/ui";
import { trackInitiateCheckout } from "@/app/lib/metaPixel";
import { PLANS } from "./data";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

// Plan cards: packs and monthly go to checkout (prices are set again on the server), Dedicated books a call.
function PlanCard({ plan }) {
  const pillGroup = usePillGroup();
  const modeIds = Object.keys(plan.modes);
  // Starts on "1 video" where the plan sells one (Standard, Premium); Dedicated Editor is monthly only
  const [mode, setMode] = useState(plan.modes.single ? "single" : "monthly");
  const m = plan.modes[mode];
  const featured = plan.popular;
  const btn = `${featured ? btnPrimary : btnGhost} mt-7 w-full`;

  return (
    <li
      className={`flex flex-col rounded-[28px] border px-6 pb-8 pt-8 sm:rounded-[36px] sm:px-[34px] sm:pb-[46px] sm:pt-[38px] ${
        featured
          ? "border-white/45 bg-[linear-gradient(180deg,#7a4565_0%,#4b2840_46%,#2a1424_100%)]"
          : "border-white/20 bg-[#151117]"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-[26px] font-light tracking-[-0.03em] sm:text-[29px]">{plan.name}</h3>
        {featured && (
          <span className="mt-1 inline-flex h-[30px] shrink-0 items-center rounded-full border border-white/70 px-3 text-[13px]">Most Popular</span>
        )}
      </div>
      <p className="mt-3 min-h-[48px] text-[16px] font-light leading-[1.5] text-white/75">{plan.text}</p>

      <div
        role="radiogroup"
        aria-label={`${plan.name} billing`}
        className="mt-7 flex h-[52px] rounded-full border border-white/35 p-1"
      >
        {modeIds.map((id) => {
          const on = id === mode;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setMode(id)}
              className={`relative isolate flex-1 cursor-pointer rounded-full text-[14.5px] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white ${
                on ? "font-medium text-[#0b0710]" : "text-white/85 hover:text-white"
              }`}
            >
              {on && <ActivePill layoutId={pillGroup} className="absolute inset-0 -z-10 rounded-full bg-white" />}
              {plan.modes[id].label}
            </button>
          );
        })}
      </div>

      <p className="mt-9 flex items-baseline gap-1" aria-live="polite">
        <span className="text-[54px] font-light leading-none tracking-[-0.055em] sm:text-[62px]">{m.price}</span>
        <span className="text-[17px] text-white/75">{m.unit}</span>
      </p>
      <p className="mt-4 text-[14.5px] text-white/70">{m.note}</p>

      {plan.call ? (
        <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className={btn}>
          {m.cta}
        </a>
      ) : (
        <Link href={m.href} onClick={trackInitiateCheckout} className={btn}>
          {m.cta}
        </Link>
      )}

      <ul className="mt-8">
        {plan.features.map((f, i) => (
          <li key={f} className={`py-3 text-[15.5px] leading-[1.45] text-white/90 ${i < plan.features.length - 1 ? "border-b border-white/15" : ""}`}>
            {f}
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function PlanCards() {
  return (
    <ul className="grid gap-5 lg:grid-cols-3 lg:gap-[18px]">
      {PLANS.map((p) => (
        <PlanCard key={p.id} plan={p} />
      ))}
    </ul>
  );
}
