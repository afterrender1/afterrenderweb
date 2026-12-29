// Admin → Clients → one customer (GET /api/admin/users/[id]) and the Active plan badge rule.
// The route is admin only, answers 404 for a malformed or unknown id (and for the admin's / editors' accounts),
// leaves refunded $15 orders out of the lifetime total, and never returns passwords or refund payout details.
// In-memory store: no MongoDB, no emails.
import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { ObjectId } from "mongodb";
import PaymentRequest from "@/app/models/PaymentRequest";
import Subscription from "@/app/models/Subscription";
import Onboarding from "@/app/models/Onboarding";
import EditItem from "@/app/models/EditItem";
import VideoRequest from "@/app/models/VideoRequest";
import Activity from "@/app/models/Activity";
import Counter from "@/app/models/Counter";
import SupportTicket from "@/app/models/SupportTicket";
import { memoryModel, matches } from "./support/memoryStore.mjs";
import { GET as getCustomer } from "@/app/api/admin/users/[id]/route";
import { GET as listCustomers } from "@/app/api/admin/users/route";
import { LIVE_PLAN_STATES, activePlanOf, hasActivePlanBadge, planBadgeLabel } from "@/app/lib/subscriptions";
import { lifetimePaid } from "@/app/lib/adminCustomers";
import { nextInvoiceNumber } from "@/app/lib/billing";

const stores = [PaymentRequest, Subscription, Onboarding, EditItem, VideoRequest, Activity, Counter, SupportTicket].map(memoryModel);

// Better Auth's "user" and "session" collections, read directly by the route
const users = [];
Object.defineProperty(mongoose.connection, "db", {
    configurable: true,
    get: () => ({
        collection: (name) =>
            name === "user"
                ? {
                      findOne: async (q) => users.find((u) => matches(u, q)) || null,
                      find: (q) => {
                          const cursor = { sort: () => cursor, limit: () => cursor, toArray: async () => users.filter((u) => matches(u, q)) };
                          return cursor;
                      },
                  }
                : { aggregate: () => ({ toArray: async () => [] }) },
    }),
});

const DAY = 24 * 60 * 60 * 1000;
const EMAIL = "sam@example.test";
const customerId = new ObjectId();
const editorId = new ObjectId();

beforeEach(() => {
    for (const s of stores) s.clear();
    users.length = 0;
    users.push(
        { _id: customerId, name: "Sam Lee", email: EMAIL, emailVerified: true, createdAt: new Date(Date.now() - 30 * DAY), editorId: String(editorId), password: "hash-secret" },
        { _id: editorId, name: "Eddie Editor", email: "eddie@example.test", role: "editor" },
        { _id: new ObjectId(), name: "Admin", email: "admin@example.test", role: "admin" }
    );
    globalThis.__testAdminRequest = undefined;
});
after(() => {
    globalThis.__testAdminRequest = undefined;
});

const call = (id) => getCustomer(new Request(`http://localhost/api/admin/users/${id}`), { params: Promise.resolve({ id }) });

const order = async (extra) =>
    PaymentRequest.create({
        firstName: "Sam",
        lastName: "Lee",
        email: EMAIL,
        phone: "-",
        userId: String(customerId),
        basePrice: extra.total,
        unitPrice: extra.total,
        invoiceNumber: await nextInvoiceNumber(),
        ...extra,
    });

const sub = (extra = {}) => ({
    planId: "ads_standard",
    planName: "Standard",
    periodId: "monthly",
    periodLabel: "Monthly",
    months: 1,
    unitPrice: 399,
    status: "active",
    startedAt: new Date(Date.now() - 5 * DAY),
    currentPeriodStart: new Date(Date.now() - 5 * DAY),
    currentPeriodEnd: new Date(Date.now() + 25 * DAY),
    ...extra,
});

/* ---------- Active plan badge ---------- */

test("badge: only active, ending (cancel scheduled) and renewal-due plans count as live", () => {
    const now = new Date();
    assert.deepEqual(LIVE_PLAN_STATES, ["active", "cancel_scheduled", "renewal_due"]);
    assert.equal(hasActivePlanBadge([sub()], now), true, "active");
    assert.equal(hasActivePlanBadge([sub({ cancelAtPeriodEnd: true })], now), true, "cancel scheduled: still live until it ends");
    assert.equal(hasActivePlanBadge([sub({ currentPeriodEnd: new Date(now.getTime() - DAY) })], now), true, "renewal due (just ended, grace period)");
    assert.equal(hasActivePlanBadge([sub({ currentPeriodEnd: new Date(now.getTime() - 60 * DAY) })], now), false, "expired");
    assert.equal(hasActivePlanBadge([sub({ status: "cancelled", cancelledAt: new Date(now.getTime() - DAY) })], now), false, "cancelled");
    assert.equal(hasActivePlanBadge([], now), false, "no subscriptions (an unpaid order or a $15 test edit only)");
    assert.equal(hasActivePlanBadge(undefined, now), false);
});

test("badge: the live plan ending last is the one named, and the label drops the \" Plan\" suffix", () => {
    const now = new Date();
    const later = sub({ planName: "Premium Plan", currentPeriodEnd: new Date(now.getTime() + 60 * DAY) });
    assert.equal(activePlanOf([sub(), later, sub({ status: "cancelled", cancelledAt: now })], now).planName, "Premium Plan");
    assert.equal(planBadgeLabel("Premium Plan"), "Active plan · Premium");
    assert.equal(planBadgeLabel("Standard"), "Active plan · Standard");
    assert.equal(planBadgeLabel(""), "Active plan");
});

