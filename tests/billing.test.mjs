// app/lib/billing.js against the real Mongoose models, with an in-memory store instead of MongoDB.
// Covers first orders, early / late renewals, upcoming plan changes, extensions, cancellations,
// payment rollback and the one-time data update for old-style plan changes.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Subscription from "@/app/models/Subscription";
import PaymentRequest from "@/app/models/PaymentRequest";
import Counter from "@/app/models/Counter";
import { applyPaid, revertPaid, adminSubscriptionAction, createRenewalRequest, migrateLegacyPlanChanges, BillingError } from "@/app/lib/billing";
import { easternParts } from "@/app/lib/subscriptions";
import { sent } from "@/app/lib/mailer";

/* ---------- In-memory persistence for the Mongoose models ---------- */
const subs = new Map();
const reqs = new Map();
let seq = 0;

const matches = (doc, query) =>
    Object.entries(query).every(([k, v]) => {
        const val = k.includes(".") ? undefined : doc[k];
        if (k === "events.text") return (doc.events || []).some((e) => v.test(e.text || ""));
        if (v && typeof v === "object" && !(v instanceof Date) && !mongoose.isValidObjectId(v)) {
            if ("$in" in v) return v.$in.some((x) => String(x) === String(val));
            if ("$ne" in v) return val !== v.$ne;
        }
        return String(val) === String(v);
    });

const chain = (compute) => {
    const q = {
        sort: () => q,
        select: () => q,
        limit: () => q,
        lean: () => q,
        then: (res, rej) => Promise.resolve().then(compute).then(res, rej),
    };
    return q;
};

const sortBy = (list, field) => [...list].sort((a, b) => new Date(b[field] || 0) - new Date(a[field] || 0));

function persist(Model, store) {
    Model.prototype.save = async function () {
        const err = this.validateSync();
        if (err) throw err;
        store.set(String(this._id), this);
        return this;
    };
    Model.prototype.deleteOne = async function () {
        store.delete(String(this._id));
    };
    Model.create = async (obj) => new Model(obj).save();
    Model.findById = (id) => chain(() => store.get(String(id)) || null);
    Model.updateOne = async (filter, update) => {
        const doc = [...store.values()].find((d) => matches(d, filter));
        if (!doc) return { modifiedCount: 0 };
        if (update.$set) doc.set(update.$set);
        if (update.$push) for (const [k, v] of Object.entries(update.$push)) doc[k].push(v);
        return { modifiedCount: 1 };
    };
}
persist(Subscription, subs);
persist(PaymentRequest, reqs);

Subscription.find = (query) => chain(() => [...subs.values()].filter((d) => matches(d, query)).map((d) => d.toObject()));
// Newest first (by payment date): enough for the lookups billing.js makes
PaymentRequest.findOne = (query) => chain(() => sortBy([...reqs.values()].filter((d) => matches(d, query)), "paidAt")[0] || null);
PaymentRequest.findOneAndUpdate = async (filter, update) => {
    const r = reqs.get(String(filter._id));
    if (!r || r.status !== filter.status || r.itemType !== filter.itemType || r.subscriptionEffect != null) return null;
    r.subscriptionEffect = update.$set.subscriptionEffect;
    return r;
};
Counter.findOneAndUpdate = async () => ({ seq: ++seq });

beforeEach(() => {
    subs.clear();
    reqs.clear();
    sent.length = 0;
});

/* ---------- Helpers ---------- */
const PRICES = { monthly: 1399, quarterly: 1189, semiAnnual: 979 };
const PERIODS = { monthly: ["Monthly", 1], quarterly: ["Quarterly", 3], semiAnnual: ["Semi-Annual", 6] };
const et = (d) => {
    const p = easternParts(d);
    const pad = (n) => String(n).padStart(2, "0");
    return `${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}`;
};

// A subscription invoice, marked Paid at `paidAt` (what the admin's "Paid" does), then applied
async function pay({ periodId = "monthly", paidAt, renews = null, planId = "ultra" }) {
    const [periodLabel, months] = PERIODS[periodId];
    const r = await PaymentRequest.create({
        firstName: "Sam",
        lastName: "Lee",
        email: "sam@example.test",
        phone: "+1 555 0100",
        itemType: "subscription",
        itemId: planId,
        itemName: `${planId[0].toUpperCase()}${planId.slice(1)} Plan`,
        periodId,
        periodLabel,
        billingCycle: "x",
        months,
        basePrice: PRICES[periodId],
        unitPrice: PRICES[periodId],
        total: PRICES[periodId] * months,
        kind: renews ? "renewal" : "new",
        renewsSubscriptionId: renews,
        status: "paid",
        paidAt,
    });
    const sub = await applyPaid(r._id);
    return { request: r, sub };
}

