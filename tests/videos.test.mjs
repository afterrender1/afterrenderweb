// Video workflow: request validation, plan rules, due dates and emails (pure parts; the database steps are
// covered end to end against the development database)
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRequest, cleanLink, pickSource, monthStart, deliveredThisMonth, VideoError, monthRange, encodeCursor, decodeCursor, currentFilter } from "@/app/lib/videos";
import { defaultDueAt, planFormats, packageFormat, MAX_VIDEOS_PER_REQUEST } from "@/app/lib/videoPlans";
import { isLate, dueText } from "@/app/lib/videoStatus";
import * as mails from "@/app/lib/videoEmails";
import { easternParts } from "@/app/lib/subscriptions";

const H = 3600 * 1000;
const valid = { title: "Spring sale", format: "short", count: 2, footageLink: "https://drive.google.com/x", referenceLink: "", brief: "Fast cuts" };

test("request form: valid input is cleaned", () => {
    const r = parseRequest(valid);
    assert.equal(r.title, "Spring sale");
    assert.equal(r.count, 2);
    assert.equal(r.footageLink, "https://drive.google.com/x");
    assert.equal(r.referenceLink, "");
});

test("request form: every bad field is refused with a clear message", () => {
    const bad = [
        [{ title: "" }, /title/i],
        [{ title: "x".repeat(121) }, /under 120/],
        [{ format: "music" }, /video type/i],
        [{ count: 0 }, /1 to 10/],
        [{ count: MAX_VIDEOS_PER_REQUEST + 1 }, /1 to 10/],
        [{ count: 1.5 }, /1 to 10/],
        [{ footageLink: "" }, /Footage link is required/],
        [{ footageLink: "drive.google.com/x" }, /https/],
        [{ footageLink: "javascript:alert(1)" }, /https/],
        [{ referenceLink: "ftp://x.com/a" }, /https/],
        [{ brief: "x".repeat(3001) }, /under 3000/],
    ];
    for (const [patch, message] of bad) {
        assert.throws(() => parseRequest({ ...valid, ...patch }), (err) => err instanceof VideoError && err.status === 400 && message.test(err.message), JSON.stringify(patch));
    }
});

test("links: only http(s) are accepted", () => {
    assert.equal(cleanLink("https://www.dropbox.com/s/abc"), "https://www.dropbox.com/s/abc");
    assert.equal(cleanLink(""), "");
    assert.throws(() => cleanLink("data:text/html,hi", { required: true }), VideoError);
});

test("plans: weddings only on Plus and Ultra; packages cover one format", () => {
    assert.deepEqual(planFormats("basic").sort(), ["long", "short"]);
    assert.ok(planFormats("plus").includes("wedding"));
    assert.ok(planFormats("ultra").includes("wedding"));
    assert.equal(packageFormat("short10"), "short");
    assert.equal(packageFormat("realEstate5"), "realEstate");
    assert.equal(packageFormat("youtube2"), "long");
    assert.equal(packageFormat("unknown"), null);
});

test("billing source: best subscription first, then a package with room", () => {
    const access = {
        subscriptions: [
            { kind: "subscription", id: "u", planId: "ultra", formats: planFormats("ultra") },
            { kind: "subscription", id: "b", planId: "basic", formats: planFormats("basic") },
        ],
        packages: [
            { kind: "package", id: "p0", itemId: "realEstate5", remaining: 0, formats: ["realEstate"] },
            { kind: "package", id: "p1", itemId: "realEstate10", remaining: 3, formats: ["realEstate"] },
        ],
    };
    assert.equal(pickSource(access, "short").id, "u");
    assert.equal(pickSource(access, "wedding").id, "u");
    assert.equal(pickSource(access, "realEstate").id, "p1");
    assert.equal(pickSource({ subscriptions: [access.subscriptions[1]], packages: [] }, "wedding"), null);
});

test("due dates follow the plan and format", () => {
    const from = new Date("2026-12-01T12:00:00Z");
    assert.equal(defaultDueAt({ kind: "subscription", planId: "basic" }, "short", from) - from, 24 * H);
    assert.equal(defaultDueAt({ kind: "subscription", planId: "basic" }, "long", from) - from, 72 * H);
    assert.equal(defaultDueAt({ kind: "subscription", planId: "ultra" }, "short", from) - from, 12 * H);
    assert.equal(defaultDueAt({ kind: "subscription", planId: "plus" }, "wedding", from) - from, 240 * H);
    assert.equal(defaultDueAt({ kind: "package", itemId: "youtube4" }, "long", from) - from, 120 * H);
});

