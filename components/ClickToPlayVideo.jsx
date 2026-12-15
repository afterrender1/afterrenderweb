"use client";

// Click-to-play video: a static thumbnail with a play button. The video file is not requested (no
// <video>, no src, no preload) until the visitor clicks play. Then the player mounts with its controls
// and plays. Unmounting releases the source (see MediaGuard for the site-wide rules: one video at a
// time, sources released when a player is removed, media protection mode).
import React, { useCallback, useRef, useState } from "react";
import Image from "next/image";
import { AlertCircle, Loader2, Play, RotateCcw } from "lucide-react";
import { cloudinaryPlaybackUrl, isCloudinaryUrl } from "@/app/lib/cloudinaryUrl";
import { MEDIA_PAUSED_MESSAGE } from "@/app/lib/mediaPolicy";
import { loadMediaSettings } from "@/app/lib/mediaSettingsClient";

// `src`: one URL, or { desktop, mobile } to pick a lighter rendition on phones (max-width 767px).
// `poster`: thumbnail URL (local /images/... or Cloudinary; served through next/image).
// `posterSizes` / `priority`: passed to next/image (priority for an above-the-fold thumbnail).
// `posterClassName`: extra classes for the thumbnail (e.g. rounded corners).
// `fit`: object-fit of the playing video ("contain" or "cover").
export default function ClickToPlayVideo({
  src,
  poster,
  title,
  posterAlt = "",
  posterSizes = "100vw",
  priority = false,
  loop = false,
  fit = "contain",
  className = "",
  posterClassName = "",
  playLabel,
}) {
  const [state, setState] = useState("idle"); // idle | loading | playing | error | blocked
  const [source, setSource] = useState(null);
  const original = useRef(null);

  const start = async () => {
    setState("loading");
    // Runtime settings (admin panel): protection mode and optimized renditions
    const settings = await loadMediaSettings();
    if (settings.protection) {
      setState("blocked");
      return;
    }
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    const chosen = typeof src === "string" ? src : (isMobile && src?.mobile) || src?.desktop;
    original.current = chosen;
    setSource(settings.renditions ? cloudinaryPlaybackUrl(chosen) : chosen);
  };

  // A rendition that isn't available falls back to the original file once, then shows the error
  const onError = () => {
    if (original.current && source !== original.current) {
      setSource(original.current);
      return;
    }
    setState("error");
  };

  // Release the source when the player is removed (stable ref callback: runs on unmount only, not when
  // the source switches to the fallback)
  const videoRef = useCallback((video) => {
    if (!video) return undefined;
    return () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, []);

  const showPlayer = source && (state === "loading" || state === "playing");

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {poster && (
        <Image
          src={poster}
          alt={posterAlt}
          fill
          sizes={posterSizes}
          priority={priority}
          unoptimized={!isCloudinaryUrl(poster) && !poster.startsWith("/")}
          className={`object-cover ${posterClassName} ${state === "playing" ? "opacity-0" : "opacity-100"}`}
        />
      )}

      {showPlayer && (
        <video
          ref={videoRef}
          src={source}
          autoPlay
          controls
          playsInline
          loop={loop}
          controlsList="nodownload"
          disablePictureInPicture
          onContextMenu={(e) => e.preventDefault()}
          onPlaying={() => setState("playing")}
          onError={onError}
          aria-label={title}
          className={`absolute inset-0 h-full w-full bg-black ${fit === "cover" ? "object-cover" : "object-contain"} ${
            state === "playing" ? "opacity-100" : "opacity-0"
          }`}
        />
      )}

      {state === "idle" && (
        <button
          type="button"
          onClick={start}
          aria-label={playLabel || `Play video: ${title}`}
          className="group absolute inset-0 flex h-full w-full items-center justify-center cursor-pointer bg-black/10 hover:bg-black/0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#48A2FF]"
        >
          <span className="flex h-14 w-14 sm:h-[72px] sm:w-[72px] items-center justify-center rounded-full bg-white/95 text-[#0A2540] shadow-[0_10px_30px_rgba(0,0,0,0.3)] transition-transform duration-300 group-hover:scale-110 group-active:scale-95 motion-reduce:transition-none">
            <Play className="ml-1 h-6 w-6 sm:h-7 sm:w-7 fill-current" aria-hidden="true" />
          </span>
        </button>
      )}

      {state === "loading" && (
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none" role="status" aria-label="Loading video">
          <Loader2 className="h-9 w-9 animate-spin text-white drop-shadow" aria-hidden="true" />
        </span>
      )}

      {(state === "error" || state === "blocked") && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 px-6 text-center text-white" role="alert">
          <AlertCircle className="h-7 w-7" aria-hidden="true" />
          <p className="text-sm font-medium max-w-xs">
            {state === "blocked" ? MEDIA_PAUSED_MESSAGE : "This video couldn't be loaded right now."}
          </p>
          {state === "error" && (
            <button
              type="button"
              onClick={() => {
                setSource(null);
                setState("idle");
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold hover:bg-white/25 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Try again
            </button>
          )}
        </div>
      )}
    </div>
  );
}