// Marking a paid invoice as not paid (what the admin's status change does)
async function unpay(request) {
    await revertPaid(request._id);
    request.status = "new";
    request.paidAt = null;
}

const iso = (s) => new Date(s);

/* ---------- First orders ---------- */
test("first orders: Monthly, Quarterly and Semi-Annual get their full paid length", async () => {
    const paidAt = iso("2026-11-30T08:51:00-05:00");
    const m = (await pay({ periodId: "monthly", paidAt })).sub;
    const q = (await pay({ periodId: "quarterly", paidAt })).sub;
    const s = (await pay({ periodId: "semiAnnual", paidAt })).sub;
    assert.equal(et(m.currentPeriodEnd), "2026-12-30 08:51");
    assert.equal(et(q.currentPeriodEnd), "2027-02-28 08:51");
    assert.equal(et(s.currentPeriodEnd), "2027-05-30 08:51");
    assert.equal(s.periodLabel, "Semi-Annual");
    assert.equal(s.billingAnchorDay, 30);
    assert.equal(s.pendingChange, null);
});

/* ---------- Renewals ---------- */
test("early renewals stack on the current end and don't drift at month end", async () => {
    const { sub } = await pay({ paidAt: iso("2026-01-31T10:00:00-05:00") });
    assert.equal(et(sub.currentPeriodEnd), "2026-02-28 10:00");
    const r1 = await pay({ renews: sub._id, paidAt: iso("2026-02-25T09:00:00-05:00") });
    assert.equal(et(r1.sub.currentPeriodStart), "2026-02-28 10:00");
    assert.equal(et(r1.sub.currentPeriodEnd), "2026-03-31 10:00");
    const r2 = await pay({ renews: sub._id, paidAt: iso("2026-03-29T09:00:00-04:00") });
    assert.equal(et(r2.sub.currentPeriodEnd), "2026-04-30 10:00");
    const r3 = await pay({ renews: sub._id, paidAt: iso("2026-04-28T09:00:00-04:00") });
    assert.equal(et(r3.sub.currentPeriodEnd), "2026-05-31 10:00");
    assert.ok(sent.some((m) => /renewed/i.test(m.subject)), "renewal confirmation emailed");
});

test("late renewal (expired plan) starts on the payment date", async () => {
    const { sub } = await pay({ paidAt: iso("2026-01-10T10:00:00-05:00") });
    const paidAt = iso("2026-02-20T16:00:00-05:00"); // ended Feb 10, past the 3-day grace
    const r = await pay({ renews: sub._id, paidAt });
    assert.equal(r.sub.currentPeriodStart.getTime(), paidAt.getTime());
    assert.equal(et(r.sub.currentPeriodEnd), "2026-03-20 16:00");
    assert.equal(r.sub.billingAnchorDay, 20);
});

test("renewal after an immediate cancellation starts when paid and clears the cancellation", async () => {
    const { sub } = await pay({ periodId: "quarterly", paidAt: iso("2026-01-10T10:00:00-05:00") });
    await adminSubscriptionAction(sub._id, { action: "cancel", mode: "now" });
    assert.ok(sub.cancelledAt);
    const paidAt = iso("2026-02-01T10:00:00-05:00");
    const r = await pay({ renews: sub._id, paidAt, periodId: "monthly" });
    assert.equal(r.sub.cancelledAt, null);
    assert.equal(r.sub.currentPeriodStart.getTime(), paidAt.getTime());
    assert.equal(r.sub.periodId, "monthly");
});

/* ---------- Upcoming plan changes ---------- */
test("admin plan change: current paid plan and end date stay, upcoming plan is stored", async () => {
    const { sub } = await pay({ periodId: "monthly", paidAt: iso("2026-11-30T08:51:00-05:00") });
    const end = sub.currentPeriodEnd.getTime();
    await adminSubscriptionAction(sub._id, { action: "change", planId: "ultra", periodId: "semiAnnual" });
    assert.equal(sub.periodId, "monthly", "current plan unchanged");
    assert.equal(sub.unitPrice, PRICES.monthly);
    assert.equal(sub.currentPeriodEnd.getTime(), end, "end date unchanged");
    assert.equal(sub.pendingChange.periodId, "semiAnnual");
    assert.equal(sub.pendingChange.months, 6);
    assert.match(sub.events.at(-1).text, /Upcoming plan: Ultra Plan \(Semi-Annual\)/);
});

