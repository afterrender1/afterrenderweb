"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Loader2 } from "lucide-react";
import CalendlyEmbed from "@/components/CalendlyEmbed";

// Calendly embed on a dark panel, for pages that show the booking calendar inline (same treatment as the
// homepage's contact calendar). Calendly only themes its page on paid plans, so its light page is turned
// dark here (invert + hue-rotate keeps its blues blue); it stays hidden behind a loader until Calendly has
// really drawn, and offers a direct link if it is still loading after a while.
export default function DarkCalendly({ url, title = "Book a call with AfterRender", className = "" }) {
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (loaded) return;
    const t = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(t);
  }, [loaded]);

  return (
    <div className="relative overflow-hidden rounded-[24px] border border-white/10 bg-ar-surface">
      {!loaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-[14.5px] text-white/60">
          <span className="inline-flex items-center gap-2.5">
            <Loader2 size={18} className="animate-spin" />
            Loading the calendar…
          </span>
          {slow && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-ar-coral underline-offset-4 hover:underline"
            >
              Open the calendar in a new tab
              <ArrowUpRight size={16} strokeWidth={2} />
            </a>
          )}
        </div>
      )}
      <div className={`[filter:invert(0.93)_hue-rotate(180deg)] transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}>
        <CalendlyEmbed
          url={url}
          title={title}
          onReady={() => setLoaded(true)}
          // Backup in case the "ready" message never arrives: show the frame anyway
          onLoad={() => setTimeout(() => setLoaded(true), 6000)}
          className={className}
        />
      </div>
    </div>
  );
}
