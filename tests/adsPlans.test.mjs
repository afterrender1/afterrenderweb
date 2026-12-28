// Ads page plans (Standard, Premium, Dedicated Editor and their 1 / 5 video packs): the catalog and checkout
// prices, video limits, the 14-day credit toward a first monthly plan, the one "order is paid" function and
// renewals staying inside their plan family. In-memory store (tests/support/memoryStore.mjs): no MongoDB.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import PaymentRequest from "@/app/models/PaymentRequest";
import Subscription from "@/app/models/Subscription";
import VideoRequest from "@/app/models/VideoRequest";
import Counter from "@/app/models/Counter";
import Activity from "@/app/models/Activity";
import { memoryModel } from "./support/memoryStore.mjs";
import { ADS_TIERS, adsScopeFor, catalogFor, planFamily, resolveAdsItem } from "@/app/lib/adsPlans";
import { resolveCheckoutItem } from "@/app/lib/checkout";
import { defaultDueAt, packageFormat, packageVideos, planFormats, planRank } from "@/app/lib/videoPlans";
import { ADS_CREDIT_DAYS, creditFor } from "@/app/lib/testEdits";
import { settleOrder, setOrderStatus } from "@/app/lib/orders";
import { BillingError, adminSubscriptionAction, createRenewalRequest, nextInvoiceNumber, renewalCatalog } from "@/app/lib/billing";

const requests = memoryModel(PaymentRequest);
const subscriptions = memoryModel(Subscription);
const videos = memoryModel(VideoRequest);
const counters = memoryModel(Counter);
memoryModel(Activity);

// confirmIfExistingCustomer reads Better Auth's "user" collection directly: nobody has a login here
Object.defineProperty(mongoose.connection, "db", {
    configurable: true,
    get: () => ({ collection: () => ({ findOne: async () => null }) }),
});

beforeEach(() => {
    requests.clear();
    subscriptions.clear();
    videos.clear();
    counters.clear();
});

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-20T12:00:00Z");
const daysAgo = (n) => new Date(NOW.getTime() - n * DAY);
const user = { id: "u1", email: "sam@example.test" };
const contact = { firstName: "Sam", lastName: "Lee", email: user.email, phone: "+1 555 0100", userId: user.id };

// A paid (or open) order of a checkout item, as checkout stores it
async function orderOf(plan, { period, paidAt = daysAgo(1), status = "paid", ...extra } = {}) {
    const item = plan === "test" ? null : resolveCheckoutItem({ plan, period });
    const base = item
        ? {
              itemType: item.type,
              itemId: item.id,
              itemName: item.name,
              periodId: item.periodId,
              periodLabel: item.periodLabel,
              billingCycle: item.billingCycle,
              months: item.months,
              basePrice: item.basePrice,
              unitPrice: item.unitPrice,
              total: item.total,
              ...(item.source ? { source: item.source } : {}),
          }
        : { itemType: "test", itemId: "test_edit", itemName: "$15 test edit", basePrice: 15, unitPrice: 15, total: 15, testEdit: { title: "Reel", footageLink: "https://drive.google.com/x", brief: "Hook" } };
    return PaymentRequest.create({ ...contact, ...base, status, paidAt: status === "paid" ? paidAt : null, invoiceNumber: await nextInvoiceNumber(), ...extra });
}
const monthly = (tier) => resolveAdsItem({ plan: `ads_${tier}`, period: "monthly" });

/* ---------- Catalog and checkout prices ---------- */

