"use client";

import { useState } from "react";
import Link from "next/link";
import { PLANS, TEXT_ROWS, CHECK_ROWS } from "@/app/lib/planDetails";
import { checkoutHref } from "@/app/lib/checkout";
import { trackInitiateCheckout } from "@/app/lib/metaPixel";
import { Container, Heading } from "@/components/home/ui";
import { ActivePill, usePillGroup } from "@/components/ui/motion";

const FEATURED = "plus";

const deliveryLines = (rows) =>
  rows.map(({ label, time, batch }) => `${label}: ${time.toLowerCase()}${batch ? ` (${batch.toLowerCase()})` : ""}`);

// Every row from the same plan data as the old comparison table: output, delivery times, then features
const ROWS = [
  {
    label: "Videos per month",
    values: PLANS.map(({ output: [s, l] }) => ({ text: `${s.count} short-form`, note: `or ${l.count} long-form` })),
  },
  { label: "Standard edits", note: "Delivery", values: PLANS.map((p) => ({ lines: deliveryLines(p.standard) })) },
  { label: "Complex / animated edits", note: "Delivery", values: PLANS.map((p) => ({ lines: deliveryLines(p.complex) })) },
  ...TEXT_ROWS.map(({ label, values }) => ({ label, values })),
  ...CHECK_ROWS.map(({ label, note, plans }) => ({
    label,
    note,
    values: PLANS.map(({ id }) => ({ included: plans.includes(id) })),
  })),
];

function Value({ v }) {
  if (v.lines) {
    return (
      <ul className="space-y-1">
        {v.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    );
  }
  if ("included" in v) {
    return v.included ? (
      "Included"
    ) : (
      <>
        <span aria-hidden="true">—</span>
        <span className="sr-only">Not included</span>
      </>
    );
  }
  return (
    <>
      {v.text}
      {v.note && <span className="block text-[14px] font-light opacity-70">{v.note}</span>}
    </>
  );
}

// Cell for a plan column: every column from md up, on phones only the plan picked in the tabs.
// The featured (Plus) column sits on a tinted panel, like the reference.
const planCell = (id, active, extra = "") =>
  `${id === active ? "table-cell" : "hidden"} md:table-cell align-top px-4 lg:px-6 ${
    id === FEATURED ? "bg-[#2a1a26] font-medium text-white" : "text-white/70"
  } ${extra}`;

export default function ComparePlans() {
  const pillGroup = usePillGroup();
  const [active, setActive] = useState(FEATURED);

  return (
    <section id="compare-plans" aria-labelledby="compare-title" className="scroll-mt-6 pt-24 lg:pt-[120px]">
      <Container>
        <Heading id="compare-title" light="Compare" bold="Every Plan." className="ar-reveal" />

        {/* Phones: one plan at a time */}
        <div role="tablist" aria-label="Choose a plan to compare" className="mt-10 grid grid-cols-3 rounded-full border border-white/30 p-1 md:hidden">
          {PLANS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active === id}
              onClick={() => setActive(id)}
              className={`relative isolate h-10 cursor-pointer rounded-full text-[14.5px] transition-[background-color,color] duration-300 ${
                active === id ? "font-medium text-[#0b0710]" : "text-white/85"
              }`}
            >
              {active === id && <ActivePill layoutId={pillGroup} className="absolute inset-0 -z-10 rounded-full bg-white" />}
              {name}
            </button>
          ))}
        </div>

        <div className="ar-reveal mt-8 lg:mt-[60px]">
          <table className="w-full border-separate border-spacing-0 text-left text-[15px] leading-snug sm:text-[16px]">
            <caption className="sr-only">AfterRender plan comparison: monthly output, delivery times and features</caption>
            <colgroup>
              <col className="w-[44%] md:w-[25%] lg:w-[31.5%]" />
              {PLANS.map(({ id }) => (
                <col key={id} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="border-b border-white/20 py-6 pr-4">
                  <span className="sr-only">Feature</span>
                </th>
                {PLANS.map(({ id, name }) => (
                  <th
                    key={id}
                    scope="col"
                    className={`${planCell(id, active, "border-b border-white/20 py-6 font-semibold text-white")} ${id === FEATURED ? "rounded-t-[24px]" : ""}`}
                  >
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map(({ label, note, values }) => (
                <tr key={label}>
                  <th scope="row" className="border-b border-white/10 py-[19px] pr-4 align-top font-normal text-white/90">
                    {label}
                    {note && <span className="block text-[14px] font-light text-white/50">{note}</span>}
                  </th>
                  {PLANS.map(({ id }, j) => (
                    <td key={id} className={planCell(id, active, "border-b border-white/10 py-[19px]")}>
                      <Value v={values[j]} />
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="py-6" />
                {PLANS.map(({ id, name }) => (
                  <td key={id} className={planCell(id, active, `py-6 ${id === FEATURED ? "rounded-b-[24px]" : ""}`)}>
                    <Link
                      href={checkoutHref(id, "monthly")}
                      onClick={trackInitiateCheckout}
                      className={`inline-flex h-[50px] items-center justify-center whitespace-nowrap rounded-full px-6 text-[15.5px] font-medium transition-[background-color,border-color] duration-300 ${
                        id === FEATURED
                          ? "bg-white text-[#0b0710] hover:bg-[#f3eef2]"
                          : "border border-white/40 text-white hover:border-white/80 hover:bg-white/[0.06]"
                      }`}
                    >
                      Get {name}
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          <p className="mt-6 max-w-[760px] text-[14.5px] font-light leading-[1.6] text-white/55">
            Delivery times are estimates, on a rolling basis: your team works on one delivery at a time. Once it&apos;s completed, we
            move to the next.
          </p>
        </div>
      </Container>
    </section>
  );
}
