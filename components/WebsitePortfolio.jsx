"use client";

import React, { useCallback, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ExternalLink } from "lucide-react";
import { cloudinaryImage, cloudinarySrcSet } from "@/app/lib/cloudinaryUrl";
import { Container, Heading } from "@/components/home/ui";
import PortfolioDetailsModal, { hostnameOf } from "./PortfolioDetailsModal";

// The card holds two actions (visit site, read about), so it's a div with separate links/buttons
const PortfolioCard = ({ item, onReadAbout }) => (
  <li className="ar-reveal group flex flex-col overflow-hidden rounded-[28px] border border-white/15 bg-ar-surface transition-[border-color] duration-300 hover:border-white/30">
    {/* Screenshot */}
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Visit ${item.name} website`}
      className="relative m-2 mb-0 block aspect-[16/10] overflow-hidden rounded-[20px] bg-[#120a12] outline-none focus-visible:ring-2 focus-visible:ring-white/60"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={cloudinaryImage(item.image, { width: 1100 })}
        srcSet={cloudinarySrcSet(item.image, [600, 900, 1200])}
        sizes="(min-width: 1024px) 600px, 92vw"
        alt={`${item.name} website`}
        loading="lazy"
        draggable={false}
        // Tall full-page screenshots slowly scroll to the bottom on hover
        className="h-full w-full object-cover object-top transition-[object-position] duration-[3200ms] ease-in-out group-hover:object-bottom"
      />
    </a>

    {/* Details */}
    <div className="flex flex-1 flex-col px-6 pb-6 pt-5">
      <h3 className="truncate text-[22px] font-light tracking-[-0.03em]">{item.name}</h3>
      <p className="mt-1 truncate text-[14px] text-white/55">{hostnameOf(item.url)}</p>
      <div className="mt-5 flex items-center gap-2">
        {item.tabs?.length > 0 && (
          <button
            type="button"
            onClick={() => onReadAbout(item)}
            className="h-11 min-w-0 flex-1 cursor-pointer rounded-full border border-white/35 px-4 text-[14px] font-medium transition-[background-color,border-color] duration-300 hover:border-white/70 hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-white"
          >
            <span className="block truncate">Read about {item.name}</span>
          </button>
        )}
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-5 text-[14px] font-semibold text-[#0b0710] transition-colors duration-300 hover:bg-[#f3eef2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            item.tabs?.length > 0 ? "" : "flex-1"
          }`}
        >
          Visit site
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
    </div>
  </li>
);

// /website portfolio on the 2026 design: a plain grid of the admin-managed sites, each with its details modal
const PortfolioGrid = ({ items }) => {
  const [openItem, setOpenItem] = useState(null);
  const closeModal = useCallback(() => setOpenItem(null), []);

  return (
    <section aria-labelledby="web-portfolio-title" className="pt-28 lg:pt-[150px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Heading id="web-portfolio-title" light="Websites We've" bold="Brought To Life." />
            <p className="mt-5 text-[17px] font-light text-white/70">Real sites for real businesses. Click any project to see it live.</p>
          </div>
          <p className="text-[15px] tabular-nums text-white/55 lg:mb-3">{String(items.length).padStart(2, "0")} projects</p>
        </div>
        <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:mt-[56px] lg:gap-5">
          {items.map((item) => (
            <PortfolioCard key={item.id} item={item} onReadAbout={setOpenItem} />
          ))}
        </ul>
      </Container>

      <AnimatePresence>
        {openItem && <PortfolioDetailsModal key={openItem.id} item={openItem} onClose={closeModal} fontClass="" />}
      </AnimatePresence>
    </section>
  );
};

const WebsitePortfolio = ({ items = [] }) => (items.length ? <PortfolioGrid items={items} /> : null);

export default WebsitePortfolio;
