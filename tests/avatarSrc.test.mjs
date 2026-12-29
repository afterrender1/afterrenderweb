// Profile photo URLs (avatarSrc): our own Cloudinary avatars show, in production (avatars/<id>) and in development
// (<namespace>/avatars/<id>); anything else falls back to initials.
import { test } from "node:test";
import assert from "node:assert/strict";
import { avatarSrc } from "@/app/lib/cloudinaryUrl";

const BASE = "https://res.cloudinary.com/demo/image/upload";

test("production avatar URLs are accepted", () => {
    for (const url of [`${BASE}/v1798539563/avatars/6b33abc.jpg`, `${BASE}/avatars/6b33abc.png`, `${BASE}/v1/avatars/user_id-1.webp`]) assert.equal(avatarSrc(url), url, url);
});

test("development (namespaced) avatar URLs are accepted", () => {
    for (const url of [`${BASE}/v1798539563/afterrender-dev/avatars/6b33abc.jpg`, `${BASE}/my_dev-ns/avatars/6b33abc.jpeg`]) assert.equal(avatarSrc(url), url, url);
});

test("anything else is rejected", () => {
    for (const url of [
        null,
        undefined,
        42,
        "",
        "https://evil.example/image/upload/v1/avatars/x.jpg",
        "http://res.cloudinary.com/demo/image/upload/v1/avatars/x.jpg",
        `${BASE}/v1/blogs/x.jpg`,
        `${BASE}/v1/a/b/avatars/x.jpg`, // only one folder before "avatars"
        `${BASE}/v1/avatars/x.gif`,
        `${BASE}/v1/avatars/x.jpg?x=1`,
        "https://res.cloudinary.com/demo/video/upload/v1/avatars/x.jpg",
        "javascript:alert(1)//res.cloudinary.com/demo/image/upload/avatars/x.jpg",
    ])
        assert.equal(avatarSrc(url), null, String(url));
});
