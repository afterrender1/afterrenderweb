"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const noop = () => () => {};

// Video player overlay for the homepage (showreel, work samples, client videos).
// `portrait` sizes the frame for 9:16 videos, otherwise 16:9.
export default function Lightbox({ open, onClose, title, subtitle, portrait = false, children }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const closeRef = useRef(null);
  // Latest onClose without re-running the open/close effect (callers pass inline functions)
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prev = [html.style.overflow, document.body.style.overflow];
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const returnTo = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onCloseRef.current();
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = prev[0];
      document.body.style.overflow = prev[1];
      window.removeEventListener("keydown", onKey);
      if (returnTo instanceof HTMLElement) returnTo.focus({ preventScroll: true });
    };
  }, [open]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || "Video"}
      className="ar-site fixed inset-0 z-[9999] flex items-center justify-center bg-[#07040a]/85 p-4 backdrop-blur-md animate-modal-backdrop-in sm:p-8"
      onClick={onClose}
    >
      <div
        className={`relative w-full animate-modal-card-in ${portrait ? "max-w-[min(420px,calc((100dvh-140px)*9/16))]" : "max-w-[min(1180px,calc((100dvh-140px)*16/9))]"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-end justify-between gap-4">
          <div className="min-w-0">
            {title && <p className="truncate text-[17px] font-semibold tracking-[-0.01em]">{title}</p>}
            {subtitle && <p className="truncate text-[14px] text-white/60">{subtitle}</p>}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close video"
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
          >
            <X size={20} strokeWidth={1.75} />
          </button>
        </div>
        <div className={`overflow-hidden rounded-[22px] border border-white/15 bg-black ${portrait ? "aspect-[9/16]" : "aspect-video"}`}>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

// YouTube watch/shorts/youtu.be link → autoplaying embed URL
export function youTubeEmbed(url) {
  const id = String(url || "").match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/))([a-zA-Z0-9_-]{11})/)?.[1];
  return id ? `https://www.youtube.com/embed/${id}?autoplay=1&rel=0` : null;
}

export const isYouTube = (url) => /youtube\.com|youtu\.be/.test(String(url || ""));
