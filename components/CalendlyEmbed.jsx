"use client";

import React, { useEffect, useRef, useState } from "react";
import { SITE_URL } from "@/app/lib/seo";

// Calendly booking as a plain iframe. Unlike Calendly's widget.js (which fills the div once when the script
// loads), an iframe is part of the markup, so it survives client-side navigation and re-renders.
// Calendly posts its content height ("calendly.page_height") to the embedding page; the iframe grows to fit,
// so the form never shows its own scrollbar. Until the first message it uses a generous fallback height.
export default function CalendlyEmbed({ url, title = "Book a call with AfterRender", className = "", onLoad }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(null);
  const src = `${url}${url.includes("?") ? "&" : "?"}embed_type=Inline&embed_domain=${new URL(SITE_URL).host}`;

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== "https://calendly.com" || e.source !== ref.current?.contentWindow) return;
      if (e.data?.event !== "calendly.page_height") return;
      const h = parseInt(e.data.payload?.height, 10);
      if (Number.isFinite(h) && h > 300) setHeight(h);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      loading="lazy"
      onLoad={onLoad}
      className={`block w-full border-0 transition-[height] duration-300 ${height ? "" : className}`}
      style={{ minWidth: "300px", ...(height ? { height: `${height}px` } : null) }}
    />
  );
}