test("catalog: monthly, quarterly (15% off) and pack prices are the agreed ones", () => {
    const p = (plan, period) => resolveCheckoutItem({ plan, period });
    assert.equal(p("ads_standard", "monthly").total, 399);
    assert.deepEqual([p("ads_standard", "quarterly").unitPrice, p("ads_standard", "quarterly").total], [339, 1017]);
    assert.equal(p("ads_premium", "monthly").total, 1199);
    assert.deepEqual([p("ads_premium", "quarterly").unitPrice, p("ads_premium", "quarterly").total], [1019, 3057]);
    assert.equal(p("ads_dedicated", "monthly").total, 1999);
    assert.equal(p("ads_dedicated", "quarterly").periodId, "monthly", "Dedicated is monthly only");
    assert.equal(p("ads_dedicated").periods.length, 1);
    assert.equal(p("ads_standard", "semiAnnual").periodId, "monthly", "no Semi-Annual on the ads plans");
    assert.deepEqual(
        ["ads_standard_1", "ads_standard_5", "ads_premium_1", "ads_premium_5"].map((id) => [p(id).type, p(id).total]),
        [
            ["package", 39],
            ["package", 179],
            ["package", 89],
            ["package", 399],
        ]
    );
    assert.equal(p("ads_dedicated_1"), null, "Dedicated has no packs");
    assert.equal(p("ads_nope"), null);
});

test("catalog: the admin Event discount never applies to ads plans; /pricing plans are unchanged", () => {
    const opts = { discountPercent: 20 };
    assert.equal(resolveCheckoutItem({ plan: "ads_standard", period: "monthly" }, opts).total, 399);
    assert.equal(resolveCheckoutItem({ plan: "ads_premium_5" }, opts).total, 399);
    const basic = resolveCheckoutItem({ plan: "basic", period: "monthly" }, opts);
    assert.equal(basic.discountPercent, 20);
    assert.equal(basic.source, undefined);
    assert.equal(planFamily("basic"), "site");
    assert.equal(planFamily("ads_premium_1"), "ads");
});

test("videos: formats, pack sizes and due times per tier", () => {
    assert.deepEqual(planFormats("ads_standard"), ["short", "long"]);
    assert.deepEqual(planFormats("ads_dedicated"), ["short", "long"]);
    assert.equal(planRank("ads_premium"), 2);
    assert.equal(packageVideos("ads_standard_1"), 1);
    assert.equal(packageVideos("ads_premium_5"), 5);
    assert.equal(packageVideos("short5"), 5, "On Demand packs unchanged");
    assert.equal(packageVideos("ads_standard"), 0, "a monthly plan isn't a pack");
    assert.equal(packageFormat("ads_premium_5"), "short");
    const from = new Date("2026-12-01T00:00:00Z");
    const hours = (d) => (d - from) / 3600000;
    assert.equal(hours(defaultDueAt({ kind: "subscription", planId: "ads_standard" }, "short", from)), 48);
    assert.equal(hours(defaultDueAt({ kind: "subscription", planId: "ads_standard" }, "long", from)), 72);
    assert.equal(hours(defaultDueAt({ kind: "subscription", planId: "ads_premium" }, "short", from)), 24);
    assert.equal(hours(defaultDueAt({ kind: "subscription", planId: "ads_dedicated" }, "long", from)), 72);
    assert.equal(hours(defaultDueAt({ kind: "package", itemId: "ads_standard_5" }, "short", from)), 48);
    assert.equal(hours(defaultDueAt({ kind: "package", itemId: "ads_premium_1" }, "short", from)), 24);
    assert.equal(adsScopeFor("ads_premium_5").tier, "Premium");
    assert.equal(adsScopeFor("basic"), null);
    assert.ok(!JSON.stringify(adsScopeFor("ads_standard")).includes("$"), "the editor scope carries no prices");
});

/* ---------- Credit toward the first ads monthly plan ---------- */

test("credit: a $15 video paid 13 days ago comes off; 15 days ago it doesn't", async () => {
    await orderOf("test", { paidAt: daysAgo(13) });
    const c = await creditFor(user, monthly("standard"), NOW);
    assert.equal(c.amount, 15);
    assert.equal(c.label, "Your $15 video");
    assert.ok(c.from);

    requests.clear();
    await orderOf("test", { paidAt: daysAgo(ADS_CREDIT_DAYS + 1) });
    assert.equal((await creditFor(user, monthly("standard"), NOW)).amount, 0);
});

