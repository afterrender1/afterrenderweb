"use client";

import { useEffect, useRef, useState } from "react";
import { PLAYER_CLIPS } from "./data";
import useNear from "./useNear";

const fmt = (s) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
const lengthLabel = (s) => (!s ? "" : s < 90 ? `${Math.round(s)} seconds` : `${Math.round(s / 60)} minutes`);

const iconBtn =
  "inline-flex cursor-pointer items-center justify-center rounded-full text-white transition-[background-color,transform] duration-300 ease-[var(--ease-ar)] hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95";

// "Made for creators" player: local clips, nothing plays until the visitor presses play
export default function ReelPlayer() {
  const ref = useRef(null);
  const box = useRef(null);
  const near = useNear(box);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [resume, setResume] = useState(false);
  const [time, setTime] = useState(0);
  const [loaded, setDuration] = useState(0);
  const clip = PLAYER_CLIPS[index];
  const duration = loaded || clip.length || 0;

  // Metadata can arrive before hydration, when onLoadedMetadata is not attached yet
  useEffect(() => {
    const v = ref.current;
    if (v && v.readyState >= 1) setDuration(v.duration);
  }, [index]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  const go = (step) => {
    setResume(playing);
    setTime(0);
    setDuration(0);
    setIndex((i) => (i + step + PLAYER_CLIPS.length) % PLAYER_CLIPS.length);
  };
  const seek = (e) => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = Number(e.target.value);
    setTime(v.currentTime);
  };

  const pct = duration ? (time / duration) * 100 : 0;

  return (
    <div ref={box} className="group relative aspect-[16/9] w-full overflow-hidden rounded-[24px] border border-white/15 bg-[#120a12] sm:rounded-[32px] lg:aspect-[1.9/1]">
      <video
        key={clip.src}
        ref={ref}
        src={clip.src}
        poster={near ? clip.poster : undefined}
        preload="none"
        playsInline
        autoPlay={resume}
        controlsList="nodownload"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onClick={toggle}
        className="absolute inset-0 h-full w-full cursor-pointer object-cover"
      />
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-[linear-gradient(180deg,rgba(11,7,16,0.6)_0%,rgba(11,7,16,0)_100%)]" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-[linear-gradient(0deg,rgba(11,7,16,0.75)_0%,rgba(11,7,16,0)_100%)]" />

      <p className="pointer-events-none absolute left-5 top-3 text-[13px] text-white/85 sm:left-[34px] sm:top-3.5 sm:text-[14.5px]">
        {clip.title}
        {duration ? `, ${lengthLabel(duration)}` : ""}
      </p>

      <div
        className={`absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-5 transition-opacity duration-300 sm:gap-7 ${
          playing ? "opacity-0 group-hover:opacity-100 focus-within:opacity-100" : "opacity-100"
        }`}
      >
        <button type="button" onClick={() => go(-1)} aria-label="Previous video" className={`${iconBtn} h-10 w-10`}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-white">
            <path d="M6 5h2v14H6zM19 5.5v13c0 .8-.9 1.3-1.6.8L9 13c-.6-.4-.6-1.4 0-1.8l8.4-6.3c.7-.5 1.6 0 1.6.6Z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause video" : "Play video"}
          className={`${iconBtn} h-14 w-14 border border-white/85 backdrop-blur-[2px] sm:h-[66px] sm:w-[66px]`}
        >
          {playing ? (
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-white">
              <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-0.5 h-4 w-4 fill-white">
              <path d="M6 3.8v16.4c0 .8.9 1.3 1.6.8l12.3-8.2c.6-.4.6-1.2 0-1.6L7.6 3c-.7-.5-1.6 0-1.6.8Z" />
            </svg>
          )}
        </button>
        <button type="button" onClick={() => go(1)} aria-label="Next video" className={`${iconBtn} h-10 w-10`}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-white">
            <path d="M16 5h2v14h-2zM5 5.5v13c0 .8.9 1.3 1.6.8L15 13c.6-.4.6-1.4 0-1.8L6.6 4.9C5.9 4.4 5 4.9 5 5.5Z" />
          </svg>
        </button>
      </div>

      <div className="absolute inset-x-5 bottom-3.5 flex items-center gap-4 text-[12.5px] tabular-nums text-white/85 sm:inset-x-[34px] sm:bottom-5 sm:text-[13.5px]">
        <span>{fmt(time)}</span>
        <div className="relative flex h-5 flex-1 items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white">
          <span aria-hidden="true" className="h-px w-full bg-white/40" />
          <span aria-hidden="true" className="absolute left-0 h-px bg-white" style={{ width: `${pct}%` }} />
          <span aria-hidden="true" className="absolute h-3 w-3 -translate-x-1/2 rounded-full bg-white" style={{ left: `${pct}%` }} />
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(time, duration || 0)}
            onChange={seek}
            aria-label="Seek"
            aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
        <span>{fmt(duration)}</span>
      </div>
    </div>
  );
}
