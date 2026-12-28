// The $15 box on the ads page: a real order without a login, one per client by email, paid before or after
// sign-up, with or without the clip, and linked only to an account with that same verified email.
// Runs the real route and app/lib against the in-memory store (tests/support/memoryStore.mjs): no MongoDB, no emails.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import PaymentRequest from "@/app/models/PaymentRequest";
import Subscription from "@/app/models/Subscription";
import VideoRequest from "@/app/models/VideoRequest";
import Counter from "@/app/models/Counter";
import Activity from "@/app/models/Activity";
import { memoryModel } from "./support/memoryStore.mjs";
import { sent } from "@/app/lib/mailer";
import { authState } from "@/app/lib/auth";
import { POST as boxOrder } from "@/app/api/apply/test-order/route";
import { activateTestEdit, claimGuestOrders, createGuestTestOrder, getTestEdit, saveTestEditDetails } from "@/app/lib/testEdits";
import { settleOrder, setOrderStatus } from "@/app/lib/orders";

const requests = memoryModel(PaymentRequest);
const subscriptions = memoryModel(Subscription);
const videos = memoryModel(VideoRequest);
const counters = memoryModel(Counter);
memoryModel(Activity);

// Better Auth's "user" collection, read directly when a paid order looks for a login with its email
const accounts = new Map();
Object.defineProperty(mongoose.connection, "db", {
    configurable: true,
    get: () => ({ collection: () => ({ findOne: async ({ email }) => accounts.get(email) || null }) }),
});

beforeEach(() => {
    requests.clear();
    subscriptions.clear();
    videos.clear();
    counters.clear();
    accounts.clear();
    authState.reset();
    sent.length = 0;
});

const HOUR = 3600000;
const NOW = new Date("2026-12-20T12:00:00Z");
const EMAIL = "maya@example.test";
const clip = "https://drive.google.com/file/d/abc";
const verified = (id = "acc1", email = EMAIL) => ({ id, email, name: "Maya Lee", emailVerified: true });

let ip = 0;
const post = (body, headers = {}) =>
    boxOrder(
        new Request("https://example.test/api/apply/test-order", {
            method: "POST",
            headers: { "content-type": "application/json", "x-forwarded-for": `10.1.0.${++ip}`, ...headers },
            body: JSON.stringify({ name: "Maya Lee", email: EMAIL, elapsed: 5000, checkoutKey: crypto.randomUUID(), ...body }),
        })
    );
const only = () => {
    const list = requests.list();
    assert.equal(list.length, 1, "exactly one order");
    return list[0];
};

/* ---------- Ordering ---------- */

test("box: a guest order is saved for the admin, without a login, phone or brief", async () => {
    const res = await post({ footageLink: clip });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual([data.status, data.email, data.signedIn], ["created", EMAIL, false]);
    const o = only();
    assert.deepEqual([o.itemType, o.total, o.source, o.userId, o.phone, o.lastName, o.status], ["test", 15, "ads", null, "-", "Lee", "new"]);
    assert.equal(o.testEdit.footageLink, clip);
    assert.equal(o.testEdit.brief, "");
    assert.ok(sent.some((m) => m.to === "team@example.test" && /Not sent yet/.test(m.text)), "the team is told the brief is missing");
});

test("box: one per client by email; a retry or second tab never makes a second order", async () => {
    const key = crypto.randomUUID();
    assert.equal((await (await post({ checkoutKey: key })).json()).status, "created");
    assert.equal((await (await post({ checkoutKey: key })).json()).status, "created", "same attempt: same answer");
    const again = await (await post({ email: "MAYA@example.test", name: "Someone Else" })).json();
    assert.equal(again.status, "pending", "unpaid order exists: the payment link is coming");
    const o = only();
    assert.equal(o.firstName, "Maya", "never overwritten");

    // Two at once: the earlier one wins
    requests.clear();
    const [a, b] = await Promise.all([createGuestTestOrder({ name: "Maya", email: EMAIL }), createGuestTestOrder({ name: "Maya", email: EMAIL })]);
    assert.deepEqual([a.status, b.status].sort(), ["created", "pending"]);
    assert.equal(o.lastName, "Lee");
    only();
});

test("box: refused for paid orders, existing customers, bad input and bots", async () => {
    const key = crypto.randomUUID();
    await post({ checkoutKey: key });
    assert.equal((await post({ checkoutKey: key, email: "other@example.test" })).status, 409, "same attempt id, different email");
    await setOrderStatus(only()._id, "paid", { now: NOW });
    assert.equal((await post({})).status, 409, "already has their $15 video");

    requests.clear();
    await PaymentRequest.create({ firstName: "M", lastName: "L", email: EMAIL, phone: "-", itemType: "package", itemId: "ads_standard_1", itemName: "Standard · 1 video", basePrice: 39, unitPrice: 39, total: 39, status: "paid" });
    assert.equal((await post({})).status, 403, "for new clients only");

    requests.clear();
    assert.equal((await post({ email: "nope" })).status, 400);
    assert.equal((await post({ name: "" })).status, 400);
    assert.equal((await post({ footageLink: "javascript:alert(1)" })).status, 400);
    assert.equal((await post({ ar_check: "x" })).status, 400, "honeypot");
    assert.equal((await post({ elapsed: 200 })).status, 400, "too fast");
    assert.equal(requests.list().length, 0);
});