test("credit: a pack only counts toward the same or a higher tier, capped at the plan total", async () => {
    await orderOf("ads_premium_5", { paidAt: daysAgo(2) });
    assert.equal((await creditFor(user, monthly("standard"), NOW)).amount, 0, "Premium pack → Standard plan: no credit");
    assert.equal((await creditFor(user, monthly("premium"), NOW)).amount, 399);

    requests.clear();
    await orderOf("ads_standard_5", { paidAt: daysAgo(2) });
    const c = await creditFor(user, monthly("premium"), NOW);
    assert.equal(c.amount, 179);
    assert.equal(c.label, "Your Standard · 5 videos");
    const quarterly = resolveAdsItem({ plan: "ads_standard", period: "quarterly" });
    assert.equal((await creditFor(user, quarterly, NOW)).amount, 179, "quarterly gets it off the first invoice too");
});

test("credit: On Demand packs, refunds, renewals and unpaid orders never count; only the latest purchase does", async () => {
    await orderOf("short5", { paidAt: daysAgo(1) });
    await orderOf("test", { paidAt: daysAgo(3), refund: { status: "requested", method: "paypal" } });
    await orderOf("ads_standard_1", { status: "link_sent" });
    assert.equal((await creditFor(user, monthly("premium"), NOW)).amount, 0);

    const t = await orderOf("test", { paidAt: daysAgo(4) });
    await VideoRequest.create({ batchId: "b", clientId: user.id, clientEmail: user.email, title: "T", format: "short", footageLink: "https://x", dueAt: NOW, planRef: { kind: "test", id: String(t._id), name: "Test" }, refund: "refunded" });
    assert.equal((await creditFor(user, monthly("premium"), NOW)).amount, 0, "a refunded test video doesn't count");

    await orderOf("test", { paidAt: daysAgo(10) });
    await orderOf("ads_standard_1", { paidAt: daysAgo(5) });
    const c = await creditFor(user, monthly("premium"), NOW);
    assert.equal(c.amount, 39, "the latest eligible purchase (the $39 video), not the older $15 one");
});

test("credit: once per customer, first ads plan only, and only for ads monthly plans", async () => {
    await orderOf("test", { paidAt: daysAgo(2) });
    assert.equal((await creditFor(user, resolveAdsItem({ plan: "ads_standard_1" }), NOW)).amount, 0, "no credit on a pack");
    await orderOf("ads_standard", { period: "monthly", status: "new", creditApplied: 15 });
    assert.equal((await creditFor(user, monthly("standard"), NOW)).amount, 0, "already used on an open order");

    requests.clear();
    await orderOf("test", { paidAt: daysAgo(2) });
    await Subscription.create({ userId: user.id, email: user.email, customerName: "Sam Lee", planId: "ads_standard", planName: "Standard Plan", periodId: "monthly", periodLabel: "Monthly", months: 1, unitPrice: 399, startedAt: daysAgo(40), currentPeriodStart: daysAgo(40), currentPeriodEnd: daysAgo(10) });
    assert.equal((await creditFor(user, monthly("premium"), NOW)).amount, 0, "had an ads plan before");
    assert.equal((await creditFor({}, monthly("premium"), NOW)).amount, 0, "signed-out: no credit");
});

/* ---------- One "order is paid" function ---------- */

test("settleOrder: marks paid once, sets the plan up, and is safe to call again", async () => {
    const r = await orderOf("ads_premium", { period: "quarterly", status: "link_sent" });
    const first = await settleOrder(r._id, { now: NOW });
    assert.equal(first.request.status, "paid");
    assert.equal(first.waiting, null);
    const subs = subscriptions.list();
    assert.equal(subs.length, 1);
    assert.equal(subs[0].planId, "ads_premium");
    assert.equal(subs[0].months, 3);

    const again = await settleOrder(r._id, { now: new Date(NOW.getTime() + DAY) });
    assert.equal(new Date(again.request.paidAt).getTime(), NOW.getTime(), "paidAt is the first payment");
    assert.equal(subscriptions.list().length, 1, "no second subscription");

    // Taken back: the subscription goes, the order is open again
    await setOrderStatus(r._id, "link_sent");
    assert.equal(subscriptions.list().length, 0);
    assert.equal((await PaymentRequest.findById(r._id)).status, "link_sent");
});

