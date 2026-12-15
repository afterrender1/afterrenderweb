"use client";

// Click-to-play video: a static thumbnail with a play button. The video file is not requested (no
// <video>, no src, no preload) until the visitor clicks play. Then the player mounts with its controls
// and plays. Unmounting releases the source (see MediaGuard for the site-wide rules: one video at a
// time, sources released when a player is removed, media protection mode).
//
// Playback is started with video.play() inside the click itself (the player is mounted synchronously
// with flushSync). Browsers only allow a video with sound to start from a user gesture, and Safari/iOS
// ignore `autoplay` on an unmuted video entirely, so starting it later (after an await, or through the
// autoplay attribute) leaves it paused. If a browser still refuses, the play button comes back and the
// next tap plays the already loaded video.
import React, { useCallback, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Image from "next/image";
import { AlertCircle, Loader2, Play, RotateCcw } from "lucide-react";
import { cloudinaryPlaybackUrl, isCloudinaryUrl } from "@/app/lib/cloudinaryUrl";
import { MEDIA_PAUSED_MESSAGE } from "@/app/lib/mediaPolicy";
import { getMediaSettingsSnapshot, loadMediaSettings, mediaSettingsLoaded } from "@/app/lib/mediaSettingsClient";

// `src`: one URL, or { desktop, mobile } to pick a lighter rendition on phones (max-width 767px).
// `poster`: thumbnail URL (local /images/... or Cloudinary; served through next/image).
// `posterSizes` / `priority`: passed to next/image (priority for an above-the-fold thumbnail).
// `posterClassName`: extra classes for the thumbnail (e.g. rounded corners).
// `fit`: object-fit of the playing video ("contain" or "cover").
// `size`: play button size, "md" (default, hero players) or "sm" (small cards).
// `preferRendition`: play the optimized rendition even while the admin "renditions" switch is off. Only
//   for videos whose rendition has already been generated (scripts/generate-video-renditions.mjs --only);
//   a missing rendition would otherwise be processed on the fly, which costs credits.
export default function ClickToPlayVideo({
  src,
  poster,
  title,
  posterAlt = "",
  posterSizes = "100vw",
  priority = false,
  loop = false,
  fit = "contain",
  size = "md",
  preferRendition = false,
  className = "",
  posterClassName = "",
  playLabel,
}) {
  const [state, setState] = useState("idle"); // idle | loading | ready | playing | error | blocked
  const [source, setSource] = useState(null);
  const original = useRef(null);
  const video = useRef(null);

  // play() returns a promise; a refusal (NotAllowedError) brings back the play button
  const play = () => {
    const el = video.current;
    if (!el) return;
    el.play()?.catch((err) => {
      if (err?.name === "NotAllowedError") setState("ready");
      // AbortError: the source changed or the player was removed; nothing to do
    });
  };

  const begin = (settings) => {
    if (settings.protection) {
      setState("blocked");
      return;
    }
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    const chosen = typeof src === "string" ? src : (isMobile && src?.mobile) || src?.desktop;
    original.current = chosen;
    // Mount the player now (still inside the click) so play() counts as started by the visitor
    flushSync(() => {
      setSource(settings.renditions || preferRendition ? cloudinaryPlaybackUrl(chosen) : chosen);
      setState("loading");
    });
    play();
  };

  const start = () => {
    // Runtime settings (admin panel: protection mode, optimized renditions). MediaGuard loads them
    // when the page is idle, so they are almost always ready by the first click.
    if (mediaSettingsLoaded()) begin(getMediaSettingsSnapshot());
    else {
      setState("loading");
      loadMediaSettings().then(begin);
    }
  };

  // A rendition that isn't available falls back to the original file once, then shows the error
  const onError = () => {
    if (original.current && source !== original.current) {
      flushSync(() => setSource(original.current));
      play();
      return;
    }
    setState("error");
  };

  // Paused before it ever started (another video was started meanwhile, see MediaGuard): back to the
  // thumbnail, and the player is removed so its download stops instead of competing with the new one
  const onPause = () => {
    if (state !== "loading") return;
    setSource(null);
    setState("idle");
  };

  // Keep the element for play(), and release the source when the player is removed (stable ref
  // callback: runs on unmount only, not when the source switches to the fallback)
  const videoRef = useCallback((el) => {
    video.current = el;
    if (!el) return undefined;
    return () => {
      // React (StrictMode in development) also detaches and re-attaches refs of elements that stay on
      // the page: only release once the element has really been removed
      queueMicrotask(() => {
        if (el.isConnected) return;
        if (video.current === el) video.current = null;
        el.pause();
        el.removeAttribute("src");
        el.load();
      });
    };
  }, []);

  const showPlayer = source && (state === "loading" || state === "ready" || state === "playing");
  const showButton = state === "idle" || state === "ready";
  const small = size === "sm";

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
          controls
          playsInline
          preload="auto"
          loop={loop}
          controlsList="nodownload"
          disablePictureInPicture
          onContextMenu={(e) => e.preventDefault()}
          onPlaying={() => setState("playing")}
          onPause={onPause}
          onError={onError}
          aria-label={title}
          className={`absolute inset-0 h-full w-full bg-black ${fit === "cover" ? "object-cover" : "object-contain"} ${
            state === "playing" ? "opacity-100" : "opacity-0"
          }`}
        />
      )}

      {showButton && (
        <button
          type="button"
          onClick={
            state === "ready"
              ? () => {
                  setState("loading");
                  play();
                }
              : start
          }
          aria-label={playLabel || `Play video: ${title}`}
          className="group absolute inset-0 flex h-full w-full items-center justify-center cursor-pointer bg-black/10 hover:bg-black/0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#48A2FF]"
        >
          <span
            className={`flex items-center justify-center rounded-full bg-white/95 text-[#0A2540] transition-transform duration-300 group-hover:scale-110 group-active:scale-95 motion-reduce:transition-none ${
              small
                ? "h-11 w-11 sm:h-12 sm:w-12 shadow-[0_6px_18px_rgba(0,0,0,0.28)] ring-4 ring-white/25"
                : "h-14 w-14 sm:h-[72px] sm:w-[72px] shadow-[0_10px_30px_rgba(0,0,0,0.3)]"
            }`}
          >
            <Play className={`fill-current ${small ? "ml-0.5 h-[18px] w-[18px] sm:h-5 sm:w-5" : "ml-1 h-6 w-6 sm:h-7 sm:w-7"}`} aria-hidden="true" />
          </span>
        </button>
      )}

      {state === "loading" && (
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none" role="status" aria-label="Loading video">
          <Loader2 className={`${small ? "h-7 w-7" : "h-9 w-9"} animate-spin text-white drop-shadow`} aria-hidden="true" />
        </span>
      )}

      {(state === "error" || state === "blocked") && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 px-6 text-center text-white" role="alert">
          <AlertCircle className="h-7 w-7" aria-hidden="true" />
          <p className={`${small ? "text-xs" : "text-sm"} font-medium max-w-xs`}>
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
