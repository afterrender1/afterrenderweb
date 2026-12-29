"use client";
import { useEffect, useState } from "react";

// Hero backdrop: one muted loop per device, served from /public (no Cloudinary).
// The server renders only the poster (a <picture>, so each device fetches just its own frame);
// after mount the client picks ONE video by viewport, so a phone never downloads the desktop file
// and vice versa. Reduced motion: the poster stays, nothing autoplays.
const DIR = "/media/videos";
const DESKTOP = { video: `${DIR}/apply-hero-desktop.mp4`, poster: `${DIR}/apply-hero-desktop.webp` };
const MOBILE = { video: `${DIR}/apply-hero-mobile.mp4`, poster: `${DIR}/apply-hero-mobile.webp` };
const WIDE = "(min-width: 768px)";

export default function HeroVideo() {
    const [pick, setPick] = useState(null);
    const [playing, setPlaying] = useState(false);

    useEffect(() => {
        const wide = window.matchMedia(WIDE);
        const still = window.matchMedia("(prefers-reduced-motion: reduce)");
        const update = () => setPick(still.matches ? null : wide.matches ? DESKTOP : MOBILE);
        update();
        wide.addEventListener("change", update);
        still.addEventListener("change", update);
        return () => {
            wide.removeEventListener("change", update);
            still.removeEventListener("change", update);
        };
    }, []);

    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <picture>
                <source media={WIDE} srcSet={DESKTOP.poster} type="image/webp" width={1920} height={1186} />
                <img src={MOBILE.poster} alt="" width={1080} height={1382} fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
            </picture>
            {pick && (
                <video
                    key={pick.video}
                    src={pick.video}
                    poster={pick.poster}
                    autoPlay
                    muted
                    loop
                    playsInline
                    disablePictureInPicture
                    disableRemotePlayback
                    preload="auto"
                    tabIndex={-1}
                    onPlaying={() => setPlaying(true)}
                    className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${playing ? "opacity-100" : "opacity-0"}`}
                />
            )}
            {/* Keeps the headline and buttons readable over any frame */}
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(18,10,18,0.55)_0%,rgba(18,10,18,0.35)_35%,rgba(18,10,18,0.82)_100%)] md:bg-[linear-gradient(90deg,rgba(18,10,18,0.85)_0%,rgba(18,10,18,0.55)_45%,rgba(18,10,18,0.15)_100%)]" />
        </div>
    );
}