test("settleOrder: a paid $15 video without a dashboard login waits for the account instead of failing", async () => {
    const r = await orderOf("test", { status: "new", userId: null });
    const res = await setOrderStatus(r._id, "paid", { now: NOW });
    assert.equal(res.waiting, "account");
    assert.equal(res.request.status, "paid");
    assert.equal(videos.list().length, 0);

    // With a login the video goes to Production (once)
    const s = await orderOf("test", { status: "new" });
    await settleOrder(s._id, { now: NOW });
    await settleOrder(s._id, { now: NOW });
    assert.equal(videos.list().length, 1);
    assert.equal(videos.list()[0].planRef.kind, "test");
});

test("settleOrder: an ads pack becomes a pack with its video count", async () => {
    const r = await orderOf("ads_standard_5", { status: "new" });
    const res = await settleOrder(r._id, { now: NOW });
    assert.equal(res.request.status, "paid");
    assert.equal(res.request.source, "ads");
    assert.equal(packageVideos(res.request.itemId), 5);
    assert.equal(subscriptions.list().length, 0, "a pack is not a subscription");
    await assert.rejects(() => setOrderStatus(r._id, "bogus"), BillingError);
});

/* ---------- Renewals stay in their plan family ---------- */

async function adsSubscription(planId = "ads_standard") {
    const r = await orderOf(planId, { period: "monthly", status: "new" });
    await settleOrder(r._id, { now: NOW });
    return subscriptions.list()[0];
}

test("renewals: an ads plan renews or changes only to ads plans; customers can't switch to Dedicated", async () => {
    const sub = await adsSubscription();
    await assert.rejects(() => createRenewalRequest(sub._id, { planId: "basic", periodId: "monthly" }, "customer"), BillingError);
    await assert.rejects(() => createRenewalRequest(sub._id, { planId: "ads_dedicated", periodId: "monthly" }, "customer"), /Book a call/);
    await assert.rejects(() => adminSubscriptionAction(sub._id, { action: "change", planId: "plus", periodId: "monthly" }), BillingError);

    const { request } = await createRenewalRequest(sub._id, { planId: "ads_premium", periodId: "quarterly" }, "customer");
    assert.equal(request.itemId, "ads_premium");
    assert.equal(request.total, 3057);
    assert.equal(request.source, "ads");
    assert.equal(request.kind, "renewal");
});

test("renewals: the admin can move an ads customer to Dedicated", async () => {
    const sub = await adsSubscription();
    const { request } = await createRenewalRequest(sub._id, { planId: "ads_dedicated", periodId: "monthly" }, "admin");
    assert.equal(request.total, 1999);
});

test("renewal catalog: both families, pickers only show the subscription's own", async () => {
    const catalog = await renewalCatalog();
    assert.ok(catalog.some((c) => c.planId === "basic" && c.family === "site"));
    assert.equal(catalog.filter((c) => c.family === "ads").length, ADS_TIERS.reduce((n, t) => n + t.periods.length, 0));
    assert.ok(catalogFor(catalog, "plus").every((c) => c.family === "site"));
    const ads = catalogFor(catalog, "ads_standard", { customer: true });
    assert.ok(ads.every((c) => c.family === "ads"));
    assert.ok(!ads.some((c) => c.planId === "ads_dedicated"), "customers don't see Dedicated unless they're on it");
    assert.ok(catalogFor(catalog, "ads_dedicated", { customer: true }).some((c) => c.planId === "ads_dedicated"));
});