test("box: a signed-in customer orders with their account email, whatever was typed", async () => {
    authState.session = { user: { id: "acc9", email: "real@example.test", name: "Real Person", role: "customer" } };
    const data = await (await post({ email: "typed@example.test" })).json();
    assert.equal(data.signedIn, true);
    const o = only();
    assert.deepEqual([o.email, o.userId, o.firstName], ["real@example.test", "acc9", "Real"]);
});

/* ---------- Paid before or after sign-up ---------- */

test("paid before sign-up: waits for the account, emails a sign-up link once, then starts after sign-up and the brief", async () => {
    await createGuestTestOrder({ name: "Maya Lee", email: EMAIL, footageLink: clip });
    const order = only();
    const res = await setOrderStatus(order._id, "paid", { now: NOW });
    assert.equal(res.waiting, "account");
    assert.equal(res.request.status, "paid", "kept as paid, not lost");
    const signup = sent.filter((m) => m.to === EMAIL);
    assert.equal(signup.length, 1);
    assert.match(signup[0].text, /signup\?email=maya%40example.test/);
    await settleOrder(order._id, { now: NOW });
    assert.equal(sent.filter((m) => m.to === EMAIL).length, 1, "Paid clicked twice: one email");

    // Someone with a different email never sees it
    const stranger = await getTestEdit(verified("acc2", "other@example.test"));
    assert.equal(stranger.order, null);
    assert.equal((await PaymentRequest.findById(order._id)).userId, null);

    // Sign-up with the same verified email: linked, then the dashboard asks for the brief
    const later = new Date(NOW.getTime() + 5 * HOUR);
    await claimGuestOrders(verified(), later);
    assert.equal((await PaymentRequest.findById(order._id)).userId, "acc1");
    assert.equal(videos.list().length, 0, "no brief yet: not started");
    const t = await getTestEdit(verified());
    assert.equal(t.order.needsDetails, true);
    assert.equal(t.order.footageLink, clip);

    await saveTestEditDetails(verified(), { footageLink: clip, brief: "Hook and captions" }, later);
    const [video] = videos.list();
    assert.equal(video.clientId, "acc1");
    assert.equal(video.dueAt.getTime(), later.getTime() + 24 * HOUR, "the 24 hours start with the clip and brief");
    await assert.rejects(() => saveTestEditDetails(verified(), { footageLink: clip, brief: "Change" }, later), /already with our team/);
});

test("paid after sign-up (or for an email that already has a login): linked at once; waits only for the clip", async () => {
    accounts.set(EMAIL, { _id: "acc1", role: "customer", emailVerified: true });
    await createGuestTestOrder({ name: "Maya", email: EMAIL });
    const res = await settleOrder(only()._id, { now: NOW });
    assert.equal(res.waiting, "clip");
    assert.equal(res.request.userId, "acc1");
    assert.match(sent.find((m) => m.to === EMAIL).subject, /send us your clip/);

    await saveTestEditDetails(verified(), { footageLink: clip, brief: "Reel" }, NOW);
    assert.equal(videos.list().length, 1);
    assert.equal(videos.list()[0].dueAt.getTime(), NOW.getTime() + 24 * HOUR);
});

test("paid with clip and brief and a login: starts at once; an admin or editor email is never linked", async () => {
    accounts.set(EMAIL, { _id: "adm", role: "admin" });
    await createGuestTestOrder({ name: "Maya", email: EMAIL, footageLink: clip });
    const res = await settleOrder(only()._id, { now: NOW });
    assert.equal(res.waiting, "account", "the admin's account is not a customer login");
    assert.equal(res.request.userId, null);
});

test("unverified accounts are never linked to an order by email", async () => {
    await createGuestTestOrder({ name: "Maya", email: EMAIL, footageLink: clip });
    await claimGuestOrders({ ...verified(), emailVerified: false });
    assert.equal(only().userId, null);
    await assert.rejects(() => saveTestEditDetails({ ...verified(), emailVerified: false }, { footageLink: clip, brief: "x" }), /Verify your email/);
});

test("activating twice at once creates one video; moving Paid back cancels it if nobody started", async () => {
    await createGuestTestOrder({ name: "Maya", email: EMAIL, footageLink: clip }, { account: { userId: "acc1", email: EMAIL } });
    const order = only();
    await PaymentRequest.updateOne({ _id: order._id }, { $set: { status: "paid", paidAt: NOW, "testEdit.brief": "Reel" } });
    await Promise.all([activateTestEdit(order._id, NOW), activateTestEdit(order._id, NOW), claimGuestOrders(verified(), NOW)]);
    assert.equal(videos.list().filter((v) => v.status !== "cancelled").length, 1);

    await setOrderStatus(order._id, "link_sent");
    assert.equal(videos.list()[0].status, "cancelled");
    await setOrderStatus(order._id, "paid", { now: NOW });
    assert.equal(videos.list().filter((v) => v.status !== "cancelled").length, 1, "paid again: one new video");
});
