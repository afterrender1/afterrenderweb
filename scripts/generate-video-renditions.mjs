// Generates the optimized playback renditions (app/lib/cloudinaryUrl.js PLAYBACK_TRANSFORMATION) for the
// click-to-play videos IN ADVANCE, with Cloudinary eager async processing, so no visitor ever triggers
// on-the-fly video processing (which also fails for large files on the Free plan).
//
// DRY RUN BY DEFAULT: lists every video, its duration, whether the rendition already exists, and the
// transformation-credit cost. Nothing is created without --apply.
//
//   node scripts/generate-video-renditions.mjs                       # dry run (code-referenced videos)
//   node scripts/generate-video-renditions.mjs --reviews-from https://www.afterrender.com
//                                                                    # + the video reviews (public API, read-only)
//   node scripts/generate-video-renditions.mjs --apply --max-credits 2.5 [--reviews-from ...]
//   node scripts/generate-video-renditions.mjs --only Reel_04_c8woob,Reel-1_pxvgud [--apply --max-credits 0.3]
//                                                                    # only these public ids
//
// --apply needs --max-credits: generation stops before the estimated cost would pass it, and also before
// it would leave fewer than 1 credit of the plan unused. Cheapest videos first. Originals are never
// modified or deleted; renditions are new derived files (they add a little storage).
// Credentials: CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET from the environment or .env.local.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ROOT, loadLocalEnv } from "./lib/dbTarget.mjs";

const PLAYBACK_TRANSFORMATION = "c_limit,h_1280,q_auto:good,vc_h264,w_1280"; // keep in sync with app/lib/cloudinaryUrl.js
const SD_UNITS_PER_SECOND = 2; // Cloudinary: SD (<= 921,600 px) H.264 = 2 transformations per second
const UNITS_PER_CREDIT = 1000;
const KEEP_FREE_CREDITS = 1;
const CODE_FILES = [
    "components/CollectionPortfolio.jsx",
    "components/WhatWeCreateCarosel.jsx",
    "components/LongFormShowcase.jsx",
    "components/AiAvatarsHero.jsx",
];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
};
const APPLY = flag("--apply");
const MAX_CREDITS = Number(value("--max-credits"));
const REVIEWS_FROM = value("--reviews-from");
const ONLY = value("--only")?.split(",").map((s) => s.trim()).filter(Boolean);
if (APPLY && !(MAX_CREDITS > 0)) {
    console.error("--apply needs --max-credits <credits> (the most this run may spend).");
    process.exit(1);
}

loadLocalEnv();
const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
if (!cloud || !key || !secret) {
    console.error("Cloudinary credentials are missing (CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET).");
    process.exit(1);
}
const AUTH = "Basic " + Buffer.from(`${key}:${secret}`).toString("base64");
const scrub = (s) => String(s).split(secret).join("[secret]").split(key).join("[key]");
const admin = async (p) => {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}${p}`, { headers: { Authorization: AUTH } });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.headers.get("x-cld-error") || ""}`);
    return res.json();
};

// public ids of original videos (…/video/upload/v123/<id>.<ext>, no transformation)
const ids = new Map();
const collect = (text, source) => {
    for (const m of text.matchAll(/res\.cloudinary\.com\/[^/]+\/video\/upload\/v\d+\/([^"'`\s?#]+?)\.[a-z0-9]{2,5}(?=["'`\s?#]|$)/gi)) {
        if (!ids.has(m[1])) ids.set(m[1], new Set());
        ids.get(m[1]).add(source);
    }
};
for (const f of CODE_FILES) collect(fs.readFileSync(path.join(ROOT, f), "utf8"), f);
if (REVIEWS_FROM) {
    const res = await fetch(new URL("/api/video-reviews", REVIEWS_FROM));
    if (!res.ok) throw new Error(`Couldn't read the video reviews (HTTP ${res.status})`);
    collect(JSON.stringify(await res.json()), "video reviews");
}
// --only: exactly these public ids (also ones the code builds from an id, e.g. the reel cards)
if (ONLY) {
    for (const id of [...ids.keys()]) if (!ONLY.includes(id)) ids.delete(id);
    for (const id of ONLY) if (!ids.has(id)) ids.set(id, new Set(["--only"]));
}

const usage = await admin("/usage");
const remaining = (usage.credits?.limit ?? 0) - (usage.credits?.usage ?? 0);
console.log(`Cloudinary credits: ${usage.credits?.usage} of ${usage.credits?.limit} used (Cloudinary updated ${usage.last_updated}); ~${remaining.toFixed(2)} left`);

const rows = [];
for (const [id, sources] of ids) {
    try {
        const r = await admin(`/resources/video/upload/${encodeURIComponent(id)}?media_metadata=true`);
        const duration = r.duration ?? r.video_metadata?.duration ?? 0;
        const exists = (r.derived || []).some((d) => String(d.transformation || "").startsWith(PLAYBACK_TRANSFORMATION));
        rows.push({ id, sources: [...sources], bytes: r.bytes, duration, exists, credits: (Math.ceil(duration) * SD_UNITS_PER_SECOND) / UNITS_PER_CREDIT });
    } catch (err) {
        rows.push({ id, sources: [...sources], error: scrub(err.message) });
    }
}
rows.sort((a, b) => (a.credits ?? 0) - (b.credits ?? 0));
const todo = rows.filter((r) => !r.error && !r.exists);
const totalCost = todo.reduce((s, r) => s + r.credits, 0);
for (const r of rows) {
    const state = r.error ? `ERROR ${r.error}` : r.exists ? "exists" : `needs ${r.credits.toFixed(3)} credits`;
    console.log(`${r.id.padEnd(52)} ${r.error ? "" : `${Math.round(r.duration)}s ${(r.bytes / 1e6).toFixed(0)}MB`.padEnd(12)} ${state}`);
}
console.log(`\n${rows.length} videos; ${rows.filter((r) => r.exists).length} renditions already exist; ${todo.length} to generate: ~${totalCost.toFixed(2)} credits (one time).`);
if (!APPLY) {
    console.log("Dry run only. Nothing was generated.");
    process.exit(0);
}

const budget = Math.min(MAX_CREDITS, remaining - KEEP_FREE_CREDITS);
let spent = 0;
for (const r of todo) {
    if (spent + r.credits > budget) {
        console.log(`Stopping: the next video would pass the budget (${budget.toFixed(2)} credits).`);
        break;
    }
    const params = { eager: `${PLAYBACK_TRANSFORMATION}/mp4`, eager_async: "true", public_id: r.id, timestamp: Math.floor(Date.now() / 1000), type: "upload" };
    const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
    const body = new URLSearchParams({ ...params, api_key: key, signature: crypto.createHash("sha1").update(toSign + secret).digest("hex") });
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/video/explicit`, { method: "POST", body });
    if (!res.ok) {
        console.log(`FAILED ${r.id}: HTTP ${res.status} ${res.headers.get("x-cld-error") || ""}`);
        continue;
    }
    spent += r.credits;
    console.log(`queued ${r.id} (~${r.credits.toFixed(3)} credits, total ~${spent.toFixed(2)})`);
}
console.log(`Done: ~${spent.toFixed(2)} credits queued. Cloudinary processes them in the background; re-run without --apply to check.`);