test("the renewal invoice defaults to the upcoming plan; paying it applies the change (6 months from the current end)", async () => {
    const { sub } = await pay({ periodId: "monthly", paidAt: iso("2026-11-30T08:51:00-05:00") });
    await adminSubscriptionAction(sub._id, { action: "change", planId: "ultra", periodId: "semiAnnual" });
    const { request } = await createRenewalRequest(sub._id, {}, "admin");
    assert.equal(request.periodId, "semiAnnual");
    assert.equal(request.months, 6);
    // Paid early
    request.status = "paid";
    request.paidAt = iso("2026-12-20T10:00:00-05:00");
    await applyPaid(request._id);
    assert.equal(sub.periodId, "semiAnnual");
    assert.equal(sub.pendingChange, null, "upcoming change used up");
    assert.equal(et(sub.currentPeriodStart), "2026-12-30 08:51");
    assert.equal(et(sub.currentPeriodEnd), "2027-06-30 08:51");
    assert.ok(sub.events.some((e) => /Plan change to Ultra Plan \(Semi-Annual\) took effect/.test(e.text)));
});

test("a renewal paid for a different plan keeps the upcoming change for the next one", async () => {
    const { sub } = await pay({ periodId: "monthly", paidAt: iso("2026-11-30T08:51:00-05:00") });
    await adminSubscriptionAction(sub._id, { action: "change", planId: "ultra", periodId: "semiAnnual" });
    const r = await pay({ renews: sub._id, periodId: "monthly", paidAt: iso("2026-12-28T10:00:00-05:00") });
    assert.equal(r.sub.periodId, "monthly");
    assert.equal(et(r.sub.currentPeriodEnd), "2027-01-30 08:51", "length follows what was paid");
    assert.equal(r.sub.pendingChange.periodId, "semiAnnual");
});

test("choosing the current plan removes a planned change; with none planned it's refused", async () => {
    const { sub } = await pay({ periodId: "monthly", paidAt: iso("2026-11-30T08:51:00-05:00") });
    await assert.rejects(() => adminSubscriptionAction(sub._id, { action: "change", planId: "ultra", periodId: "monthly" }), BillingError);
    await adminSubscriptionAction(sub._id, { action: "change", planId: "plus", periodId: "quarterly" });
    assert.equal(sub.pendingChange.planId, "plus");
    await adminSubscriptionAction(sub._id, { action: "change", planId: "ultra", periodId: "monthly" });
    assert.equal(sub.pendingChange, null);
    assert.match(sub.events.at(-1).text, /Upcoming plan change removed/);
});

/* ---------- Extend / cancel ---------- */
test("extend adds days to the end and leaves the plan and upcoming change alone", async () => {
    const { sub } = await pay({ periodId: "quarterly", paidAt: new Date(Date.now() - 10 * 86400_000) });
    await adminSubscriptionAction(sub._id, { action: "change", planId: "ultra", periodId: "semiAnnual" });
    const end = sub.currentPeriodEnd.getTime();
    await adminSubscriptionAction(sub._id, { action: "extend", days: 7 });
    assert.equal(sub.currentPeriodEnd.getTime(), end + 7 * 86400_000);
    assert.equal(sub.periodId, "quarterly");
    assert.equal(sub.pendingChange.periodId, "semiAnnual");
});

test("cancel at period end / resume keep dates; the upcoming change survives", async () => {
    const { sub } = await pay({ periodId: "monthly", paidAt: new Date() });
    await adminSubscriptionAction(sub._id, { action: "change", planId: "ultra", periodId: "quarterly" });
    const end = sub.currentPeriodEnd.getTime();
    await adminSubscriptionAction(sub._id, { action: "cancel", mode: "period_end" });
    assert.equal(sub.cancelAtPeriodEnd, true);
    await adminSubscriptionAction(sub._id, { action: "resume" });
    assert.equal(sub.cancelAtPeriodEnd, false);
    assert.equal(sub.currentPeriodEnd.getTime(), end);
    assert.equal(sub.pendingChange.periodId, "quarterly");
});

/* ---------- Payment rollback ---------- */
test("undoing a first order removes the subscription", async () => {
    const { request, sub } = await pay({ paidAt: iso("2026-11-30T08:51:00-05:00") });
    await unpay(request);
    assert.equal(subs.has(String(sub._id)), false);
    assert.equal(request.subscriptionEffect, null);
});

