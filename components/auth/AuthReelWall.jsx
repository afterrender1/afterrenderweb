"use client";
// Background of the brand panel on /login, /signup, /forgot-password and /reset-password: a row of short-form reels
// drifting slowly to the left. The clips are small silent 270x480 cuts (public/media/auth, ~1.6 MB in all) made
// from the full reels in public/media/videos. Only rendered on large screens (the panel is hidden below lg); each
// tile plays only while it is inside the panel, and people who ask for reduced motion get still posters.
// data-ambient keeps them out of MediaGuard's one-video-at-a-time rule (they are silent and decorative).
import React, { useEffect, useRef, useSyncExternalStore } from "react";

const REELS = [1, 2, 3, 4, 5, 6].map((n) => ({ src: `/media/auth/reel-${n}.mp4`, poster: `/media/auth/reel-${n}.jpg` }));

const LARGE = "(min-width: 1024px)";
const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribe = (query) => (callback) => {
    const mq = window.matchMedia(query);
    mq.addEventListener("change", callback);
    return () => mq.removeEventListener("change", callback);
};
const useMedia = (query) =>
    useSyncExternalStore(
        subscribe(query),
        () => window.matchMedia(query).matches,
        () => false
    );

function Tile({ reel, rootRef, still }) {
    const ref = useRef(null);

    // Plays while visible inside the panel, pauses once it drifts out (keeps decoding to the few tiles on screen)
    useEffect(() => {
        const video = ref.current;
        if (!video || still) return undefined;
        const io = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) video.play().catch(() => {});
                else video.pause();
            },
            { root: rootRef.current, threshold: 0 }
        );
        io.observe(video);
        return () => io.disconnect();
    }, [rootRef, still]);

    return (
        <div className="relative h-full aspect-[9/16] shrink-0 overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10">
            {still ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={reel.poster} alt="" className="h-full w-full object-cover" />
            ) : (
                <video ref={ref} src={reel.src} poster={reel.poster} autoPlay muted loop playsInline preload="metadata" data-ambient="" className="h-full w-full object-cover" />
            )}
        </div>
    );
}

// Three rows, each its own order of reels, drifting in alternate directions at different speeds
const ROWS = [
    { order: [0, 1, 2, 3, 4, 5], reverse: false, seconds: 80 },
    { order: [3, 5, 0, 4, 1, 2], reverse: true, seconds: 95 },
    { order: [4, 2, 5, 1, 3, 0], reverse: false, seconds: 70 },
];

export default function AuthReelWall() {
    const large = useMedia(LARGE);
    const reduced = useMedia(REDUCED);
    const rootRef = useRef(null);
    if (!large) return null;

    return (
        <div ref={rootRef} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            {/* Tilted and oversized so the rows run corner to corner without showing their ends */}
            <div className="absolute left-1/2 top-[44%] flex w-[150%] -translate-x-1/2 -translate-y-1/2 -rotate-[8deg] flex-col gap-4">
                {ROWS.map((row, r) => (
                    // Two copies of the row (each tile followed by one gap, pr-3 included): moving by exactly half its width loops without a seam
                    <div
                        key={r}
                        className={`flex h-[min(27vh,250px)] w-max gap-3 pr-3 ${reduced ? "" : "auth-reel-drift"} ${row.reverse ? "auth-reel-drift-reverse" : ""}`}
                        style={reduced ? undefined : { animationDuration: `${row.seconds}s` }}
                    >
                        {[...row.order, ...row.order].map((n, i) => (
                            // Alternate tiles sit a little higher / lower, so the rows don't read as a straight strip
                            <div key={i} className={`h-full shrink-0 ${i % 2 ? "translate-y-3" : "-translate-y-3"}`}>
                                <Tile reel={REELS[n]} rootRef={rootRef} still={reduced} />
                            </div>
                        ))}
                    </div>
                ))}
            </div>
            {/* Keeps the logo and the headline readable over the moving reels */}
            <div
                className="absolute inset-0"
                style={{
                    background:
                        "linear-gradient(180deg, rgba(18,10,18,.96) 0%, rgba(18,10,18,.6) 13%, rgba(18,10,18,.3) 25%, rgba(18,10,18,.3) 46%, rgba(18,10,18,.86) 63%, #120a12 78%)",
                }}
            />
        </div>
    );
}
