"use client";

// Site-wide video rules, for every <video> on the page (no changes needed in each player):
// - Only one video plays at a time: starting one pauses all the others. Silent decorative videos marked
//   data-ambient (e.g. the reel wall behind the login form) are left out both ways.
// - A video removed from the page (closed modal, switched card, unmounted player) releases its source,
//   so the browser stops downloading it right away instead of whenever it gets garbage collected.
// - Media protection mode (admin setting, or NEXT_PUBLIC_MEDIA_PROTECTION=on): any Cloudinary video that
//   starts loading is stopped and its source released, and a short note explains why.
// It also loads the runtime media settings once the page is idle, so players have them before a click.
import { useEffect, useState } from "react";
import { MEDIA_PAUSED_MESSAGE } from "@/app/lib/mediaPolicy";
import { MEDIA_BLOCKED_EVENT, getMediaSettingsSnapshot, loadMediaSettings } from "@/app/lib/mediaSettingsClient";

const release = (video) => {
  try {
    video.pause();
    if (video.getAttribute("src") || video.querySelector("source")) {
      video.querySelectorAll("source").forEach((s) => s.remove());
      video.removeAttribute("src");
      video.load(); // aborts the pending request
    }
  } catch {
    // already detached / not a media element
  }
};

export default function MediaGuard() {
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    const onPlay = (e) => {
      const current = e.target;
      if (!(current instanceof HTMLMediaElement) || current.hasAttribute("data-ambient")) return;
      for (const v of document.querySelectorAll("video, audio")) if (v !== current && !v.paused && !v.hasAttribute("data-ambient")) v.pause();
    };
    const onLoadStart = (e) => {
      if (!getMediaSettingsSnapshot().protection || !(e.target instanceof HTMLVideoElement)) return;
      // Videos served by the site itself (e.g. the homepage showreel) use no Cloudinary bandwidth
      if (!(e.target.currentSrc || e.target.getAttribute("src") || "").includes("res.cloudinary.com")) return;
      release(e.target);
      setNotice(true);
    };
    const onBlocked = () => setNotice(true);
    document.addEventListener("play", onPlay, true);
    document.addEventListener("loadstart", onLoadStart, true);
    window.addEventListener(MEDIA_BLOCKED_EVENT, onBlocked);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.removedNodes) {
          // Moved nodes (keyed list reorders) are removed and re-added: still connected, keep them
          if (node.nodeType !== 1 || node.isConnected) continue;
          if (node.tagName === "VIDEO") release(node);
          else if (node.querySelectorAll) node.querySelectorAll("video").forEach(release);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Settings are tiny and cached; fetch them when the browser is idle
    const idle = window.requestIdleCallback ? window.requestIdleCallback(() => loadMediaSettings(), { timeout: 3000 }) : setTimeout(loadMediaSettings, 1500);

    return () => {
      document.removeEventListener("play", onPlay, true);
      document.removeEventListener("loadstart", onLoadStart, true);
      window.removeEventListener(MEDIA_BLOCKED_EVENT, onBlocked);
      observer.disconnect();
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(false), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  if (!notice) return null;
  return (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[120] max-w-[90vw] rounded-full bg-[#111111] px-4 py-2.5 text-center text-[13px] font-medium text-white shadow-lg"
    >
      {MEDIA_PAUSED_MESSAGE}
    </div>
  );
}
