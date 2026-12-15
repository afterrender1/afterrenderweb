// Media bandwidth rules: image URLs go through the site's image cache, video stills use one fixed
// Cloudinary transformation, and the usage levels / summary used by the admin panel and the cron check.
// No network: the usage fetch is stubbed.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { cloudinaryImage, cloudinarySrcSet, cloudinaryVideoPoster, isCloudinaryUrl } from "@/app/lib/cloudinaryUrl";
import { getCloudinaryUsage, summarizeUsage, usageLevel, usageThresholds } from "@/app/lib/cloudinaryUsage";

const IMG = "https://res.cloudinary.com/demo/image/upload/v1/poster_a.webp";
const VID = "https://res.cloudinary.com/demo/video/upload/v1789477081/6_subs_1_fjnezv.mp4";

test("Cloudinary images are served through the Next.js image optimizer", () => {
    const url = cloudinaryImage(IMG, { width: 1280 });
    assert.ok(url.startsWith("/_next/image?url="));
    assert.equal(new URL(url, "http://x").searchParams.get("url"), IMG);
    assert.equal(new URL(url, "http://x").searchParams.get("w"), "1920"); // rounded up to an allowed width
    assert.equal(new URL(url, "http://x").searchParams.get("q"), "75");
});

test("srcset widths are rounded to allowed sizes without duplicates", () => {
    const set = cloudinarySrcSet(IMG, [480, 640, 768, 960, 1280]);
    const widths = set.split(", ").map((part) => part.split(" ")[1]);
    assert.deepEqual(widths, ["640w", "828w", "1080w", "1920w"]);
});

test("non-Cloudinary URLs and SVGs are left unchanged", () => {
    assert.equal(cloudinaryImage("/images/local.png", { width: 640 }), "/images/local.png");
    assert.equal(cloudinaryImage("https://example.com/a.jpg", { width: 640 }), "https://example.com/a.jpg");
    const svg = "https://res.cloudinary.com/demo/image/upload/v1/logo.svg";
    assert.equal(cloudinaryImage(svg, { width: 640 }), svg);
    assert.equal(cloudinarySrcSet(svg, [640]), undefined);
    assert.equal(isCloudinaryUrl("https://res.cloudinary.com.evil.test/x"), false);
});

test("video stills use one fixed transformation and never the video file", () => {
    assert.equal(
        cloudinaryVideoPoster(VID, 480),
        "https://res.cloudinary.com/demo/video/upload/so_0,w_480,c_limit,q_auto/v1789477081/6_subs_1_fjnezv.jpg"
    );
    // An already-transformed URL keeps only the version + public id
    const transformed = "https://res.cloudinary.com/demo/video/upload/q_auto,vc_auto,w_1280/v1/reel.mp4";
    assert.equal(cloudinaryVideoPoster(transformed, 640), "https://res.cloudinary.com/demo/video/upload/so_0,w_640,c_limit,q_auto/v1/reel.jpg");
    assert.equal(cloudinaryVideoPoster("https://youtu.be/abc", 640), null);
    assert.equal(cloudinaryVideoPoster(IMG, 640), null);
});

const saved = { ...process.env };
const realFetch = globalThis.fetch;
afterEach(() => {
    process.env = { ...saved };
    globalThis.fetch = realFetch;
    globalThis.__cloudinaryUsageCache.value = null;
    globalThis.__cloudinaryUsageCache.at = 0;
});

test("usage levels follow the 70 / 85 / 95% thresholds (configurable)", () => {
    delete process.env.CLOUDINARY_USAGE_THRESHOLDS;
    assert.deepEqual(usageThresholds(), [70, 85, 95]);
    assert.equal(usageLevel(10), "ok");
    assert.equal(usageLevel(70), "warning");
    assert.equal(usageLevel(86), "high");
    assert.equal(usageLevel(99.6), "critical");
    assert.equal(usageLevel(null), "unknown");
    process.env.CLOUDINARY_USAGE_THRESHOLDS = "50,60,90";
    assert.deepEqual(usageThresholds(), [50, 60, 90]);
    process.env.CLOUDINARY_USAGE_THRESHOLDS = "nonsense";
    assert.deepEqual(usageThresholds(), [70, 85, 95]);
});

test("usage summary keeps only the numbers the admin panel needs", () => {
    const s = summarizeUsage({
        plan: "Free",
        last_updated: "2026-12-14",
        credits: { usage: 24.91, limit: 25, used_percent: 99.64 },
        bandwidth: { usage: 17.46e9 },
        storage: { usage: 6.23e9 },
        transformations: { usage: 2850 },
        objects: { usage: 342 },
    });
    assert.equal(s.level, "critical");
    assert.equal(s.credits.percent, 99.64);
    assert.ok(Math.abs(s.credits.remaining - 0.09) < 1e-9);
    assert.equal(s.transformations, 2850);
    assert.equal("objects" in s, false);
});

test("usage is cached and the credentials are only sent to Cloudinary's API", async () => {
    process.env.CLOUDINARY_CLOUD_NAME = "demo";
    process.env.CLOUDINARY_API_KEY = "k";
    process.env.CLOUDINARY_API_SECRET = "s";
    const calls = [];
    globalThis.fetch = async (url, opts) => {
        calls.push({ url: String(url), auth: opts.headers.Authorization });
        return new Response(JSON.stringify({ plan: "Free", credits: { usage: 5, limit: 25, used_percent: 20 } }), { status: 200 });
    };
    const first = await getCloudinaryUsage();
    const second = await getCloudinaryUsage();
    assert.equal(calls.length, 1);
    assert.equal(first.cached, false);
    assert.equal(second.cached, true);
    assert.equal(first.level, "ok");
    assert.equal(calls[0].url, "https://api.cloudinary.com/v1_1/demo/usage");
    // A forced refresh within 5 minutes still uses the cache
    await getCloudinaryUsage({ force: true });
    assert.equal(calls.length, 1);
});