/* ---------- GET /api/admin/users/[id] ---------- */

test("customer detail: needs an admin session (401), and lists need one too", async () => {
    globalThis.__testAdminRequest = false;
    assert.equal((await call(String(customerId))).status, 401);
    assert.equal((await listCustomers(new Request("http://localhost/api/admin/users"))).status, 401);
});

test("customer detail: a malformed id, an unknown id and a staff account are all 404", async () => {
    for (const id of ["not-an-id", "123", String(new ObjectId()), String(editorId), String(users[2]._id)]) {
        const res = await call(id);
        assert.equal(res.status, 404, id);
        assert.equal((await res.json()).success, false);
    }
});

test("customer detail: profile, KPIs, plans, orders and videos; refunded $15 not in the lifetime total; no secrets", async () => {
    const test15 = await order({
        itemType: "test",
        itemId: "test_edit",
        itemName: "$15 test edit",
        total: 15,
        source: "ads",
        status: "paid",
        paidAt: new Date(Date.now() - 10 * DAY),
        testEdit: { title: "Reel", footageLink: "https://drive.google.com/x", brief: "Hook" },
        refund: { status: "refunded", method: "paypal", details: "sam@paypal.secret", requestedAt: new Date(Date.now() - 8 * DAY), refundedAt: new Date(Date.now() - 7 * DAY) },
    });
    const pack = await order({ itemType: "package", itemId: "ads_standard_5", itemName: "Standard · 5 videos", total: 179, source: "ads", status: "paid", paidAt: new Date(Date.now() - 3 * DAY), videosDelivered: 2 });
    await order({ itemType: "package", itemId: "ads_standard_1", itemName: "Standard · 1 video", total: 39, source: "ads", status: "new" });
    await Subscription.create({ ...sub(), email: EMAIL, userId: String(customerId) });
    const planRef = { kind: "package", id: String(pack._id), name: "Standard · 5 videos" };
    const base = { batchId: crypto.randomUUID(), clientId: String(customerId), clientEmail: EMAIL, clientName: "Sam Lee", format: "short", brief: "Hook", footageLink: "https://drive.google.com/x", dueAt: new Date(Date.now() + DAY), planRef };
    await VideoRequest.create({ ...base, title: "Delivered reel", status: "delivered", deliveredAt: new Date() });
    await VideoRequest.create({ ...base, batchId: crypto.randomUUID(), title: "Open reel", status: "editing" });
    await Activity.create({ type: "request", text: "Sam Lee asked for 1 video", clientId: String(customerId) });

    const res = await call(String(customerId));
    assert.equal(res.status, 200);
    const body = await res.json();
    const u = body.user;

    assert.equal(u.id, String(customerId));
    assert.equal(u.emailVerified, true);
    assert.equal(u.editorName, "Eddie Editor");
    assert.equal(u.kpis.lifetimeTotal, 179, "the refunded $15 and the unpaid order don't count");
    assert.equal(u.kpis.activePlan.planName, "Standard");
    assert.equal(u.kpis.activePlan.state, "active");
    assert.equal(u.kpis.packsRemaining, 3, "5-video pack with 2 delivered");
    assert.equal(u.kpis.videosDelivered, 1);
    assert.equal(u.kpis.videosOpen, 1);
    assert.equal(u.subscriptions.length, 1);
    assert.equal(u.invoices.length, 3);
    assert.equal(u.videos.length, 2);
    assert.equal(u.activities.length, 1);
    assert.equal(u.testEdit.invoiceNumber, test15.invoiceNumber);
    assert.equal(u.testEdit.refund.status, "refunded");
    assert.equal(u.credit.status, "refunded", "a refunded $15 gives no credit");

    const json = JSON.stringify(body);
    assert.ok(!json.includes("sam@paypal.secret"), "refund payout details are never returned");
    assert.ok(!json.includes("hash-secret"), "no password fields");
    assert.ok(!("password" in u));
});

test("lifetime total: paid only, refunded $15 orders left out (list and detail use the same rule)", async () => {
    assert.equal(
        lifetimePaid([
            { status: "paid", total: 15, refund: { status: "refunded" } },
            { status: "paid", total: 15, refund: { status: "requested" } },
            { status: "paid", total: 179 },
            { status: "link_sent", total: 399 },
            { status: "cancelled", total: 39 },
        ]),
        194
    );

    await order({ itemType: "test", itemId: "test_edit", itemName: "$15 test edit", total: 15, status: "paid", paidAt: new Date(), refund: { status: "refunded", method: "paypal", details: "x" } });
    await order({ itemType: "package", itemId: "ads_standard_5", itemName: "Standard · 5 videos", total: 179, source: "ads", status: "paid", paidAt: new Date() });
    const res = await listCustomers(new Request("http://localhost/api/admin/users"));
    const { users: list } = await res.json();
    assert.equal(list.length, 1, "staff accounts aren't listed");
    assert.equal(list[0].lifetimeTotal, 179);
    assert.ok(!JSON.stringify(list).includes('"details"'), "no refund payout details in the list either");
});
