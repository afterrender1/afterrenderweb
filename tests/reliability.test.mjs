// Phase 1 reliability fixes: paid-invoice protection, one open renewal per subscription, duplicate-safe checkout,
// persistence-first checkout, fail-closed validation, unique invoice numbers and Send Login account safety.
// Runs the real route handlers and app/lib/billing.js against an in-memory store (tests/support/memoryStore.mjs)
// that enforces the schema's unique indexes. No MongoDB, no network, no real emails.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import PaymentRequest, { INDEX_NAMES } from "@/app/models/PaymentRequest";
import Subscription from "@/app/models/Subscription";
import Counter from "@/app/models/Counter";
import { memoryModel } from "./support/memoryStore.mjs";
import { applyPaid, createRenewalRequest, nextInvoiceNumber, revertPaid } from "@/app/lib/billing";
import { sent, mailControl } from "@/app/lib/mailer";
import { transport } from "nodemailer";
import { authState } from "@/app/lib/auth";
import { POST as checkout } from "@/app/api/checkout/route";
import { PATCH as patchRequest, DELETE as deleteRequest } from "@/app/api/admin/payment-requests/[id]/route";
import { POST as sendAccess } from "@/app/api/admin/payment-requests/[id]/send-access/route";
import { readFileSync } from "node:fs";
import { INDEX_SPECS, sameIndex } from "../scripts/migrate-billing-indexes.mjs";

// Fake credentials for the stubbed nodemailer transport (never a real mailbox)
process.env.EMAIL_USER = "team@example.test";
process.env.EMAIL_PASS = "test-only";

const requests = memoryModel(PaymentRequest);
const subscriptions = memoryModel(Subscription);
const counters = memoryModel(Counter);

// confirmIfExistingCustomer reads Better Auth's "user" collection directly
const accountsByEmail = new Map();
Object.defineProperty(mongoose.connection, "db", {
    configurable: true,
    get: () => ({ collection: () => ({ findOne: async ({ email }) => accountsByEmail.get(email) || null }) }),
});

let ip = 0;
beforeEach(() => {
    requests.clear();
    subscriptions.clear();
    counters.clear();
    accountsByEmail.clear();
    authState.reset();
    sent.length = 0;
    transport.sent.length = 0;
    transport.fail = false;
    mailControl.fail = false;
});

/* ---------- Helpers ---------- */

const json = (res) => res.json();
const params = (id) => ({ params: Promise.resolve({ id: String(id) }) });
const adminCall = (handler, id, body, method = "POST") =>
    handler(new Request("https://example.test/api", { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }), params(id));