test("month start is midnight US Eastern on the 1st, summer and winter", () => {
    for (const now of [new Date("2026-07-15T12:00:00Z"), new Date("2026-12-23T12:00:00Z"), new Date("2026-03-01T06:00:00Z")]) {
        const start = monthStart(now);
        const p = easternParts(start);
        assert.equal(p.d, 1);
        assert.equal(p.h, 0);
    }
    const videos = [
        { firstDeliveredAt: new Date("2026-12-02T00:00:00Z"), status: "delivered" },
        { firstDeliveredAt: new Date("2026-11-30T12:00:00Z"), status: "delivered" },
        { firstDeliveredAt: new Date("2026-12-05T00:00:00Z"), status: "cancelled" },
        { firstDeliveredAt: null, status: "editing" },
    ];
    assert.equal(deliveredThisMonth(videos, new Date("2026-12-23T12:00:00Z")), 1);
});

test("late: only unfinished work past its due date", () => {
    const now = Date.parse("2026-12-10T12:00:00Z");
    const past = new Date(now - H);
    assert.equal(isLate({ status: "editing", dueAt: past }, now), true);
    assert.equal(isLate({ status: "review", dueAt: past }, now), false);
    assert.equal(isLate({ status: "delivered", dueAt: past }, now), false);
    assert.equal(dueText({ dueAt: past }, now), "1h late");
    assert.equal(dueText({ dueAt: new Date(now + 3 * 24 * H) }, now), "in 3d");
});

test("emails escape what the customer typed and carry the links", () => {
    const video = { title: "<b>Promo</b>", format: "short", dueAt: new Date("2026-12-10T15:00:00Z") };
    const ready = mails.readyForReviewEmail({ name: "Sam Lee", video, link: "https://frame.io/x?a=1&b=2", note: "v1 <script>", updated: false, url: "https://site/dashboard/edits" });
    assert.match(ready.subject, /Your video is ready/);
    assert.ok(!ready.html.includes("<b>Promo</b>") && ready.html.includes("&lt;b&gt;Promo&lt;/b&gt;"));
    assert.ok(!ready.html.includes("<script>"));
    assert.ok(ready.html.includes("https://frame.io/x?a=1&amp;b=2"));
    assert.match(ready.text, /https:\/\/frame\.io\/x\?a=1&b=2/);

    const changes = mails.changesRequestedEmail({ name: "Ed", client: { name: "Sam", email: "s@x.com" }, video, note: "Cut <i>this</i>", url: "https://site/editor" });
    assert.ok(changes.html.includes("Cut &lt;i&gt;this&lt;/i&gt;"));
    const team = mails.teamNewRequestEmail({ client: { name: "", email: "s@x.com" }, videos: [video, video], editorName: "", url: "https://site/admin/production" });
    assert.match(team.subject, /\(2\)/);
    assert.match(team.html, /No editor is assigned/);
    const invite = mails.editorInviteEmail({ name: "Ed", url: "https://site/reset-password?token=t&invite=1", hours: 72 });
    assert.match(invite.text, /72 hours/);
});

test("history: month range in US Eastern, cursor round trip, bad input rejected", () => {
    assert.equal(monthRange(""), null);
    const dec = monthRange("2026-12");
    assert.equal(dec.start.toISOString(), "2026-12-01T05:00:00.000Z"); // EST
    assert.equal(dec.end.toISOString(), "2027-01-01T05:00:00.000Z");
    const jul = monthRange("2026-07");
    assert.equal(jul.start.toISOString(), "2026-07-01T04:00:00.000Z"); // EDT
    assert.equal(jul.end.toISOString(), "2026-08-01T04:00:00.000Z");
    for (const bad of ["2026-13", "26-01", "2026-1", "x"]) assert.throws(() => monthRange(bad), VideoError);

    const v = { _id: "65a1b2c3d4e5f6a7b8c9d0e1", deliveredAt: new Date("2026-12-20T10:00:00Z") };
    const c = decodeCursor(encodeCursor(v));
    assert.equal(c.at.toISOString(), "2026-12-20T10:00:00.000Z");
    assert.equal(String(c.id), v._id);
    assert.equal(decodeCursor(""), null);
    for (const bad of ["abc", "123_xyz", "1_65a1b2c3d4e5f6a7b8c9d0e1;", "1_{$gt:1}"]) assert.throws(() => decodeCursor(bad), VideoError);

    const now = new Date("2026-12-23T12:00:00Z");
    const f = currentFilter({ editorId: "e1" }, now, { cancelled: false });
    assert.equal(f.editorId, "e1");
    assert.equal(f.$or.length, 2);
    assert.equal(f.$or[1].deliveredAt.$gte.toISOString(), "2026-12-09T12:00:00.000Z");
});
