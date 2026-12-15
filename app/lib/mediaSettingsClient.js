"use client";
// Browser side of the runtime media settings (/api/media-settings): loaded once per page view, shared by
// every player. Until it has loaded, the build-time defaults apply (protection only if forced by env,
// original video files).
import { useCallback, useSyncExternalStore } from "react";
import { MEDIA_PROTECTION } from "@/app/lib/mediaPolicy";
import { cloudinaryPlaybackUrl } from "@/app/lib/cloudinaryUrl";

const DEFAULTS = Object.freeze({ protection: MEDIA_PROTECTION, renditions: false });
let current = DEFAULTS;
let pending = null;
let settled = false;
const listeners = new Set();

export const getMediaSettingsSnapshot = () => current;

// True once the settings request has finished (with the saved settings, or the defaults if it failed)
export const mediaSettingsLoaded = () => settled;

// Fetches the settings once (later calls reuse the same request/result)
export function loadMediaSettings() {
    pending ??= fetch("/api/media-settings")
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => {
            if (s) {
                current = Object.freeze({ protection: MEDIA_PROTECTION || Boolean(s.protection), renditions: Boolean(s.renditions) });
                listeners.forEach((l) => l());
            }
            return current;
        })
        .catch(() => current)
        .finally(() => {
            settled = true;
        });
    return pending;
}

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const useMediaSettings = () => useSyncExternalStore(subscribe, getMediaSettingsSnapshot, () => DEFAULTS);

// Video source for a click-to-play player: the optimized rendition when renditions are on, else the
// original; undefined (nothing loads) in media protection mode. `onError` falls back to the original
// file once (e.g. a rendition that hasn't been generated).
export const MEDIA_BLOCKED_EVENT = "afterrender:media-blocked";

export function usePlaybackSrc(url) {
    const { renditions, protection } = useMediaSettings();
    const src = protection ? undefined : renditions ? cloudinaryPlaybackUrl(url) : url;
    const onError = useCallback(
        (e) => {
            const video = e.currentTarget;
            if (src && src !== url && video.dataset.fallback !== "1") {
                video.dataset.fallback = "1";
                video.src = url;
                video.play()?.catch(() => {});
            }
        },
        [src, url]
    );
    return { src, onError };
}
