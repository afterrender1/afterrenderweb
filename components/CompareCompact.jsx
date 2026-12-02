"use client";

import React, { useState } from "react";
import { Check, ChevronDown, Minus } from "lucide-react";
import { PLANS } from "./PricingHero";
import { TEXT_ROWS, CHECK_ROWS } from "./PricingCompare";

// Compact plan comparison (same data as /pricing → Compare plans). The essentials show up to "Revisions";
// "See all features" expands the rest.
// md+: all three plans side by side. Phones: one plan at a time via tabs.
// Same column widths in both tables so the rows stay aligned (on phones only the active plan's column exists)
function Cols({ active }) {
  return (
    <colgroup>
      <col />
      {PLANS.map(({ id }) => (
        <col key={id} className={`${id === active ? "" : "max-md:hidden"} md:w-[22%]`} />
      ))}
    </colgroup>
  );
}

export default function CompareCompact() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("plus");

  // On phones only the chosen plan's column shows
  const col = (id) => `${id === active ? "table-cell" : "hidden"} md:table-cell px-3 py-2.5 text-center align-middle`;

  const rowHead = "px-5 sm:px-6 py-2.5 text-left font-medium text-gray-700";

  return (
    <section className="px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24">
      <div className="mx-auto max-w-[960px] rounded-2xl bg-white border border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-gray-100">
          <h2 className="text-[16px] sm:text-[17px] font-semibold text-gray-950">Compare plans</h2>
          <p className="text-[13px] text-gray-500">Basic, Plus and Ultra side by side</p>
        </div>

        {/* Phones: pick a plan */}
        <div role="tablist" aria-label="Choose a plan" className="md:hidden flex border-b border-gray-200 px-2">
          {PLANS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active === id}
              onClick={() => setActive(id)}
              className={`flex-1 -mb-px py-2.5 text-[14px] border-b-2 transition-colors cursor-pointer ${
                active === id ? "border-[#48A2FF] font-semibold text-gray-950" : "border-transparent text-gray-500"
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        {/* Always visible: the essentials, up to Revisions */}
        <table className="w-full table-fixed text-[13px]">
          <Cols active={active} />
          <thead className="hidden md:table-header-group">
            <tr className="border-b border-gray-200 bg-gray-50/60">
              <th className="px-5 sm:px-6 py-3 text-left font-medium text-gray-500">Feature</th>
              {PLANS.map(({ id, name, featured }) => (
                <th key={id} className="px-3 py-3 text-center font-semibold text-gray-950">
                  {name}
                  {featured && (
                    <span className="ml-1.5 align-middle inline-flex items-center h-5 px-1.5 rounded-md bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[10px] font-bold text-[#0A2540]">Popular</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {TEXT_ROWS.map((row) => (
              <tr key={row.label}>
                <th scope="row" className={rowHead}>
                  {row.label}
                </th>
                {PLANS.map(({ id }, i) => (
                  <td key={id} className={col(id)}>
                    <span className="text-gray-900">{row.values[i].text}</span>
                    {row.values[i].note && <span className="block text-[11.5px] text-gray-500">{row.values[i].note}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {/* Expands from here: every included feature */}
        <div
          id="compare-compact"
          inert={!open}
          className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <table className="w-full table-fixed text-[13px] border-t border-gray-100">
              <Cols active={active} />
              <tbody className="divide-y divide-gray-100">
                {CHECK_ROWS.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className={rowHead}>
                      {row.label}
                      {row.note && <span className="ml-1.5 text-[11.5px] font-normal text-gray-400">{row.note}</span>}
                    </th>
                    {PLANS.map(({ id }) => (
                      <td key={id} className={col(id)}>
                        {row.plans.includes(id) ? (
                          <>
                            <Check className="inline w-4 h-4 text-[#2B8CF2]" strokeWidth={2.75} aria-hidden="true" />
                            <span className="sr-only">Included</span>
                          </>
                        ) : (
                          <>
                            <Minus className="inline w-4 h-4 text-gray-300" aria-hidden="true" />
                            <span className="sr-only">Not included</span>
                          </>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border-t border-gray-100 p-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="compare-compact"
            className="flex w-full items-center justify-center gap-1.5 h-10 rounded-lg text-[13.5px] font-semibold text-gray-700 hover:text-gray-950 hover:bg-gray-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#48A2FF]/40"
          >
            {open ? "Show less" : `See all ${CHECK_ROWS.length} features`}
            <ChevronDown className={`w-4 h-4 transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
