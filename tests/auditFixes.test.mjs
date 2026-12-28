// Audit fixes: the $15 credit can't also be refunded, one credit per customer even for checkouts sent at the same
// moment, a checkout retry answers with the saved (credited) total, a used package can't be taken back, an identical
// resubmit of the test edit details isn't a conflict, unverified emails own nothing, editors don't see refunds or
// prices, and the "-" placeholder last name never shows. In-memory store: no MongoDB, no emails.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import PaymentRequest from "@/app/models/PaymentRequest";
import Subscription from "@/app/models/Subscription";
import VideoRequest from "@/app/models/VideoRequest";
import Counter from "@/app/models/Counter";
import Activity from "@/app/models/Activity";
import { memoryModel } from "./support/memoryStore.mjs";
import { authState } from "@/app/lib/auth";
import { sent } from "@/app/lib/mailer";
import { POST as checkout } from "@/app/api/checkout/route";
import { clientAction, editorVideo } from "@/app/lib/videos";
import { claimGuestOrders, createGuestTestOrder, linkTestOrderAccount, saveTestEditDetails } from "@/app/lib/testEdits";
import { setOrderStatus } from "@/app/lib/orders";
import { confirmIfExistingCustomer, nextInvoiceNumber } from "@/app/lib/billing";
import { customerName } from "@/app/lib/checkout";
import { refundOpen } from "@/app/lib/testEdit";
import { ownerQuery, verifiedEmail } from "@/app/lib/owner";

// Fake credentials for the stubbed nodemailer transport (never a real mailbox)
process.env.EMAIL_USER = "team@example.test";
process.env.EMAIL_PASS = "test-only";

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

const DAY = 24 * 60 * 60 * 1000;
const EMAIL = "sam@example.test";
const user = { id: "u1", email: EMAIL, name: "Sam Lee", emailVerified: true };

// A paid $15 video from the ads page (its $15 comes off the first ads plan within 14 days)
const paidTest = async (extra = {}) =>
    PaymentRequest.create({
        firstName: "Sam",
        lastName: "Lee",
        email: EMAIL,
        phone: "-",
        userId: user.id,
        itemType: "test",
        itemId: "test_edit",
        itemName: "$15 test edit",
        basePrice: 15,
        unitPrice: 15,
        total: 15,
        source: "ads",
        status: "paid",
        paidAt: new Date(Date.now() - DAY),
        invoiceNumber: await nextInvoiceNumber(),
        testEdit: { title: "Reel", footageLink: "https://drive.google.com/x", brief: "Hook" },
        ...extra,
    });

let ip = 0;
const order = (body) =>
    checkout(
        new Request("https://example.test/api/checkout", {
            method: "POST",
            headers: { "content-type": "application/json", "x-forwarded-for": `10.9.0.${++ip}` },
            body: JSON.stringify({ firstName: "Sam", lastName: "Lee", email: EMAIL, phone: "+1 555 0100", elapsed: 5000, period: "monthly", ...body }),
        })
    );
const videoOf = (planRef, extra = {}) =>
    VideoRequest.create({ batchId: crypto.randomUUID(), clientId: user.id, clientEmail: EMAIL, clientName: "Sam Lee", title: "Reel", format: "short", brief: "Hook", footageLink: "https://drive.google.com/x", dueAt: new Date(Date.now() + DAY), planRef, ...extra });
const guestSub = () =>
    Subscription.create({ email: EMAIL, userId: null, planId: "ads_standard", planName: "Standard", periodId: "monthly", periodLabel: "Monthly", months: 1, unitPrice: 99, status: "active", startedAt: new Date(), currentPeriodStart: new Date(), currentPeriodEnd: new Date(Date.now() + 30 * DAY) });
const credited = () => requests.list().filter((r) => r.itemType === "subscription" && r.creditApplied > 0);

/* ---------- 2.1 The $15 can't be both a credit and a refund ---------- */

test("refund: a $15 video already taken off a plan as a credit can't be refunded too", async () => {
    const test15 = await paidTest();
    await PaymentRequest.create({ firstName: "Sam", lastName: "Lee", email: EMAIL, phone: "-", userId: user.id, itemType: "subscription", itemId: "ads_standard", itemName: "Standard", basePrice: 99, unitPrice: 99, total: 84, creditApplied: 15, creditFrom: test15.invoiceNumber, source: "ads", status: "new" });
    const video = await videoOf({ kind: "test", id: String(test15._id), name: "$15 test edit" }, { status: "review", reviewAt: new Date(), firstDeliveredAt: new Date() });

    await assert.rejects(() => clientAction(user, String(video._id), "refund", { method: "paypal", details: "sam@paypal.test" }), /already taken off your plan as a credit/);
    assert.equal((await PaymentRequest.findById(test15._id).lean()).refund, undefined, "the refund request is taken back");
    assert.equal((await VideoRequest.findById(video._id).lean()).status, "review", "the video is unchanged");
});

