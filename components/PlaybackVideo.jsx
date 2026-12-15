"use client";

// Drop-in <video> for click-to-play players (modals, cards): plays the optimized rendition when the admin
// has turned renditions on, and falls back to the original file once if the rendition fails to load.
// All other props are passed to the <video> unchanged.
import React, { useCallback, useEffect } from "react";
import { MEDIA_BLOCKED_EVENT, usePlaybackSrc } from "@/app/lib/mediaSettingsClient";

export default function PlaybackVideo({ src: original, onError: onErrorProp, ...props }) {
  const { src, onError } = usePlaybackSrc(original);
  // Media protection mode: no source at all; MediaGuard shows the short explanation
  const blocked = !src && Boolean(original);
  useEffect(() => {
    if (blocked) window.dispatchEvent(new Event(MEDIA_BLOCKED_EVENT));
  }, [blocked]);
  // These players mount right after the visitor's click. Start them with play() as well: stricter
  // browsers ignore `autoplay` on a video with sound but accept play() right after a user gesture.
  // If it is still refused, the video stays paused with its controls visible.
  const autoPlay = Boolean(props.autoPlay);
  const startRef = useCallback(
    (video) => {
      if (video && autoPlay && video.getAttribute("src")) video.play()?.catch(() => {});
    },
    [autoPlay]
  );
  return (
    <video
      ref={startRef}
      {...props}
      src={src}
      onError={(e) => {
        onError(e);
        onErrorProp?.(e);
      }}
    />
  );
}