test("undoing a renewal restores plan, dates, billing day and the upcoming change", async () => {
    const { sub } = await pay({ periodId: "monthly", paidAt: iso("2026-01-31T10:00:00-05:00") });
    await adminSubscriptionAction(sub._id, { action: "change", planId: "ultra", periodId: "semiAnnual" });
    const before = { end: sub.currentPeriodEnd.getTime(), start: sub.currentPeriodStart.getTime(), anchor: sub.billingAnchorDay };
    const r = await pay({ renews: sub._id, periodId: "semiAnnual", paidAt: iso("2026-02-20T10:00:00-05:00") });
    assert.equal(sub.pendingChange, null);
    await unpay(r.request);
    assert.equal(sub.periodId, "monthly");
    assert.equal(sub.unitPrice, PRICES.monthly);
    assert.equal(sub.currentPeriodEnd.getTime(), before.end);
    assert.equal(sub.currentPeriodStart.getTime(), before.start);
    assert.equal(sub.billingAnchorDay, before.anchor);
    assert.equal(sub.pendingChange?.periodId, "semiAnnual", "planned change is back");
    assert.equal(sub.requestIds.length, 1);
});

test("undo keeps an upcoming change the admin set after the renewal", async () => {
    const { sub } = await pay({ periodId: "monthly", paidAt: iso("2026-01-31T10:00:00-05:00") });
    const r = await pay({ renews: sub._id, periodId: "monthly", paidAt: iso("2026-02-20T10:00:00-05:00") });
    await adminSubscriptionAction(sub._id, { action: "change", planId: "plus", periodId: "quarterly" });
    await unpay(r.request);
    assert.equal(sub.pendingChange?.planId, "plus");
    assert.equal(et(sub.currentPeriodEnd), "2026-02-28 10:00");
});

test("undo is refused when the subscription was extended after the payment", async () => {
    const { request, sub } = await pay({ paidAt: new Date() });
    await adminSubscriptionAction(sub._id, { action: "extend", days: 3 });
    await assert.rejects(() => revertPaid(request._id), (err) => err instanceof BillingError && err.status === 409);
    assert.equal(subs.has(String(sub._id)), true);
});

test("undo of a renewal created before this update (no new snapshot fields) still works", async () => {
    const { sub } = await pay({ periodId: "monthly", paidAt: iso("2026-01-10T10:00:00-05:00") });
    const r = await pay({ renews: sub._id, periodId: "monthly", paidAt: iso("2026-02-05T10:00:00-05:00") });
    // Simulate an old effect record
    const old = { ...r.request.subscriptionEffect, before: { ...r.request.subscriptionEffect.before } };
    delete old.before.pendingChange;
    delete old.before.billingAnchorDay;
    delete old.afterPendingKey;
    r.request.subscriptionEffect = old;
    await unpay(r.request);
    assert.equal(et(sub.currentPeriodEnd), "2026-02-10 10:00");
});

/* ---------- One-time data update for old-style plan changes ---------- */
test("legacy plan change: paid plan becomes current again, admin's choice becomes upcoming; dates untouched", async () => {
    const { request, sub } = await pay({ periodId: "monthly", paidAt: iso("2026-11-30T08:51:00-05:00") });
    // What the old "Change plan" did: overwrite the current plan
    sub.set({ periodId: "semiAnnual", periodLabel: "Semi-Annual", months: 6, unitPrice: PRICES.semiAnnual });
    sub.events.push({ at: iso("2026-12-01T10:00:00-05:00"), text: "Plan changed to Ultra Plan (Semi-Annual) from the next renewal" });
    sub.pendingChange = undefined;
    const end = sub.currentPeriodEnd.getTime();

    await migrateLegacyPlanChanges();
    assert.equal(sub.periodId, "monthly");
    assert.equal(sub.months, 1);
    assert.equal(sub.unitPrice, PRICES.monthly);
    assert.equal(sub.pendingChange.periodId, "semiAnnual");
    assert.equal(sub.currentPeriodEnd.getTime(), end);
    assert.equal(sub.legacyPlanChangeChecked, true);
    assert.equal(String(request.status), "paid", "payment record untouched");

    // Runs once
    const events = sub.events.length;
    await migrateLegacyPlanChanges();
    assert.equal(sub.events.length, events);
});

test("legacy plan change already used by a later renewal is left alone", async () => {
    const { sub } = await pay({ periodId: "monthly", paidAt: iso("2026-10-30T08:51:00-04:00") });
    sub.set({ periodId: "quarterly", periodLabel: "Quarterly", months: 3, unitPrice: PRICES.quarterly });
    sub.events.push({ at: iso("2026-11-01T10:00:00-04:00"), text: "Plan changed to Ultra Plan (Quarterly) from the next renewal" });
    await pay({ renews: sub._id, periodId: "quarterly", paidAt: iso("2026-11-25T10:00:00-05:00") });
    await migrateLegacyPlanChanges();
    assert.equal(sub.periodId, "quarterly");
    assert.equal(sub.pendingChange, null);
    assert.equal(sub.legacyPlanChangeChecked, true);
});