const customer = { firstName: "Sam", lastName: "Lee", email: "sam@example.test", phone: "+1 555 0100", instagram: "" };
// Each call comes from its own IP so the per-IP checkout limit never interferes
const order = (body) =>
    checkout(
        new Request("https://example.test/api/checkout", {
            method: "POST",
            headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++ip}` },
            body: JSON.stringify({ ...customer, elapsed: 5000, ...body }),
        })
    );
const key = () => crypto.randomUUID();

async function paidFirstOrder({ email = customer.email, planId = "ultra" } = {}) {
    const r = await PaymentRequest.create({
        ...customer,
        email,
        itemType: "subscription",
        itemId: planId,
        itemName: "Ultra Plan",
        periodId: "monthly",
        periodLabel: "Monthly",
        billingCycle: "billed monthly",
        months: 1,
        basePrice: 1399,
        unitPrice: 1399,
        total: 1399,
        invoiceNumber: await nextInvoiceNumber(),
        status: "paid",
        paidAt: new Date("2026-12-01T10:00:00-05:00"),
    });
    const sub = await applyPaid(r._id);
    return { request: await PaymentRequest.findById(r._id), sub };
}

/* ---------- 1. Paid invoices can't be deleted ---------- */

test("DELETE refuses a paid request at the API; the request and its subscription stay", async () => {
    const { request, sub } = await paidFirstOrder();
    const res = await adminCall(deleteRequest, request._id, null, "DELETE");
    assert.equal(res.status, 409);
    assert.match((await json(res)).error, /Paid requests can't be deleted/);
    assert.ok(await PaymentRequest.findById(request._id));
    assert.ok(await Subscription.findById(sub._id));
});

test("DELETE still removes an unpaid request", async () => {
    const r = await PaymentRequest.create({ ...customer, itemType: "package", itemId: "starter", itemName: "Starter", basePrice: 500, unitPrice: 500, total: 500 });
    const res = await adminCall(deleteRequest, r._id, null, "DELETE");
    assert.equal(res.status, 200);
    assert.equal(await PaymentRequest.findById(r._id), null);
});

/* ---------- Reversal consistency ---------- */

test("reversing a paid first order removes its subscription; only then can the request be deleted", async () => {
    const { request, sub } = await paidFirstOrder();
    const res = await adminCall(patchRequest, request._id, { status: "link_sent" }, "PATCH");
    assert.equal(res.status, 200);
    assert.equal(await Subscription.findById(sub._id), null);
    const after = await PaymentRequest.findById(request._id);
    assert.equal(after.status, "link_sent");
    assert.equal(after.subscriptionEffect, null);
    assert.equal((await adminCall(deleteRequest, request._id, null, "DELETE")).status, 200);
});

test("a payment still being applied can't be reversed (nothing changes)", async () => {
    const r = await PaymentRequest.create({ ...customer, itemType: "subscription", itemId: "ultra", itemName: "Ultra Plan", periodId: "monthly", months: 1, basePrice: 1, unitPrice: 1, total: 1, status: "paid", subscriptionEffect: { pending: true } });
    await assert.rejects(revertPaid(r._id), /still being applied/);
    const res = await adminCall(patchRequest, r._id, { status: "new" }, "PATCH");
    assert.equal(res.status, 409);
    assert.equal((await PaymentRequest.findById(r._id)).status, "paid");
});

test("reopening a paid renewal while another renewal is open is refused before anything is undone", async () => {
    const { sub } = await paidFirstOrder();
    const { request: renewal } = await createRenewalRequest(sub._id, {}, "admin");
    await adminCall(patchRequest, renewal._id, { status: "paid" }, "PATCH");
    const extendedEnd = (await Subscription.findById(sub._id)).currentPeriodEnd.getTime();
    const { request: second } = await createRenewalRequest(sub._id, {}, "admin");
    assert.notEqual(String(second._id), String(renewal._id));

    const res = await adminCall(patchRequest, renewal._id, { status: "link_sent" }, "PATCH");
    assert.equal(res.status, 409);
    assert.match((await json(res)).error, /already open/);
    assert.equal((await Subscription.findById(sub._id)).currentPeriodEnd.getTime(), extendedEnd, "subscription untouched");
    assert.equal((await PaymentRequest.findById(renewal._id)).status, "paid");
});

/* ---------- 2. One open renewal per subscription ---------- */

test("concurrent admin and customer renewal requests create exactly one invoice", async () => {
    const { sub } = await paidFirstOrder();
    const results = await Promise.all([
        createRenewalRequest(sub._id, {}, "admin"),
        createRenewalRequest(sub._id, {}, "customer"),
        createRenewalRequest(sub._id, {}, "admin"),
        createRenewalRequest(sub._id, {}, "customer"),
    ]);
    const open = requests.list().filter((r) => r.kind === "renewal");
    assert.equal(open.length, 1);
    assert.equal(new Set(results.map((r) => String(r.request._id))).size, 1, "every caller gets the same invoice");
    assert.equal(results.filter((r) => !r.existing).length, 1);
});

test("the database refuses a second open renewal even if the app check is skipped", async () => {
    const { sub } = await paidFirstOrder();
    const base = { ...customer, itemType: "subscription", itemId: "ultra", itemName: "Ultra Plan", basePrice: 1, unitPrice: 1, total: 1, kind: "renewal", renewsSubscriptionId: sub._id };
    await PaymentRequest.create(base);
    await assert.rejects(PaymentRequest.create(base), (err) => err.code === 11000 && err.message.includes(INDEX_NAMES.openRenewal));
    // Paid / cancelled renewals are history, not open: they don't block
    await PaymentRequest.create({ ...base, status: "cancelled" });
});

test("different subscriptions of the same customer renew independently", async () => {
    const a = (await paidFirstOrder({ planId: "ultra" })).sub;
    const b = (await paidFirstOrder({ planId: "plus" })).sub;
    const [ra, rb] = await Promise.all([createRenewalRequest(a._id, {}, "customer"), createRenewalRequest(b._id, {}, "customer")]);
    assert.notEqual(String(ra.request._id), String(rb.request._id));
    assert.equal(ra.existing || rb.existing, false);
});

test("confirming the same renewal payment twice (at once) extends the subscription once", async () => {
    const { sub } = await paidFirstOrder();
    const before = sub.currentPeriodEnd.getTime();
    const { request: renewal } = await createRenewalRequest(sub._id, { periodId: "monthly" }, "admin");
    const [r1, r2] = await Promise.all([adminCall(patchRequest, renewal._id, { status: "paid" }, "PATCH"), adminCall(patchRequest, renewal._id, { status: "paid" }, "PATCH")]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(await applyPaid(renewal._id), null, "already applied: a third call does nothing");
    const after = await Subscription.findById(sub._id);
    const days = (after.currentPeriodEnd.getTime() - before) / 86400000;
    assert.ok(days >= 28 && days <= 31, `extended by one month, got ${days} days`);
    assert.equal(after.requestIds.filter((id) => String(id) === String(renewal._id)).length, 1);
});

/* ---------- 3–5. Checkout ---------- */

test("concurrent identical checkouts (different attempts) save one order; the rest get the pending-order conflict", async () => {
    const results = await Promise.all([1, 2, 3].map(() => order({ plan: "ultra", period: "monthly", checkoutKey: key() })));
    const statuses = results.map((r) => r.status).sort();
    assert.deepEqual(statuses, [200, 409, 409]);
    assert.equal(requests.list().length, 1);
    for (const r of results.filter((x) => x.status === 409)) assert.equal((await json(r)).conflict.type, "pending_order");
});

test("a double-click / retry with the same checkout key saves one order and answers success every time", async () => {
    const k = key();
    const results = await Promise.all([1, 2, 3].map(() => order({ plan: "ultra", period: "monthly", checkoutKey: k })));
    assert.deepEqual(results.map((r) => r.status), [200, 200, 200]);
    assert.equal(requests.list().length, 1);
    assert.equal(transport.sent.length, 1, "the team is notified once");
    // A later retry of the same attempt still succeeds without a new order
    assert.equal((await order({ plan: "ultra", period: "monthly", checkoutKey: k })).status, 200);
    assert.equal(requests.list().length, 1);
});

test("a checkout key can't be replayed for a different customer or plan", async () => {
    const k = key();
    assert.equal((await order({ plan: "ultra", period: "monthly", checkoutKey: k })).status, 200);
    assert.equal((await order({ plan: "plus", period: "monthly", checkoutKey: k })).status, 409);
    assert.equal(requests.list().length, 1);
});

test("different plans can be bought independently", async () => {
    assert.equal((await order({ plan: "ultra", period: "monthly", checkoutKey: key() })).status, 200);
    assert.equal((await order({ plan: "plus", period: "quarterly", checkoutKey: key() })).status, 200);
    assert.equal(requests.list().length, 2);
});

test("On Demand packages can be bought again (no pending-order block)", async () => {
    const pkg = (await import("@/app/lib/pricingPlans")).ON_DEMAND_PACKAGES[0];
    const [a, b] = await Promise.all([order({ plan: pkg.id, checkoutKey: key() }), order({ plan: pkg.id, checkoutKey: key() })]);
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    assert.equal(requests.list().filter((r) => r.itemType === "package").length, 2);
});

test("an active plan still blocks buying the same plan; a cancelled one doesn't", async () => {
    await paidFirstOrder();
    const res = await order({ plan: "ultra", period: "monthly", checkoutKey: key() });
    assert.equal(res.status, 409);
    assert.equal((await json(res)).conflict.type, "active_plan");
    const sub = subscriptions.list()[0];
    sub.cancelledAt = new Date();
    await sub.save();
    assert.equal((await order({ plan: "ultra", period: "monthly", checkoutKey: key() })).status, 200);
});

test("database failure while saving: error response, no success, no team email", async () => {
    requests.failNext("create");
    const res = await order({ plan: "ultra", period: "monthly", checkoutKey: key() });
    assert.equal(res.status, 503);
    const body = await json(res);
    assert.equal(body.success, false);
    assert.doesNotMatch(body.error, /simulated|database|mongo/i, "no internals exposed");
    assert.equal(requests.list().length, 0);
    assert.equal(transport.sent.length, 0);
});

test("email failure after the order is saved: success, order kept, flagged as not emailed", async () => {
    transport.fail = true;
    const res = await order({ plan: "ultra", period: "monthly", checkoutKey: key() });
    assert.equal(res.status, 200);
    const [saved] = requests.list();
    assert.ok(saved);
    assert.equal(saved.emailSent, false);
    assert.match(saved.invoiceNumber, /^AR-\d{5}$/);
});

test("duplicate-check failure stops checkout (fail closed)", async () => {
    subscriptions.failNext("find");
    const res = await order({ plan: "ultra", period: "monthly", checkoutKey: key() });
    assert.equal(res.status, 503);
    assert.equal(requests.list().length, 0);
    assert.equal(transport.sent.length, 0);
});

test("signed-in customer whose account can't be loaded: checkout stops instead of continuing as a guest", async () => {
    authState.session = { user: { id: "u1", email: "sam@example.test", name: "Sam Lee" } };
    requests.failNext("findOne");
    const res = await order({ plan: "ultra", period: "monthly", email: "someone-else@example.test", checkoutKey: key() });
    assert.equal(res.status, 503);
    assert.equal(requests.list().length, 0);
});

test("server-side pricing: the browser can't set the price", async () => {
    const res = await order({ plan: "ultra", period: "monthly", total: 1, unitPrice: 1, checkoutKey: key() });
    assert.equal(res.status, 200);
    assert.ok(requests.list()[0].total > 1);
});

/* ---------- 6. Invoice numbers ---------- */

test("concurrent invoice numbers are unique and sequential, including the very first counter creation", async () => {
    const numbers = await Promise.all(Array.from({ length: 50 }, () => nextInvoiceNumber()));
    assert.equal(new Set(numbers).size, 50);
    assert.deepEqual([...numbers].sort(), Array.from({ length: 50 }, (_, i) => `AR-${String(i + 1).padStart(5, "0")}`));
});

test("the database refuses a duplicate invoice number; requests without one are fine", async () => {
    const base = { ...customer, itemType: "package", itemId: "starter", itemName: "Starter", basePrice: 1, unitPrice: 1, total: 1 };
    await PaymentRequest.create({ ...base, invoiceNumber: "AR-00007" });
    await assert.rejects(PaymentRequest.create({ ...base, invoiceNumber: "AR-00007" }), (err) => err.code === 11000 && err.message.includes(INDEX_NAMES.invoiceNumber));
    await PaymentRequest.create({ ...base, invoiceNumber: null });
    await PaymentRequest.create({ ...base, invoiceNumber: null });
});

test("the migration script creates exactly the unique indexes the model declares", () => {
    const declared = PaymentRequest.schema
        .indexes()
        .filter(([, o]) => o.unique)
        .map(([key, o]) => JSON.stringify({ key, name: o.name, partial: o.partialFilterExpression }))
        .sort();
    const migration = INDEX_SPECS.map(({ key, options }) => JSON.stringify({ key, name: options.name, partial: options.partialFilterExpression })).sort();
    assert.deepEqual(migration, declared);
    assert.equal(PaymentRequest.schema.get("autoIndex"), false, "indexes are never built automatically against the live database");
});

test("migration script only reads data and creates indexes: no drops, no document or counter writes", () => {
    const source = readFileSync(new URL("../scripts/migrate-billing-indexes.mjs", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
    for (const op of ["dropIndex", "dropIndexes", "insertOne", "insertMany", "updateOne", "updateMany", "replaceOne", "deleteOne", "deleteMany", "findOneAndUpdate", "findOneAndDelete", "bulkWrite", "drop("]) {
        assert.ok(!source.includes(op), `script must not call ${op}`);
    }
    assert.equal(source.match(/\.createIndex\(/g)?.length, 1);
});

test("migration script recognises its own indexes on rerun and flags a same-name index with a different definition", () => {
    const spec = INDEX_SPECS.find((s) => s.options.name === INDEX_NAMES.openRenewal);
    const asListed = { v: 2, key: { ...spec.key }, name: spec.options.name, unique: true, partialFilterExpression: structuredClone(spec.options.partialFilterExpression) };
    assert.equal(sameIndex(asListed, spec), true);
    assert.equal(sameIndex({ ...asListed, unique: undefined }, spec), false);
    assert.equal(sameIndex({ ...asListed, partialFilterExpression: { kind: "renewal" } }, spec), false);
    // The kept legacy index is a different index, never mistaken for the new one
    const legacy = { v: 2, key: { invoiceNumber: 1 }, name: "invoiceNumber_1" };
    assert.equal(sameIndex(legacy, INDEX_SPECS.find((s) => s.options.name === INDEX_NAMES.invoiceNumber)), false);
});

/* ---------- 7. Send Login ---------- */

const accessBody = (extra) => ({ to: customer.email, password: "Str0ng-Passw0rd!x", subject: "Your login", message: "Welcome", ...extra });

test("new customer: Send Login creates the account, links the order and emails the password", async () => {
    const { request, sub } = await paidFirstOrder();
    const res = await adminCall(sendAccess, request._id, accessBody());
    assert.equal(res.status, 200);
    const body = await json(res);
    assert.equal(body.created, true);
    const user = authState.users.get(customer.email);
    assert.ok(user);
    assert.equal(authState.passwords.get(user.id), "hash:Str0ng-Passw0rd!x");
    assert.equal((await PaymentRequest.findById(request._id)).userId, user.id);
    assert.equal((await Subscription.findById(sub._id)).userId, user.id);
    assert.equal(sent.length, 1);
    assert.match(sent[0].text, /Str0ng-Passw0rd!x/);
});

test("existing customer: Send Login changes nothing on the account and asks for login instructions instead", async () => {
    const { request } = await paidFirstOrder();
    authState.users.set(customer.email, { id: "u-existing", email: customer.email, role: "customer" });
    authState.passwords.set("u-existing", "hash:their-own-password");
    authState.sessions.set("u-existing", 2);

    const res = await adminCall(sendAccess, request._id, accessBody());
    assert.equal(res.status, 409);
    assert.equal((await json(res)).code, "existing_account");
    assert.equal(authState.passwords.get("u-existing"), "hash:their-own-password");
    assert.equal(authState.sessions.get("u-existing"), 2);
    assert.deepEqual(authState.calls, [], "no credential or session call was made");
    assert.equal(sent.length, 0);

    const ins = await adminCall(sendAccess, request._id, { to: customer.email, mode: "instructions" });
    assert.equal(ins.status, 200);
    assert.equal((await json(ins)).mode, "instructions");
    assert.equal(authState.passwords.get("u-existing"), "hash:their-own-password");
    assert.equal(authState.sessions.get("u-existing"), 2);
    assert.deepEqual(authState.calls, []);
    assert.equal(sent.length, 1);
    assert.match(sent[0].text, /forgot-password/);
    assert.doesNotMatch(sent[0].text, /Str0ng-Passw0rd!x/);
});

test("admin password reset is a separate action that needs explicit confirmation", async () => {
    const { request } = await paidFirstOrder();
    authState.users.set(customer.email, { id: "u-existing", email: customer.email, role: "customer" });
    authState.passwords.set("u-existing", "hash:their-own-password");
    authState.sessions.set("u-existing", 2);

    const unconfirmed = await adminCall(sendAccess, request._id, accessBody({ mode: "reset_password" }));
    assert.equal(unconfirmed.status, 400);
    assert.equal(authState.passwords.get("u-existing"), "hash:their-own-password");

    const confirmed = await adminCall(sendAccess, request._id, accessBody({ mode: "reset_password", confirmReset: true }));
    assert.equal(confirmed.status, 200);
    assert.equal(authState.passwords.get("u-existing"), "hash:Str0ng-Passw0rd!x");
    assert.equal(authState.sessions.get("u-existing"), 0);
});

test("the admin's own email is never turned into or reset as a customer login", async () => {
    const { request } = await paidFirstOrder();
    authState.users.set(customer.email, { id: "admin", email: customer.email, role: "admin" });
    for (const extra of [{}, { mode: "instructions" }, { mode: "reset_password", confirmReset: true }]) {
        assert.equal((await adminCall(sendAccess, request._id, accessBody(extra))).status, 400);
    }
    assert.deepEqual(authState.calls, []);
});