/* ---------- The 3-day refund window ---------- */

const HOUR = 60 * 60 * 1000;
const deliveredTest = async (deliveredAt) => {
    const test15 = await paidTest();
    const video = await videoOf({ kind: "test", id: String(test15._id), name: "$15 test edit" }, { status: "review", reviewAt: deliveredAt, firstDeliveredAt: deliveredAt });
    return { test15, video };
};
const refundInput = { method: "paypal", details: "sam@paypal.test" };

test("refund window: allowed within 3 days of the first delivery, still waiting for the admin", async () => {
    // Recent, so the 7-day auto-approve (run against the real clock) hasn't closed the review yet
    const deliveredAt = new Date(Date.now() - 2 * HOUR);
    const { test15, video } = await deliveredTest(deliveredAt);
    const justInside = new Date(deliveredAt.getTime() + 72 * HOUR - 60 * 1000);
    await clientAction(user, String(video._id), "refund", refundInput, justInside);
    const saved = await PaymentRequest.findById(test15._id).lean();
    assert.equal(saved.refund.status, "requested", "a request only: the admin refunds by hand");
    assert.equal(saved.status, "paid");
    assert.equal((await VideoRequest.findById(video._id).lean()).refund, "requested");
});

test("refund window: refused (409) once 3 days have passed; nothing changes", async () => {
    // Recent, so the 7-day auto-approve (run against the real clock) hasn't closed the review yet
    const deliveredAt = new Date(Date.now() - 2 * HOUR);
    const { test15, video } = await deliveredTest(deliveredAt);
    const late = new Date(deliveredAt.getTime() + 72 * HOUR + 60 * 1000);
    await assert.rejects(
        () => clientAction(user, String(video._id), "refund", refundInput, late),
        (err) => err.status === 409 && /3-day refund window has passed/.test(err.message)
    );
    assert.equal((await PaymentRequest.findById(test15._id).lean()).refund, undefined);
    assert.equal((await VideoRequest.findById(video._id).lean()).refund || "", "");
});

test("refund window: the dashboard hides the refund option after 3 days", () => {
    const deliveredAt = new Date("2026-12-20T12:00:00Z");
    const v = { test: true, refund: "", refundUntil: new Date(deliveredAt.getTime() + 72 * HOUR) };
    assert.equal(refundOpen(v, new Date(deliveredAt.getTime() + 71 * HOUR)), true);
    assert.equal(refundOpen(v, new Date(deliveredAt.getTime() + 73 * HOUR)), false);
    assert.equal(refundOpen({ ...v, refund: "requested" }, deliveredAt), false, "already asked");
    assert.equal(refundOpen({ ...v, refundUntil: null }, deliveredAt), false, "not delivered yet");
    assert.equal(refundOpen({ ...v, test: false }, deliveredAt), false, "plan videos have no refund");
});

/* ---------- 2.2 / 2.3 One credit per customer; a retry answers with the saved total ---------- */

test("checkout: two checkouts at the same moment never both get the credit", async () => {
    await paidTest();
    authState.session = { user };
    const [a, b] = await Promise.all([order({ plan: "ads_standard", checkoutKey: crypto.randomUUID() }), order({ plan: "ads_premium", checkoutKey: crypto.randomUUID() })]);
    assert.deepEqual([a.status, b.status], [200, 200]);
    assert.equal(credited().length, 1, "exactly one order keeps the credit");
    const [x, y] = [await a.json(), await b.json()];
    assert.equal([x.item.credit || 0, y.item.credit || 0].filter(Boolean).length, 1, "only one answer shows a credit");
    for (const r of requests.list().filter((r) => r.itemType === "subscription")) {
        assert.equal(r.total + (r.creditApplied || 0), r.unitPrice, "each saved total matches its credit");
    }
});

test("checkout: a retry with the same attempt id answers with the saved, credited total", async () => {
    const test15 = await paidTest();
    authState.session = { user };
    const checkoutKey = crypto.randomUUID();
    const first = await (await order({ plan: "ads_standard", checkoutKey })).json();
    assert.equal(first.item.credit, 15);

    const again = await (await order({ plan: "ads_standard", checkoutKey })).json();
    assert.equal(again.success, true);
    assert.equal(again.item.total, first.item.total, "same total as the saved order, not the full price");
    assert.equal(again.item.credit, 15);
    assert.match(again.item.creditLabel, new RegExp(test15.invoiceNumber));
    assert.equal(requests.list().filter((r) => r.itemType === "subscription").length, 1, "no second order");
});