test("a failed usage request reports Cloudinary's reason without credentials", async () => {
    process.env.CLOUDINARY_CLOUD_NAME = "demo";
    process.env.CLOUDINARY_API_KEY = "key-123";
    process.env.CLOUDINARY_API_SECRET = "secret-456";
    globalThis.fetch = async () => new Response("{}", { status: 401, headers: { "x-cld-error": "disabled customer" } });
    await assert.rejects(getCloudinaryUsage(), (err) => {
        assert.match(err.message, /disabled customer/);
        assert.doesNotMatch(err.message, /key-123|secret-456/);
        return true;
    });
});

// ---------- Optimized playback renditions ----------
import { cloudinaryPlaybackUrl, PLAYBACK_TRANSFORMATION } from "@/app/lib/cloudinaryUrl";

test("playback renditions: one fixed SD transformation on original video URLs only", () => {
    assert.equal(PLAYBACK_TRANSFORMATION, "c_limit,h_1280,q_auto:good,vc_h264,w_1280");
    assert.equal(
        cloudinaryPlaybackUrl("https://res.cloudinary.com/demo/video/upload/v1789476262/24.h_taxi_saas_video_s9vo91.mp4"),
        "https://res.cloudinary.com/demo/video/upload/c_limit,h_1280,q_auto:good,vc_h264,w_1280/v1789476262/24.h_taxi_saas_video_s9vo91.mp4"
    );
    // .mov originals are delivered as MP4
    assert.match(cloudinaryPlaybackUrl("https://res.cloudinary.com/demo/video/upload/v1/clip.mov"), /\/v1\/clip\.mp4$/);
    // Already-transformed URLs (e.g. the homepage showreel renditions), YouTube and images are untouched
    const showreel = "https://res.cloudinary.com/demo/video/upload/q_auto,vc_auto,w_1280/v1/reel.mp4";
    assert.equal(cloudinaryPlaybackUrl(showreel), showreel);
    assert.equal(cloudinaryPlaybackUrl("https://youtu.be/abcdefghijk"), "https://youtu.be/abcdefghijk");
    assert.equal(cloudinaryPlaybackUrl(IMG), IMG);
    assert.equal(cloudinaryPlaybackUrl(undefined), undefined);
});

test("the rendition generator uses the same transformation as the site", async () => {
    const fs = await import("node:fs");
    const script = fs.readFileSync(new URL("../scripts/generate-video-renditions.mjs", import.meta.url), "utf8");
    assert.ok(script.includes(`const PLAYBACK_TRANSFORMATION = "${PLAYBACK_TRANSFORMATION}"`));
    assert.ok(script.includes("if (!APPLY)"), "dry run must be the default");
});

// ---------- Runtime media settings (admin toggle, no rebuild) ----------
import mongoose from "mongoose";
import { getMediaSettings, updateMediaSettings } from "@/app/lib/mediaSettings";
import { GET as publicSettings } from "@/app/api/media-settings/route";
import { PUT as adminPut } from "@/app/api/admin/media-settings/route";

const fakeDb = () => {
    const docs = new Map();
    const writes = [];
    return {
        docs,
        writes,
        collection: (name) => ({
            findOne: async ({ _id }) => docs.get(`${name}/${_id}`) || null,
            updateOne: async ({ _id }, { $set }, opts) => {
                writes.push({ name, _id, $set, opts });
                docs.set(`${name}/${_id}`, { ...(docs.get(`${name}/${_id}`) || { _id }), ...$set });
                return { acknowledged: true };
            },
        }),
    };
};
const withDb = (db) => Object.defineProperty(mongoose.connection, "db", { value: db, configurable: true });
const resetSettingsCache = () => {
    globalThis.__mediaSettingsCache.value = null;
    globalThis.__mediaSettingsCache.at = 0;
};

test("media settings default to off when nothing is saved", async () => {
    withDb(fakeDb());
    resetSettingsCache();
    const s = await getMediaSettings({ fresh: true });
    assert.equal(s.protection, false);
    assert.equal(s.renditions, false);
});

test("admin can switch protection and renditions at runtime; one document, no extra fields", async () => {
    const db = fakeDb();
    withDb(db);
    resetSettingsCache();
    const s = await updateMediaSettings({ protection: true }, { by: "admin@example.test" });
    assert.equal(s.protection, true);
    assert.equal(db.writes.length, 1);
    assert.equal(db.writes[0].name, "sitesettings");
    assert.equal(db.writes[0]._id, "media");
    assert.equal(db.writes[0].opts.upsert, true);
    assert.deepEqual(Object.keys(db.writes[0].$set).sort(), ["protection", "updatedAt", "updatedBy"]);
    await assert.rejects(updateMediaSettings({ protection: "yes" }), TypeError);
    await assert.rejects(updateMediaSettings({ somethingElse: true }), TypeError);
    // Public endpoint exposes only the two booleans
    resetSettingsCache();
    const body = await (await publicSettings()).json();
    assert.deepEqual(body, { protection: true, renditions: false });
});

test("the admin settings route needs an admin session and validates input", async () => {
    withDb(fakeDb());
    resetSettingsCache();
    const put = (body) => adminPut(new Request("http://x/api/admin/media-settings", { method: "PUT", body: JSON.stringify(body) }));
    globalThis.__testAdminSession = null;
    assert.equal((await put({ renditions: true })).status, 401);
    globalThis.__testAdminSession = undefined;
    assert.equal((await put({ renditions: "on" })).status, 400);
    const res = await put({ renditions: true });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).settings.renditions, true);
});