test("checkout: the credit is dropped when its $15 order was refunded", async () => {
    await paidTest({ refund: { status: "requested", method: "paypal", details: "x", reason: "", requestedAt: new Date(), refundedAt: null } });
    authState.session = { user };
    const res = await (await order({ plan: "ads_standard", checkoutKey: crypto.randomUUID() })).json();
    assert.equal(res.item.credit || 0, 0);
    assert.equal(credited().length, 0);
});

/* ---------- 2.4 A used package can't be taken back ---------- */

test("unsettle: a package with requested videos can't be moved back from Paid", async () => {
    const pack = await PaymentRequest.create({ firstName: "Sam", lastName: "Lee", email: EMAIL, phone: "-", userId: user.id, itemType: "package", itemId: "ads_standard_5", itemName: "Standard · 5 videos", basePrice: 199, unitPrice: 199, total: 199, source: "ads", status: "paid", paidAt: new Date(), invoiceNumber: await nextInvoiceNumber() });
    await videoOf({ kind: "package", id: String(pack._id), name: pack.itemName }, { status: "queued" });

    await assert.rejects(() => setOrderStatus(pack._id, "new"), (err) => err.status === 409 && /already requested from this package/.test(err.message));
    assert.equal((await PaymentRequest.findById(pack._id).lean()).status, "paid");

    // Once its videos are cancelled, it can be taken back
    await VideoRequest.updateMany({ "planRef.id": String(pack._id) }, { $set: { status: "cancelled" } });
    await setOrderStatus(pack._id, "new");
    assert.equal((await PaymentRequest.findById(pack._id).lean()).status, "new");
});

/* ---------- 3.3 Same details sent twice ---------- */

test("test edit details: sending the same details twice isn't a conflict", async () => {
    await createGuestTestOrder({ name: "Sam Lee", email: EMAIL }, { account: { userId: user.id, email: EMAIL } });
    const details = { footageLink: "https://drive.google.com/x", brief: "Hook and captions" };
    await saveTestEditDetails(user, details);
    await saveTestEditDetails(user, details);
    assert.equal(requests.list()[0].testEdit.brief, "Hook and captions");
});

/* ---------- 3.1 / 3.2 Unverified emails own nothing ---------- */

test("ownership: an unverified email matches only orders linked to the account", () => {
    assert.deepEqual(ownerQuery({ id: "u1", email: "Sam@Example.test", emailVerified: true }), { $or: [{ userId: "u1" }, { email: "sam@example.test" }] });
    assert.deepEqual(ownerQuery({ id: "u1", email: EMAIL, emailVerified: false }), { userId: "u1" });
    assert.deepEqual(ownerQuery({ id: "u1", email: EMAIL }), { userId: "u1" });
    assert.equal(verifiedEmail({ email: EMAIL }), null);
});

test("ownership: an unverified account can't claim or be linked to guest orders and subscriptions", async () => {
    await createGuestTestOrder({ name: "Sam Lee", email: EMAIL });
    const [guest] = requests.list();
    await PaymentRequest.updateOne({ _id: guest._id }, { $set: { status: "paid", paidAt: new Date() } });
    await guestSub();

    accounts.set(EMAIL, { _id: "u1", role: "customer", emailVerified: false });
    await claimGuestOrders({ ...user, emailVerified: false });
    assert.equal(await linkTestOrderAccount(guest._id), null);
    assert.equal((await confirmIfExistingCustomer(guest._id)).existing, false);
    assert.equal((await PaymentRequest.findById(guest._id).lean()).userId, null);
    assert.equal(subscriptions.list()[0].userId, null);

    // Verified: both the order and the subscription are linked
    await claimGuestOrders(user);
    assert.equal((await PaymentRequest.findById(guest._id).lean()).userId, "u1");
    assert.equal(subscriptions.list()[0].userId, "u1");
});

test("claimGuestOrders: links an unlinked subscription even when no order is left to link", async () => {
    await guestSub();
    await claimGuestOrders(user);
    assert.equal(subscriptions.list()[0].userId, "u1");
});

/* ---------- 4.1 / 3.4 What editors and invoices show ---------- */

test("editorVideo: no refund state and no price", () => {
    const v = editorVideo({ _id: "v1", title: "Reel", format: "short", status: "delivered", refund: "requested", planRef: { kind: "test", id: "o1", planId: null }, clientName: "Sam", clientEmail: EMAIL });
    assert.equal("refund" in v, false);
    assert.equal("refundUntil" in v, false);
    for (const key of ["price", "total", "unitPrice", "creditApplied"]) assert.equal(key in v, false, `no ${key}`);
    assert.equal(v.test, true);
});

test("customerName: leaves out the '-' placeholder last name", () => {
    assert.equal(customerName("Maya", "-"), "Maya");
    assert.equal(customerName("Maya", "Lee"), "Maya Lee");
    assert.equal(customerName(" Maya ", ""), "Maya");
    assert.equal(customerName("", "-"), "");
});
